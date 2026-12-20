import crypto from 'node:crypto';
import mongoose from 'mongoose';
import type {
  AgentId,
  ApprovalDTO,
  AuditLogDTO,
  CompanyDTO,
  DocumentMetaDTO,
  TaskDTO,
  UserRole,
  WorkflowDTO,
  WorkspaceThreadEntryDTO,
} from '@resolveai/shared-types';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  ApprovalModel,
  AuditLogModel,
  CompanyModel,
  DocumentMetaModel,
  RefreshSessionModel,
  TaskModel,
  UserModel,
  WorkflowModel,
  WorkspaceThreadModel,
} from './models.js';

export interface StoredUserRecord {
  id: string;
  companyId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  department: CompanyDTO['enabledAgents'][number] extends string ? any : string;
  isActive: boolean;
  createdAt: string;
}

export interface RefreshSessionRecord {
  id: string;
  userId: string;
  companyId: string;
  tokenHash: string;
  expiresAt: string;
  revoked: boolean;
}

export interface DataStore {
  readonly mode: 'mongodb' | 'memory';
  createCompany(input: Omit<CompanyDTO, 'id' | 'createdAt'>): Promise<CompanyDTO>;
  findCompanyById(id: string): Promise<CompanyDTO | null>;
  findCompanyBySlug(slug: string): Promise<CompanyDTO | null>;
  updateCompany(
    id: string,
    patch: Partial<Pick<CompanyDTO, 'name' | 'industry' | 'enabledAgents' | 'accuracyThreshold'>>,
  ): Promise<CompanyDTO | null>;

  createUser(input: Omit<StoredUserRecord, 'id' | 'createdAt'>): Promise<StoredUserRecord>;
  findUserByEmail(email: string, companyId?: string): Promise<StoredUserRecord | null>;
  findUserById(id: string, companyId: string): Promise<StoredUserRecord | null>;
  listUsersByCompany(companyId: string): Promise<StoredUserRecord[]>;
  updateUserRole(
    id: string,
    companyId: string,
    patch: Partial<Pick<StoredUserRecord, 'role' | 'department' | 'isActive'>>,
  ): Promise<StoredUserRecord | null>;

  createRefreshSession(input: Omit<RefreshSessionRecord, 'id'>): Promise<RefreshSessionRecord>;
  findRefreshSession(tokenHash: string): Promise<RefreshSessionRecord | null>;
  revokeRefreshSession(id: string): Promise<void>;

  createTask(input: Omit<TaskDTO, 'id' | 'createdAt' | 'updatedAt'>): Promise<TaskDTO>;
  listTasks(companyId: string, status?: TaskDTO['status']): Promise<TaskDTO[]>;
  findTaskById(id: string, companyId: string): Promise<TaskDTO | null>;
  updateTask(
    id: string,
    companyId: string,
    patch: Partial<Pick<TaskDTO, 'status' | 'assigneeUserId' | 'assignedAgent' | 'priority'>>,
  ): Promise<TaskDTO | null>;

  createApproval(input: Omit<ApprovalDTO, 'id' | 'createdAt'>): Promise<ApprovalDTO>;
  listApprovals(companyId: string, status?: ApprovalDTO['status']): Promise<ApprovalDTO[]>;
  findApprovalById(id: string, companyId: string): Promise<ApprovalDTO | null>;
  updateApproval(
    id: string,
    companyId: string,
    patch: Partial<Pick<ApprovalDTO, 'status' | 'reviewedByUserId' | 'reviewNote' | 'reviewedAt'>>,
  ): Promise<ApprovalDTO | null>;

  createDocumentMeta(input: Omit<DocumentMetaDTO, 'id' | 'createdAt'>): Promise<DocumentMetaDTO>;
  listDocuments(companyId: string): Promise<DocumentMetaDTO[]>;
  updateDocumentStatus(
    id: string,
    companyId: string,
    patch: Partial<Pick<DocumentMetaDTO, 'status' | 'chunkCount'>>,
  ): Promise<DocumentMetaDTO | null>;
  deleteDocumentMeta(id: string, companyId: string): Promise<boolean>;

