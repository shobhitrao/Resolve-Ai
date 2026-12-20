import type { AuditLogDTO, UserRole } from '@resolveai/shared-types';
import { getStore } from '../../db/store.js';

export interface RecordAuditInput {
  companyId: string;
  actorUserId?: string;
  actorRole?: UserRole | 'system';
  action: string;
  resourceType: AuditLogDTO['resourceType'];
  resourceId?: string;
  status?: AuditLogDTO['status'];
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAudit(input: RecordAuditInput): Promise<AuditLogDTO> {
  return getStore().createAuditLog({
    companyId: input.companyId,
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    status: input.status ?? 'success',
    ipAddress: input.ipAddress,
    metadata: input.metadata,
  });
}
