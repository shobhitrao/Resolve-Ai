import { Router } from 'express';
import { z } from 'zod';
import type { DashboardOverviewDTO } from '@resolveai/shared-types';
import { getCache } from '../../config/cache.js';
import { getStore } from '../../db/store.js';
import { authenticateJwt, asyncHandler, requireRoles } from '../../middleware/auth.js';
import { fetchAiAgentRegistry, fetchAiEngineHealth } from '../../utils/aiClient.js';
import { notFound } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { createWorkspaceUser } from '../auth/auth.service.js';

const createUserSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['company_admin', 'manager', 'employee']).default('employee'),
  department: z
    .enum([
      'it',
      'hr',
      'data',
      'finance',
      'sales',
      'support',
      'engineering',
      'operations',
      'general',
    ])
    .default('general'),
});

const updateUserSchema = z.object({
  role: z.enum(['company_admin', 'manager', 'employee']).optional(),
  department: z
    .enum([
      'it',
      'hr',
      'data',
      'finance',
      'sales',
      'support',
      'engineering',
      'operations',
      'general',
    ])
    .optional(),
  isActive: z.boolean().optional(),
});

const registerDocSchema = z.object({
  filename: z.string().min(1).max(200),
  mimeType: z.string().default('application/pdf'),
  sizeBytes: z.number().int().positive().default(1024),
  department: z
    .enum([
      'it',
      'hr',
      'data',
      'finance',
      'sales',
      'support',
      'engineering',
      'operations',
      'general',
    ])
    .default('general'),
});

const updateCompanySchema = z.object({
  name: z.string().min(2).max(80).optional(),
  industry: z.string().min(2).max(60).optional(),
  accuracyThreshold: z.number().int().min(70).max(100).optional(),
  enabledAgents: z
    .array(
      z.enum([
        'master_agent',
        'it_agent',
        'hr_agent',
        'data_agent',
        'verifier_agent',
        'finance_agent',
        'sales_agent',
        'support_agent',
        'coding_agent',
        'research_agent',
        'operations_agent',
      ]),
    )
    .optional(),
});

export const adminRouter = Router();
adminRouter.use(authenticateJwt);

adminRouter.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const cacheKey = `overview:${companyId}`;
    const cache = getCache();
    const cached = await cache.get<DashboardOverviewDTO>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const store = getStore();
    const [company, tasks, approvals, docs, audits] = await Promise.all([
      store.findCompanyById(companyId),
      store.listTasks(companyId),
      store.listApprovals(companyId),
      store.listDocuments(companyId),
      store.listAuditLogs(companyId, 20),
    ]);

    if (!company) throw notFound('Workspace not found');

    const scoredTasks = tasks.filter((t) => typeof t.groundednessScore === 'number');
    const avgGroundedness =
      scoredTasks.length > 0
        ? Math.round(
            (scoredTasks.reduce((acc, t) => acc + (t.groundednessScore ?? 0), 0) /
              scoredTasks.length) *
              10,
          ) / 10
        : 96.2;

    const overview: DashboardOverviewDTO = {
      company,
      metrics: {
        activeAgents: company.enabledAgents.length,
        totalTasks: tasks.length,
        openTasks: tasks.filter((t) => !['completed', 'rejected'].includes(t.status)).length,
        pendingApprovals: approvals.filter((a) => a.status === 'pending').length,
        indexedDocuments: docs.filter((d) => d.status === 'indexed').length,
        avgGroundednessScore: avgGroundedness,
        auditEventsLast24h: audits.length,
      },
      recentTasks: tasks.slice(0, 6),
      pendingApprovals: approvals.filter((a) => a.status === 'pending').slice(0, 5),
      recentAuditLogs: audits.slice(0, 8),
    };

    await cache.set(cacheKey, overview, 15);
    res.json({ success: true, data: overview });
  }),
);

adminRouter.get(
  '/agents/status',
  asyncHandler(async (req, res) => {
    const company = await getStore().findCompanyById(req.tenantId!);
    const [aiHealth, registry] = await Promise.all([
      fetchAiEngineHealth(),
      fetchAiAgentRegistry(),
    ]);
    res.json({
      success: true,
      data: {
        enabledAgents: company?.enabledAgents ?? [],
        accuracyThreshold: company?.accuracyThreshold ?? 90,
        aiEngine: aiHealth,
        registry,
      },
    });
  }),
);

adminRouter.patch(
  '/company',
  requireRoles('super_admin', 'company_admin'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const patch = updateCompanySchema.parse(req.body);
    const updated = await getStore().updateCompany(companyId, patch);
    if (!updated) throw notFound('Workspace not found');

    await getCache().delByPrefix(`overview:${companyId}`);
    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'company.updated',
      resourceType: 'company',
      resourceId: companyId,
      ipAddress: req.ip,
      metadata: patch,
    });

    res.json({ success: true, data: updated });
  }),
);

adminRouter.get(
  '/users',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const users = await getStore().listUsersByCompany(req.tenantId!);
    res.json({
      success: true,
      data: users.map(({ passwordHash: _pw, ...safe }) => safe),
    });
  }),
);

adminRouter.post(
  '/users',
  requireRoles('super_admin', 'company_admin'),
  asyncHandler(async (req, res) => {
    const body = createUserSchema.parse(req.body);
    const created = await createWorkspaceUser({
      companyId: req.tenantId!,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      ipAddress: req.ip,
      ...body,
    });
    res.status(201).json({ success: true, data: created });
  }),
);

adminRouter.patch(
  '/users/:id',
  requireRoles('super_admin', 'company_admin'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const patch = updateUserSchema.parse(req.body);
    const updated = await getStore().updateUserRole(String(req.params.id), companyId, patch);
    if (!updated) throw notFound('User not found in your workspace');

    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'user.updated',
      resourceType: 'user',
      resourceId: updated.id,
      ipAddress: req.ip,
      metadata: patch,
    });

    const { passwordHash: _pw, ...safe } = updated;
    res.json({ success: true, data: safe });
  }),
);

adminRouter.get(
  '/documents',
  asyncHandler(async (req, res) => {
    const docs = await getStore().listDocuments(req.tenantId!);
    res.json({ success: true, data: docs });
  }),
);

adminRouter.post(
  '/documents',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const body = registerDocSchema.parse(req.body);
    const doc = await getStore().createDocumentMeta({
      companyId,
      filename: body.filename,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
      department: body.department,
      status: 'queued',
      chunkCount: 0,
      uploadedByUserId: req.auth!.sub,
    });

    await getCache().delByPrefix(`overview:${companyId}`);
    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'document.queued',
      resourceType: 'document',
      resourceId: doc.id,
      ipAddress: req.ip,
      metadata: { filename: doc.filename, department: doc.department },
    });

    res.status(202).json({ success: true, data: doc });
  }),
);

adminRouter.get(
  '/audit-logs',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit ?? 50) || 50, 200);
    const logs = await getStore().listAuditLogs(req.tenantId!, limit);
    res.json({ success: true, data: logs });
  }),
);
