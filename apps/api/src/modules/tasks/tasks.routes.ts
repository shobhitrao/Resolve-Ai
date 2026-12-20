import { Router } from 'express';
import { z } from 'zod';
import { getCache } from '../../config/cache.js';
import { getStore } from '../../db/store.js';
import { authenticateJwt, asyncHandler, requireRoles } from '../../middleware/auth.js';
import { emitCompanyEvent } from '../../sockets/socketServer.js';
import { storeVerifiedMemory } from '../../utils/aiClient.js';
import { badRequest, notFound } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';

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

const agentEnum = z.enum([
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
]);

const createTaskSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(4000),
  department: departmentEnum.default('general'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assignedAgent: agentEnum.optional(),
  requiresApproval: z.boolean().default(false),
  actionType: z
    .enum(['assign_task', 'send_email', 'create_ticket', 'trigger_workflow', 'execute_script'])
    .optional(),
});

const updateTaskSchema = z.object({
  status: z
    .enum(['pending', 'in_progress', 'pending_approval', 'approved', 'completed', 'rejected'])
    .optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  assigneeUserId: z.string().optional(),
});

const reviewApprovalSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().max(500).optional(),
});

export const tasksRouter = Router();
tasksRouter.use(authenticateJwt);

tasksRouter.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const status = typeof req.query.status === 'string' ? (req.query.status as any) : undefined;
    const tasks = await getStore().listTasks(companyId, status);
    res.json({ success: true, data: tasks });
  }),
);

tasksRouter.post(
  '/tasks',
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const body = createTaskSchema.parse(req.body);
    const store = getStore();

    const task = await store.createTask({
      companyId,
      title: body.title,
      description: body.description,
      department: body.department,
      priority: body.priority,
      status: body.requiresApproval ? 'pending_approval' : 'pending',
      assignedAgent: body.assignedAgent ?? 'master_agent',
      createdByUserId: req.auth!.sub,
      requiresApproval: body.requiresApproval,
      citations: [],
    });

    let approval = null;
    if (body.requiresApproval) {
      approval = await store.createApproval({
        companyId,
        taskId: task.id,
        actionType: body.actionType ?? 'assign_task',
        title: `Execute: ${body.title}`,
        payloadPreview: {
          department: body.department,
          priority: body.priority,
          agent: body.assignedAgent ?? 'master_agent',
        },
        requestedByAgent: body.assignedAgent ?? 'master_agent',
        requestedByUserId: req.auth!.sub,
        status: 'pending',
        groundednessScore: 95,
      });
      emitCompanyEvent(companyId, 'approval:created', approval);
    }

    await getCache().delByPrefix(`overview:${companyId}`);
    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'task.created',
      resourceType: 'task',
      resourceId: task.id,
      ipAddress: req.ip,
      metadata: { requiresApproval: body.requiresApproval },
    });

    emitCompanyEvent(companyId, 'task:created', task);
    res.status(201).json({ success: true, data: { task, approval } });
  }),
);

tasksRouter.patch(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const patch = updateTaskSchema.parse(req.body);
    const updated = await getStore().updateTask(String(req.params.id), companyId, patch);
    if (!updated) throw notFound('Task not found in your workspace');

    await getCache().delByPrefix(`overview:${companyId}`);
    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'task.updated',
      resourceType: 'task',
      resourceId: updated.id,
      ipAddress: req.ip,
      metadata: patch,
    });

    emitCompanyEvent(companyId, 'task:updated', updated);
    res.json({ success: true, data: updated });
  }),
);

tasksRouter.get(
  '/approvals',
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const status = typeof req.query.status === 'string' ? (req.query.status as any) : undefined;
    const approvals = await getStore().listApprovals(companyId, status);
    res.json({ success: true, data: approvals });
  }),
);

tasksRouter.post(
  '/approvals/:id/review',
  requireRoles('super_admin', 'company_admin', 'manager'),
  asyncHandler(async (req, res) => {
    const companyId = req.tenantId!;
    const store = getStore();
    const body = reviewApprovalSchema.parse(req.body);

    const existing = await store.findApprovalById(String(req.params.id), companyId);
    if (!existing) throw notFound('Approval request not found in your workspace');
    if (existing.status !== 'pending') {
      throw badRequest(`Approval already finalized as ${existing.status}`);
    }

    const updatedApproval = await store.updateApproval(existing.id, companyId, {
      status: body.decision,
      reviewedByUserId: req.auth!.sub,
      reviewNote: body.reviewNote,
      reviewedAt: new Date().toISOString(),
    });

    if (existing.taskId) {
      await store.updateTask(existing.taskId, companyId, {
        status: body.decision === 'approved' ? 'approved' : 'rejected',
      });
    }

    if (body.decision === 'approved') {
      void storeVerifiedMemory({
        companyId,
        memoryId: existing.id,
        query: existing.title,
        resolution: JSON.stringify(existing.payloadPreview),
        department: existing.requestedByAgent.replace('_agent', ''),
        groundednessScore: existing.groundednessScore,
      }).catch(() => {});
    }

    await getCache().delByPrefix(`overview:${companyId}`);
    await recordAudit({
      companyId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: `approval.${body.decision}`,
      resourceType: 'approval',
      resourceId: existing.id,
      ipAddress: req.ip,
      metadata: { reviewNote: body.reviewNote, taskId: existing.taskId },
    });

    emitCompanyEvent(companyId, 'approval:reviewed', updatedApproval);
    res.json({ success: true, data: updatedApproval });
  }),
);
