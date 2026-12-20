import crypto from 'node:crypto';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { SolveQueryResponseDTO } from '@resolveai/shared-types';
import { getCache } from '../../config/cache.js';
import { env } from '../../config/env.js';
import { getStore } from '../../db/store.js';
import { authenticateJwt, asyncHandler, requireRoles } from '../../middleware/auth.js';
import { emitCompanyEvent } from '../../sockets/socketServer.js';
import {
  classifyProblemWithAiEngine,
  getAnomaliesFromAiEngine,
  ingestDocumentToAiEngine,
  solveQueryWithAiEngine,
} from '../../utils/aiClient.js';
import { badRequest, notFound } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.xlsx', '.xls', '.csv', '.docx', '.txt', '.md']);
const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'text/csv',
  'text/plain',
  'text/markdown',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.',
  'application/octet-stream',
];

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host === '::1' ||
      host === '[::1]'
    ) {
      return false;
    }
    if (/^(127\.|10\.|169\.254\.|192\.168\.|0\.)/.test(host)) {
      return false;
    }
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
      return false;
    }
    if (/^(\[?(fe80|fc00|fd00))/i.test(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(badRequest(`Unsupported file extension: ${ext || 'none'}`));
      return;
    }
    const mime = (file.mimetype || '').toLowerCase();
    const mimeAllowed =
      !mime || ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
    if (!mimeAllowed) {
      cb(badRequest(`Unsupported file MIME type: ${mime}`));
      return;
    }
    cb(null, true);
  },
});

const departmentEnum = z.enum([
  'it',
  'hr',
  'data',
  'finance',
  'sales',
  'support',
  'engineering',
  'operations',
  'general',
]);

const solveSchema = z.object({
  query: z.string().min(3).max(4000),
  department: departmentEnum.default('general'),
  createActionIfProposed: z.boolean().default(true),
});

const classifySchema = z.object({
  text: z.string().min(3).max(4000),
});

const anomalySchema = z.object({
  metricName: z.string().max(80).optional(),
  values: z.array(z.number()).optional(),
  labels: z.array(z.string()).optional(),
});

const createWorkflowSchema = z.object({
  name: z.string().min(3).max(120),
  triggerType: z.enum(['manual', 'schedule', 'anomaly_alert', 'ticket_created']).default('manual'),
  department: departmentEnum.default('general'),
  promptTemplate: z.string().min(5).max(2000),
  requiresApproval: z.boolean().default(true),
  webhookUrl: z
    .string()
    .url()
    .refine(isSafeWebhookUrl, 'Webhook URL must be a valid public HTTP(S) endpoint')
    .optional()
    .or(z.literal('')),
});

export const workspaceRouter = Router();
workspaceRouter.use(authenticateJwt);

workspaceRouter.post(
  '/workspace/solve',
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const body = solveSchema.parse(req.body);
    const store = getStore();
    const company = await store.findCompanyById(companyId);
    const threshold = company?.accuracyThreshold ?? 90;

    const queryHash = crypto
      .createHash('sha256')
      .update(`${body.department}:${body.query.trim().toLowerCase()}`)
      .digest('hex')
      .slice(0, 16);
    const cacheKey = `solve:${companyId}:${queryHash}`;
    const cache = getCache();

    let result = await cache.get<SolveQueryResponseDTO>(cacheKey);
    let fromCache = false;
    if (result) {
      fromCache = true;
    } else {
      result = await solveQueryWithAiEngine({
        companyId,
        query: body.query,
        department: body.department,
        accuracyThreshold: threshold,
      });

      if (result.status === 'verified' && result.groundednessScore >= threshold) {
        await cache.set(cacheKey, result, 120);
      }
    }

    for (const step of result.trace) {
      emitCompanyEvent(companyId, 'agent:trace', step);
    }

    let createdTask = null;
    let createdApproval = null;
    if (body.createActionIfProposed && result.proposedAction && result.status === 'verified') {
      createdTask = await store.createTask({
        companyId,
        title: result.proposedAction.title,
        description: result.answer,
        department: body.department,
        priority: 'high',
        status: 'pending_approval',
        assignedAgent: result.proposedAction.requestedByAgent,
        createdByUserId: req.auth!.sub,
        requiresApproval: true,
        groundednessScore: result.groundednessScore,
        citations: result.citations,
      });

      createdApproval = await store.createApproval({
        companyId,
        taskId: createdTask.id,
        actionType: result.proposedAction.actionType,
        title: result.proposedAction.title,
        payloadPreview: {
          query: body.query,
          agents: result.selectedAgents,
          citationsCount: result.citations.length,
        },
        requestedByAgent: result.proposedAction.requestedByAgent,
        requestedByUserId: req.auth!.sub,
        status: 'pending',
        groundednessScore: result.groundednessScore,
      });

      emitCompanyEvent(companyId, 'task:created', createdTask);
      emitCompanyEvent(companyId, 'approval:created', createdApproval);
      await cache.delByPrefix(`overview:${companyId}`);
    }

    await store.createThreadEntry({
      companyId,
      userId: req.auth!.sub,
      query: body.query,
      department: body.department,
      result: {
        ...result,
        cached: fromCache,
        createdTask,
        createdApproval,
      },
    });

    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'agent.solve',
      resourceType: 'agent',
      ipAddress: req.ip,
      metadata: {
        status: result.status,
        groundednessScore: result.groundednessScore,
        agents: result.selectedAgents,
        cached: fromCache,
      },
    });

    res.json({
      success: true,
      data: {
        ...result,
        cached: fromCache,
        createdTask,
        createdApproval,
      },
    });
  }),
);