  createWorkflow(
    input: Omit<WorkflowDTO, 'id' | 'createdAt' | 'runCount'>,
  ): Promise<WorkflowDTO>;
  listWorkflows(companyId: string): Promise<WorkflowDTO[]>;
  findWorkflowById(id: string, companyId: string): Promise<WorkflowDTO | null>;
  updateWorkflow(
    id: string,
    companyId: string,
    patch: Partial<Pick<WorkflowDTO, 'isActive' | 'runCount' | 'lastRunAt' | 'lastGroundednessScore'>>,
  ): Promise<WorkflowDTO | null>;
  deleteWorkflow(id: string, companyId: string): Promise<boolean>;

  createThreadEntry(
    input: Omit<WorkspaceThreadEntryDTO, 'id' | 'createdAt'>,
  ): Promise<WorkspaceThreadEntryDTO>;
  listThreadEntries(companyId: string, limit?: number): Promise<WorkspaceThreadEntryDTO[]>;

  createAuditLog(input: Omit<AuditLogDTO, 'id' | 'createdAt'>): Promise<AuditLogDTO>;
  listAuditLogs(companyId: string, limit?: number): Promise<AuditLogDTO[]>;

  resetForTests?(): void;
}

function newId(): string {
  return crypto.randomUUID();
}

function toIso(value: Date | string | undefined): string {
  if (!value) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : value;
}

export class MemoryDataStore implements DataStore {
  readonly mode = 'memory' as const;
  private companies = new Map<string, CompanyDTO>();
  private users = new Map<string, StoredUserRecord>();
  private sessions = new Map<string, RefreshSessionRecord>();
  private tasks = new Map<string, TaskDTO>();
  private approvals = new Map<string, ApprovalDTO>();
  private documents = new Map<string, DocumentMetaDTO>();
  private workflows = new Map<string, WorkflowDTO>();
  private threads: WorkspaceThreadEntryDTO[] = [];
  private audits: AuditLogDTO[] = [];

  resetForTests(): void {
    this.companies.clear();
    this.users.clear();
    this.sessions.clear();
    this.tasks.clear();
    this.approvals.clear();
    this.documents.clear();
    this.workflows.clear();
    this.threads = [];
    this.audits = [];
  }

  async createCompany(input: Omit<CompanyDTO, 'id' | 'createdAt'>): Promise<CompanyDTO> {
    const record: CompanyDTO = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.companies.set(record.id, record);
    return record;
  }

  async findCompanyById(id: string): Promise<CompanyDTO | null> {
    return this.companies.get(id) ?? null;
  }

  async findCompanyBySlug(slug: string): Promise<CompanyDTO | null> {
    const normalized = slug.toLowerCase().trim();
    for (const c of this.companies.values()) {
      if (c.slug === normalized) return c;
    }
    return null;
  }

  async updateCompany(
    id: string,
    patch: Partial<Pick<CompanyDTO, 'name' | 'industry' | 'enabledAgents' | 'accuracyThreshold'>>,
  ): Promise<CompanyDTO | null> {
    const existing = this.companies.get(id);
    if (!existing) return null;
    const updated: CompanyDTO = { ...existing, ...patch };
    this.companies.set(id, updated);
    return updated;
  }