workspaceRouter.get(
  '/workspace/threads',
  asyncHandler(async (req, res) => {
    const entries = await getStore().listThreadEntries(req.tenantId!, 25);
    res.json({ success: true, data: entries });
  }),
);

workspaceRouter.post(
  '/documents/upload',
  requireRoles('super_admin', 'company_admin', 'manager'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const file = req.file;
    if (!file) throw badRequest('Missing file upload field');

    const department = departmentEnum.parse(req.body.department ?? 'general');
    const store = getStore();

    const doc = await store.createDocumentMeta({
      companyId,
      filename: file.originalname,
      mimeType: file.mimetype || 'application/octet-stream',
      sizeBytes: file.size,
      department,
      status: 'indexing',
      chunkCount: 0,
      uploadedByUserId: req.auth!.sub,
    });

    try {
      const ingestResult = await ingestDocumentToAiEngine({
        companyId,
        docId: doc.id,
        department,
        filename: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        fileBuffer: file.buffer,
      });

      const updated = await store.updateDocumentStatus(doc.id, companyId, {
        status: 'indexed',
        chunkCount: ingestResult.chunkCount,
      });

      const cache = getCache();
      await cache.delByPrefix(`overview:${companyId}`);
      await cache.delByPrefix(`solve:${companyId}`);

      await recordAudit({
        companyId,
        actorUserId: req.auth!.sub,
        actorRole: req.auth!.role,
        action: 'document.indexed',
        resourceType: 'document',
        resourceId: doc.id,
        ipAddress: req.ip,
        metadata: { filename: doc.filename, chunkCount: ingestResult.chunkCount },
      });

      emitCompanyEvent(companyId, 'document:indexed', updated);
      res.status(201).json({ success: true, data: updated });
    } catch (err) {
      await store.updateDocumentStatus(doc.id, companyId, { status: 'failed' });
      throw err;
    }
  }),
);

workspaceRouter.post(
  '/documents/seed-sample',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const store = getStore();
    const samples = [
      {
        filename: 'network-runbook-2026.txt',
        mimeType: 'text/plain',
        department: 'it' as const,
        content:
          'WireGuard relay nodes experience TLS handshake timeouts when interface MTU exceeds 1420 bytes. ' +
          'Set WireGuard MTU to 1380 across eng-vpn-relay clusters and verify HTTP 504 gateway pool maxPoolSize=40.',
      },
      {
        filename: 'hr-leave-policy-2027.txt',
        mimeType: 'text/plain',
        department: 'hr' as const,
        content:
          'Full-time employees receive 24 days of annual paid leave per calendar year. ' +
          'Up to 8 unused days may carry over into Q1 of the following year. Remote work equipment stipend is $750 annually.',
      },
      {
        filename: 'q3-sales-revenue.csv',
        mimeType: 'text/csv',
        department: 'data' as const,
        content:
          'month,revenue,conversion_rate,tickets\n' +
          'Jan,142000,21.8,44\nFeb,148500,22.1,41\nMar,151200,22.4,39\n' +
          'Apr,155800,22.6,37\nMay,154000,21.9,43\nJun,118400,16.1,78\n' +
          'Jul,158100,22.3,40\nAug,163400,22.8,36\nSep,168500,23.1,34\n',
      },
    ];

    const createdDocs = [];
    for (const sample of samples) {
      const buf = Buffer.from(sample.content, 'utf-8');
      const doc = await store.createDocumentMeta({
        companyId,
        filename: sample.filename,
        mimeType: sample.mimeType,
        sizeBytes: buf.length,
        department: sample.department,
        status: 'indexing',
        chunkCount: 0,
        uploadedByUserId: req.auth!.sub,
      });
      const ingestResult = await ingestDocumentToAiEngine({
        companyId,
        docId: doc.id,
        department: sample.department,
        filename: sample.filename,
        mimeType: sample.mimeType,
        fileBuffer: buf,
      });
      const updated = await store.updateDocumentStatus(doc.id, companyId, {
        status: 'indexed',
        chunkCount: ingestResult.chunkCount,
      });
      if (updated) createdDocs.push(updated);
    }

    const cache = getCache();
    await cache.delByPrefix(`overview:${companyId}`);
    await cache.delByPrefix(`solve:${companyId}`);

    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'document.sample_pack_seeded',
      resourceType: 'document',
      ipAddress: req.ip,
      metadata: { count: createdDocs.length },
    });

    res.status(201).json({ success: true, data: createdDocs });
  }),
);