  async createUser(input: Omit<StoredUserRecord, 'id' | 'createdAt'>): Promise<StoredUserRecord> {
    const record: StoredUserRecord = {
      ...input,
      email: input.email.toLowerCase().trim(),
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.users.set(record.id, record);
    return record;
  }

  async findUserByEmail(email: string, companyId?: string): Promise<StoredUserRecord | null> {
    const normalized = email.toLowerCase().trim();
    for (const u of this.users.values()) {
      if (u.email === normalized && (!companyId || u.companyId === companyId)) {
        return u;
      }
    }
    return null;
  }

  async findUserById(id: string, companyId: string): Promise<StoredUserRecord | null> {
    const u = this.users.get(id);
    if (!u || u.companyId !== companyId) return null;
    return u;
  }

  async listUsersByCompany(companyId: string): Promise<StoredUserRecord[]> {
    return [...this.users.values()]
      .filter((u) => u.companyId === companyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateUserRole(
    id: string,
    companyId: string,
    patch: Partial<Pick<StoredUserRecord, 'role' | 'department' | 'isActive'>>,
  ): Promise<StoredUserRecord | null> {
    const u = await this.findUserById(id, companyId);
    if (!u) return null;
    const updated: StoredUserRecord = { ...u, ...patch };
    this.users.set(id, updated);
    return updated;
  }

  async createRefreshSession(
    input: Omit<RefreshSessionRecord, 'id'>,
  ): Promise<RefreshSessionRecord> {
    const record: RefreshSessionRecord = { ...input, id: newId() };
    this.sessions.set(record.id, record);
    return record;
  }

  async findRefreshSession(tokenHash: string): Promise<RefreshSessionRecord | null> {
    for (const s of this.sessions.values()) {
      if (s.tokenHash === tokenHash) return s;
    }
    return null;
  }

  async revokeRefreshSession(id: string): Promise<void> {
    const s = this.sessions.get(id);
    if (s) {
      this.sessions.set(id, { ...s, revoked: true });
    }
  }

  async createTask(input: Omit<TaskDTO, 'id' | 'createdAt' | 'updatedAt'>): Promise<TaskDTO> {
    const now = new Date().toISOString();
    const record: TaskDTO = { ...input, id: newId(), createdAt: now, updatedAt: now };
    this.tasks.set(record.id, record);
    return record;
  }

  async listTasks(companyId: string, status?: TaskDTO['status']): Promise<TaskDTO[]> {
    return [...this.tasks.values()]
      .filter((t) => t.companyId === companyId && (!status || t.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findTaskById(id: string, companyId: string): Promise<TaskDTO | null> {
    const t = this.tasks.get(id);
    if (!t || t.companyId !== companyId) return null;
    return t;
  }

  async updateTask(
    id: string,
    companyId: string,
    patch: Partial<Pick<TaskDTO, 'status' | 'assigneeUserId' | 'assignedAgent' | 'priority'>>,
  ): Promise<TaskDTO | null> {
    const existing = await this.findTaskById(id, companyId);
    if (!existing) return null;
    const updated: TaskDTO = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.tasks.set(id, updated);
    return updated;
  }

  async createApproval(input: Omit<ApprovalDTO, 'id' | 'createdAt'>): Promise<ApprovalDTO> {
    const record: ApprovalDTO = { ...input, id: newId(), createdAt: new Date().toISOString() };
    this.approvals.set(record.id, record);
    return record;
  }

  async listApprovals(companyId: string, status?: ApprovalDTO['status']): Promise<ApprovalDTO[]> {
    return [...this.approvals.values()]
      .filter((a) => a.companyId === companyId && (!status || a.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findApprovalById(id: string, companyId: string): Promise<ApprovalDTO | null> {
    const a = this.approvals.get(id);
    if (!a || a.companyId !== companyId) return null;
    return a;
  }

  async updateApproval(
    id: string,
    companyId: string,
    patch: Partial<Pick<ApprovalDTO, 'status' | 'reviewedByUserId' | 'reviewNote' | 'reviewedAt'>>,
  ): Promise<ApprovalDTO | null> {
    const existing = await this.findApprovalById(id, companyId);
    if (!existing) return null;
    const updated: ApprovalDTO = { ...existing, ...patch };
    this.approvals.set(id, updated);
    return updated;
  }

  async createDocumentMeta(
    input: Omit<DocumentMetaDTO, 'id' | 'createdAt'>,
  ): Promise<DocumentMetaDTO> {
    const record: DocumentMetaDTO = { ...input, id: newId(), createdAt: new Date().toISOString() };
    this.documents.set(record.id, record);
    return record;
  }

  async listDocuments(companyId: string): Promise<DocumentMetaDTO[]> {
    return [...this.documents.values()]
      .filter((d) => d.companyId === companyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateDocumentStatus(
    id: string,
    companyId: string,
    patch: Partial<Pick<DocumentMetaDTO, 'status' | 'chunkCount'>>,
  ): Promise<DocumentMetaDTO | null> {
    const doc = this.documents.get(id);
    if (!doc || doc.companyId !== companyId) return null;
    const updated: DocumentMetaDTO = { ...doc, ...patch };
    this.documents.set(id, updated);
    return updated;
  }

  async deleteDocumentMeta(id: string, companyId: string): Promise<boolean> {
    const doc = this.documents.get(id);
    if (!doc || doc.companyId !== companyId) return false;
    return this.documents.delete(id);
  }

  async createWorkflow(
    input: Omit<WorkflowDTO, 'id' | 'createdAt' | 'runCount'>,
  ): Promise<WorkflowDTO> {
    const record: WorkflowDTO = {
      ...input,
      id: newId(),
      runCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.workflows.set(record.id, record);
    return record;
  }

  async listWorkflows(companyId: string): Promise<WorkflowDTO[]> {
    return [...this.workflows.values()]
      .filter((w) => w.companyId === companyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findWorkflowById(id: string, companyId: string): Promise<WorkflowDTO | null> {
    const w = this.workflows.get(id);
    if (!w || w.companyId !== companyId) return null;
    return w;
  }

  async updateWorkflow(
    id: string,
    companyId: string,
    patch: Partial<Pick<WorkflowDTO, 'isActive' | 'runCount' | 'lastRunAt' | 'lastGroundednessScore'>>,
  ): Promise<WorkflowDTO | null> {
    const existing = await this.findWorkflowById(id, companyId);
    if (!existing) return null;
    const updated: WorkflowDTO = { ...existing, ...patch };
    this.workflows.set(id, updated);
    return updated;
  }

  async deleteWorkflow(id: string, companyId: string): Promise<boolean> {
    const w = await this.findWorkflowById(id, companyId);
    if (!w) return false;
    return this.workflows.delete(id);
  }

  async createThreadEntry(
    input: Omit<WorkspaceThreadEntryDTO, 'id' | 'createdAt'>,
  ): Promise<WorkspaceThreadEntryDTO> {
    const entry: WorkspaceThreadEntryDTO = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.threads.unshift(entry);
    return entry;
  }

  async listThreadEntries(companyId: string, limit = 25): Promise<WorkspaceThreadEntryDTO[]> {
    return this.threads.filter((t) => t.companyId === companyId).slice(0, limit);
  }

  async createAuditLog(input: Omit<AuditLogDTO, 'id' | 'createdAt'>): Promise<AuditLogDTO> {
    const record: AuditLogDTO = { ...input, id: newId(), createdAt: new Date().toISOString() };
    this.audits.unshift(record);
    return record;
  }

  async listAuditLogs(companyId: string, limit = 50): Promise<AuditLogDTO[]> {
    return this.audits.filter((a) => a.companyId === companyId).slice(0, limit);
  }
}

export class MongoDataStore implements DataStore {
  readonly mode = 'mongodb' as const;

  private mapCompany(doc: any): CompanyDTO {
    return {
      id: String(doc._id),
      name: doc.name,
      slug: doc.slug,
      industry: doc.industry,
      plan: doc.plan,
      enabledAgents: doc.enabledAgents as AgentId[],
      accuracyThreshold: doc.accuracyThreshold,
      createdAt: toIso(doc.createdAt),
    };
  }

  private mapUser(doc: any): StoredUserRecord {
    return {
      id: String(doc._id),
      companyId: doc.companyId,
      name: doc.name,
      email: doc.email,
      passwordHash: doc.passwordHash,
      role: doc.role,
      department: doc.department,
      isActive: doc.isActive,
      createdAt: toIso(doc.createdAt),
    };
  }

  private mapTask(doc: any): TaskDTO {
    return {
      id: String(doc._id),
      companyId: doc.companyId,
      title: doc.title,
      description: doc.description,
      department: doc.department,
      priority: doc.priority,
      status: doc.status,
      assignedAgent: doc.assignedAgent,
      assigneeUserId: doc.assigneeUserId,
      createdByUserId: doc.createdByUserId,
      requiresApproval: doc.requiresApproval,
      groundednessScore: doc.groundednessScore,
      citations: doc.citations ?? [],
      createdAt: toIso(doc.createdAt),
      updatedAt: toIso(doc.updatedAt),
    };
  }

  private mapApproval(doc: any): ApprovalDTO {
    return {
      id: String(doc._id),
      companyId: doc.companyId,
      taskId: doc.taskId,
      actionType: doc.actionType,
      title: doc.title,
      payloadPreview: doc.payloadPreview ?? {},
      requestedByAgent: doc.requestedByAgent,
      requestedByUserId: doc.requestedByUserId,
      status: doc.status,
      reviewedByUserId: doc.reviewedByUserId,
      reviewNote: doc.reviewNote,
      groundednessScore: doc.groundednessScore,
      createdAt: toIso(doc.createdAt),
      reviewedAt: doc.reviewedAt ? toIso(doc.reviewedAt) : undefined,
    };
  }

  private mapDocument(doc: any): DocumentMetaDTO {
    return {
      id: String(doc._id),
      companyId: doc.companyId,
      filename: doc.filename,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      department: doc.department,
      status: doc.status,
      chunkCount: doc.chunkCount,
      uploadedByUserId: doc.uploadedByUserId,
      createdAt: toIso(doc.createdAt),
    };
  }

  private mapAudit(doc: any): AuditLogDTO {
    return {
      id: String(doc._id),
      companyId: doc.companyId,
      actorUserId: doc.actorUserId,
      actorRole: doc.actorRole,
      action: doc.action,
      resourceType: doc.resourceType,
      resourceId: doc.resourceId,
      status: doc.status,
      ipAddress: doc.ipAddress,
      metadata: doc.metadata,
      createdAt: toIso(doc.createdAt),
    };
  }

  async createCompany(input: Omit<CompanyDTO, 'id' | 'createdAt'>): Promise<CompanyDTO> {
    const doc = await CompanyModel.create({ _id: newId(), ...input });
    return this.mapCompany(doc.toObject());
  }

  async findCompanyById(id: string): Promise<CompanyDTO | null> {
    const doc = await CompanyModel.findById(id).lean();
    return doc ? this.mapCompany(doc) : null;
  }

  async findCompanyBySlug(slug: string): Promise<CompanyDTO | null> {
    const doc = await CompanyModel.findOne({ slug: slug.toLowerCase().trim() }).lean();
    return doc ? this.mapCompany(doc) : null;
  }

  async updateCompany(
    id: string,
    patch: Partial<Pick<CompanyDTO, 'name' | 'industry' | 'enabledAgents' | 'accuracyThreshold'>>,
  ): Promise<CompanyDTO | null> {
    const doc = await CompanyModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
    return doc ? this.mapCompany(doc) : null;
  }

  async createUser(input: Omit<StoredUserRecord, 'id' | 'createdAt'>): Promise<StoredUserRecord> {
    const doc = await UserModel.create({ _id: newId(), ...input });
    return this.mapUser(doc.toObject());
  }

  async findUserByEmail(email: string, companyId?: string): Promise<StoredUserRecord | null> {
    const query: Record<string, unknown> = { email: email.toLowerCase().trim() };
    if (companyId) query.companyId = companyId;
    const doc = await UserModel.findOne(query).lean();
    return doc ? this.mapUser(doc) : null;
  }

  async findUserById(id: string, companyId: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ _id: id, companyId }).lean();
    return doc ? this.mapUser(doc) : null;
  }

  async listUsersByCompany(companyId: string): Promise<StoredUserRecord[]> {
    const docs = await UserModel.find({ companyId }).sort({ createdAt: -1 }).lean();
    return docs.map((d) => this.mapUser(d));
  }

  async updateUserRole(
    id: string,
    companyId: string,
    patch: Partial<Pick<StoredUserRecord, 'role' | 'department' | 'isActive'>>,
  ): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOneAndUpdate(
      { _id: id, companyId },
      { $set: patch },
      { new: true },
    ).lean();
    return doc ? this.mapUser(doc) : null;
  }

  async createRefreshSession(
    input: Omit<RefreshSessionRecord, 'id'>,
  ): Promise<RefreshSessionRecord> {
    const doc = await RefreshSessionModel.create({
      _id: newId(),
      userId: input.userId,
      companyId: input.companyId,
      tokenHash: input.tokenHash,
      expiresAt: new Date(input.expiresAt),
      revoked: input.revoked,
    });
    const obj = doc.toObject();
    return {
      id: String(obj._id),
      userId: obj.userId,
      companyId: obj.companyId,
      tokenHash: obj.tokenHash,
      expiresAt: toIso(obj.expiresAt),
      revoked: obj.revoked,
    };
  }

  async findRefreshSession(tokenHash: string): Promise<RefreshSessionRecord | null> {
    const doc = await RefreshSessionModel.findOne({ tokenHash }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      userId: doc.userId,
      companyId: doc.companyId,
      tokenHash: doc.tokenHash,
      expiresAt: toIso(doc.expiresAt),
      revoked: doc.revoked,
    };
  }

  async revokeRefreshSession(id: string): Promise<void> {
    await RefreshSessionModel.updateOne({ _id: id }, { $set: { revoked: true } });
  }

  async createTask(input: Omit<TaskDTO, 'id' | 'createdAt' | 'updatedAt'>): Promise<TaskDTO> {
    const doc = await TaskModel.create({ _id: newId(), ...input });
    return this.mapTask(doc.toObject());
  }

  async listTasks(companyId: string, status?: TaskDTO['status']): Promise<TaskDTO[]> {
    const query: Record<string, unknown> = { companyId };
    if (status) query.status = status;
    const docs = await TaskModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d) => this.mapTask(d));
  }

  async findTaskById(id: string, companyId: string): Promise<TaskDTO | null> {
    const doc = await TaskModel.findOne({ _id: id, companyId }).lean();
    return doc ? this.mapTask(doc) : null;
  }

  async updateTask(
    id: string,
    companyId: string,
    patch: Partial<Pick<TaskDTO, 'status' | 'assigneeUserId' | 'assignedAgent' | 'priority'>>,
  ): Promise<TaskDTO | null> {
    const doc = await TaskModel.findOneAndUpdate(
      { _id: id, companyId },
      { $set: patch },
      { new: true },
    ).lean();
    return doc ? this.mapTask(doc) : null;
  }

  async createApproval(input: Omit<ApprovalDTO, 'id' | 'createdAt'>): Promise<ApprovalDTO> {
    const doc = await ApprovalModel.create({ _id: newId(), ...input });
    return this.mapApproval(doc.toObject());
  }

  async listApprovals(companyId: string, status?: ApprovalDTO['status']): Promise<ApprovalDTO[]> {
    const query: Record<string, unknown> = { companyId };
    if (status) query.status = status;
    const docs = await ApprovalModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d) => this.mapApproval(d));
  }

  async findApprovalById(id: string, companyId: string): Promise<ApprovalDTO | null> {
    const doc = await ApprovalModel.findOne({ _id: id, companyId }).lean();
    return doc ? this.mapApproval(doc) : null;
  }

  async updateApproval(
    id: string,
    companyId: string,
    patch: Partial<Pick<ApprovalDTO, 'status' | 'reviewedByUserId' | 'reviewNote' | 'reviewedAt'>>,
  ): Promise<ApprovalDTO | null> {
    const doc = await ApprovalModel.findOneAndUpdate(
      { _id: id, companyId },
      { $set: patch },
      { new: true },
    ).lean();
    return doc ? this.mapApproval(doc) : null;
  }

  async createDocumentMeta(
    input: Omit<DocumentMetaDTO, 'id' | 'createdAt'>,
  ): Promise<DocumentMetaDTO> {
    const doc = await DocumentMetaModel.create({ _id: newId(), ...input });
    return this.mapDocument(doc.toObject());
  }

  async listDocuments(companyId: string): Promise<DocumentMetaDTO[]> {
    const docs = await DocumentMetaModel.find({ companyId }).sort({ createdAt: -1 }).lean();
    return docs.map((d) => this.mapDocument(d));
  }

  async updateDocumentStatus(
    id: string,
    companyId: string,
    patch: Partial<Pick<DocumentMetaDTO, 'status' | 'chunkCount'>>,
  ): Promise<DocumentMetaDTO | null> {
    const doc = await DocumentMetaModel.findOneAndUpdate(
      { _id: id, companyId },
      { $set: patch },
      { new: true },
    ).lean();
    return doc ? this.mapDocument(doc) : null;
  }

  async deleteDocumentMeta(id: string, companyId: string): Promise<boolean> {
    const res = await DocumentMetaModel.deleteOne({ _id: id, companyId });
    return res.deletedCount > 0;
  }

  private mapWorkflow(doc: any): WorkflowDTO {
    return {
      id: String(doc._id),
      companyId: doc.companyId,
      name: doc.name,
      triggerType: doc.triggerType,
      department: doc.department,
      promptTemplate: doc.promptTemplate,
      requiresApproval: doc.requiresApproval,
      webhookUrl: doc.webhookUrl,
      isActive: doc.isActive,
      runCount: doc.runCount,
      lastRunAt: doc.lastRunAt ? toIso(doc.lastRunAt) : undefined,
      lastGroundednessScore: doc.lastGroundednessScore,
      createdByUserId: doc.createdByUserId,
      createdAt: toIso(doc.createdAt),
    };
  }

  async createWorkflow(
    input: Omit<WorkflowDTO, 'id' | 'createdAt' | 'runCount'>,
  ): Promise<WorkflowDTO> {
    const doc = await WorkflowModel.create({ _id: newId(), ...input, runCount: 0 });
    return this.mapWorkflow(doc.toObject());
  }

  async listWorkflows(companyId: string): Promise<WorkflowDTO[]> {
    const docs = await WorkflowModel.find({ companyId }).sort({ createdAt: -1 }).lean();
    return docs.map((d) => this.mapWorkflow(d));
  }

  async findWorkflowById(id: string, companyId: string): Promise<WorkflowDTO | null> {
    const doc = await WorkflowModel.findOne({ _id: id, companyId }).lean();
    return doc ? this.mapWorkflow(doc) : null;
  }

  async updateWorkflow(
    id: string,
    companyId: string,
    patch: Partial<Pick<WorkflowDTO, 'isActive' | 'runCount' | 'lastRunAt' | 'lastGroundednessScore'>>,
  ): Promise<WorkflowDTO | null> {
    const doc = await WorkflowModel.findOneAndUpdate(
      { _id: id, companyId },
      { $set: patch },
      { new: true },
    ).lean();
    return doc ? this.mapWorkflow(doc) : null;
  }

  async deleteWorkflow(id: string, companyId: string): Promise<boolean> {
    const res = await WorkflowModel.deleteOne({ _id: id, companyId });
    return res.deletedCount > 0;
  }

  async createThreadEntry(
    input: Omit<WorkspaceThreadEntryDTO, 'id' | 'createdAt'>,
  ): Promise<WorkspaceThreadEntryDTO> {
    const doc = await WorkspaceThreadModel.create({ _id: newId(), ...input });
    const obj = doc.toObject();
    return {
      id: String(obj._id),
      companyId: obj.companyId,
      userId: obj.userId,
      query: obj.query,
      department: obj.department as WorkspaceThreadEntryDTO['department'],
      result: obj.result as WorkspaceThreadEntryDTO['result'],
      createdAt: toIso(obj.createdAt),
    };
  }

  async listThreadEntries(companyId: string, limit = 25): Promise<WorkspaceThreadEntryDTO[]> {
    const docs = await WorkspaceThreadModel.find({ companyId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.map((d: any) => ({
      id: String(d._id),
      companyId: d.companyId,
      userId: d.userId,
      query: d.query,
      department: d.department,
      result: d.result,
      createdAt: toIso(d.createdAt),
    }));
  }

  async createAuditLog(input: Omit<AuditLogDTO, 'id' | 'createdAt'>): Promise<AuditLogDTO> {
    const doc = await AuditLogModel.create({ _id: newId(), ...input });
    return this.mapAudit(doc.toObject());
  }

  async listAuditLogs(companyId: string, limit = 50): Promise<AuditLogDTO[]> {
    const docs = await AuditLogModel.find({ companyId }).sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map((d) => this.mapAudit(d));
  }
}

let activeStore: DataStore = new MemoryDataStore();

export async function initDataStore(): Promise<DataStore> {
  if (!env.MONGODB_URI) {
    logger.info('MONGODB_URI not configured; using in-memory store for local development');
    activeStore = new MemoryDataStore();
    return activeStore;
  }

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  logger.info('Connected to MongoDB');
  activeStore = new MongoDataStore();
  return activeStore;
}

export function getStore(): DataStore {
  return activeStore;
}

export function setStoreForTests(store: DataStore): void {
  activeStore = store;
}