workspaceRouter.delete(
  '/documents/:id',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const deleted = await getStore().deleteDocumentMeta(String(req.params.id), companyId);
    if (!deleted) throw notFound('Document not found in your workspace');
    await getCache().delByPrefix(`overview:${companyId}`);
    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'document.deleted',
      resourceType: 'document',
      resourceId: String(req.params.id),
      ipAddress: req.ip,
    });
    res.json({ success: true, data: { deleted: true } });
  }),
);

workspaceRouter.post(
  '/analytics/classify',
  asyncHandler(async (req, res) => {
    const body = classifySchema.parse(req.body);
    const result = await classifyProblemWithAiEngine(body.text);
    res.json({ success: true, data: result });
  }),
);

workspaceRouter.post(
  '/analytics/anomalies',
  asyncHandler(async (req, res) => {
    const body = anomalySchema.parse(req.body);
    const report = await getAnomaliesFromAiEngine({
      companyId: req.tenantId!,
      ...body,
    });
    res.json({ success: true, data: report });
  }),
);

workspaceRouter.get(
  '/workflows',
  asyncHandler(async (req, res) => {
    const workflows = await getStore().listWorkflows(req.tenantId!);
    res.json({ success: true, data: workflows });
  }),
);

workspaceRouter.post(
  '/workflows',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const body = createWorkflowSchema.parse(req.body);
    const wf = await getStore().createWorkflow({
      companyId,
      name: body.name,
      triggerType: body.triggerType,
      department: body.department,
      promptTemplate: body.promptTemplate,
      requiresApproval: body.requiresApproval,
      webhookUrl: body.webhookUrl || undefined,
      isActive: true,
      createdByUserId: req.auth!.sub,
    });

    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'workflow.created',
      resourceType: 'workflow',
      resourceId: wf.id,
      ipAddress: req.ip,
      metadata: { name: wf.name, triggerType: wf.triggerType },
    });

    res.status(201).json({ success: true, data: wf });
  }),
);

workspaceRouter.post(
  '/workflows/:id/run',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const store = getStore();
    const wf = await store.findWorkflowById(String(req.params.id), companyId);
    if (!wf) throw notFound('Workflow not found in your workspace');

    const company = await store.findCompanyById(companyId);
    const solveResult = await solveQueryWithAiEngine({
      companyId,
      query: wf.promptTemplate,
      department: wf.department,
      accuracyThreshold: company?.accuracyThreshold ?? 90,
    });

    const updatedWf = await store.updateWorkflow(wf.id, companyId, {
      runCount: wf.runCount + 1,
      lastRunAt: new Date().toISOString(),
      lastGroundednessScore: solveResult.groundednessScore,
    });

    let approval = null;
    if (wf.requiresApproval) {
      approval = await store.createApproval({
        companyId,
        actionType: 'trigger_workflow',
        title: `Workflow execution: ${wf.name}`,
        payloadPreview: {
          workflowId: wf.id,
          triggerType: wf.triggerType,
          webhookUrl: wf.webhookUrl ?? null,
          summary: solveResult.answer.slice(0, 280),
        },
        requestedByAgent: solveResult.selectedAgents[0] ?? 'master_agent',
        requestedByUserId: req.auth!.sub,
        status: 'pending',
        groundednessScore: solveResult.groundednessScore,
      });
      emitCompanyEvent(companyId, 'approval:created', approval);
      await getCache().delByPrefix(`overview:${companyId}`);
    }

    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'workflow.executed',
      resourceType: 'workflow',
      resourceId: wf.id,
      ipAddress: req.ip,
      metadata: {
        groundednessScore: solveResult.groundednessScore,
        approvalCreated: Boolean(approval),
      },
    });

    res.json({
      success: true,
      data: {
        workflow: updatedWf,
        solveResult,
        approval,
      },
    });
  }),
);

workspaceRouter.patch(
  '/workflows/:id',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const isActive = z.object({ isActive: z.boolean() }).parse(req.body).isActive;
    const updated = await getStore().updateWorkflow(String(req.params.id), companyId, { isActive });
    if (!updated) throw notFound('Workflow not found in your workspace');
    res.json({ success: true, data: updated });
  }),
);

workspaceRouter.delete(
  '/workflows/:id',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const deleted = await getStore().deleteWorkflow(String(req.params.id), companyId);
    if (!deleted) throw notFound('Workflow not found in your workspace');
    res.json({ success: true, data: { deleted: true } });
  }),
);
