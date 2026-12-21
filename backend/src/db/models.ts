import mongoose, { Schema } from 'mongoose';

const companySchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    industry: { type: String, default: 'Technology' },
    plan: { type: String, enum: ['starter', 'enterprise'], default: 'enterprise' },
    enabledAgents: {
      type: [String],
      default: ['master_agent', 'it_agent', 'hr_agent', 'data_agent', 'verifier_agent'],
    },
    accuracyThreshold: { type: Number, default: 90, min: 70, max: 100 },
  },
  { timestamps: true, versionKey: false },
);

const userSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['super_admin', 'company_admin', 'manager', 'employee', 'demo_visitor'],
      default: 'employee',
    },
    department: { type: String, default: 'general' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);
userSchema.index({ companyId: 1, email: 1 }, { unique: true });

const refreshSessionSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    companyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

const citationSchema = new Schema(
  {
    sourceName: { type: String, required: true },
    chunkId: { type: String, required: true },
    department: { type: String, required: true },
    pageOrRow: { type: String },
    excerpt: { type: String, required: true },
    relevanceScore: { type: Number, required: true },
  },
  { _id: false },
);

const taskSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    department: { type: String, default: 'general' },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'pending_approval', 'approved', 'completed', 'rejected'],
      default: 'pending',
    },
    assignedAgent: { type: String },
    assigneeUserId: { type: String },
    createdByUserId: { type: String, required: true },
    requiresApproval: { type: Boolean, default: false },
    groundednessScore: { type: Number },
    citations: { type: [citationSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);
taskSchema.index({ companyId: 1, createdAt: -1 });
taskSchema.index({ companyId: 1, status: 1 });

const approvalSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    taskId: { type: String },
    actionType: {
      type: String,
      enum: ['assign_task', 'send_email', 'create_ticket', 'trigger_workflow', 'execute_script'],
      required: true,
    },
    title: { type: String, required: true },
    payloadPreview: { type: Schema.Types.Mixed, default: {} },
    requestedByAgent: { type: String, required: true },
    requestedByUserId: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedByUserId: { type: String },
    reviewNote: { type: String },
    groundednessScore: { type: Number, required: true },
    reviewedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);
approvalSchema.index({ companyId: 1, status: 1, createdAt: -1 });

const documentMetaSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    department: { type: String, default: 'general' },
    status: {
      type: String,
      enum: ['queued', 'indexing', 'indexed', 'failed'],
      default: 'queued',
    },
    chunkCount: { type: Number, default: 0 },
    uploadedByUserId: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);
documentMetaSchema.index({ companyId: 1, department: 1, createdAt: -1 });

const auditLogSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    actorUserId: { type: String },
    actorRole: { type: String },
    action: { type: String, required: true },
    resourceType: {
      type: String,
      enum: ['auth', 'company', 'user', 'task', 'approval', 'document', 'agent', 'workflow'],
      required: true,
    },
    resourceId: { type: String },
    status: { type: String, enum: ['success', 'denied', 'error'], default: 'success' },
    ipAddress: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
auditLogSchema.index({ companyId: 1, createdAt: -1 });

const workflowSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    triggerType: {
      type: String,
      enum: ['manual', 'schedule', 'anomaly_alert', 'ticket_created'],
      default: 'manual',
    },
    department: { type: String, default: 'general' },
    promptTemplate: { type: String, required: true },
    requiresApproval: { type: Boolean, default: true },
    webhookUrl: { type: String },
    isActive: { type: Boolean, default: true },
    runCount: { type: Number, default: 0 },
    lastRunAt: { type: Date },
    lastGroundednessScore: { type: Number },
    createdByUserId: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);
workflowSchema.index({ companyId: 1, createdAt: -1 });

const workspaceThreadSchema = new Schema(
  {
    _id: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    query: { type: String, required: true },
    department: { type: String, default: 'general' },
    result: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
workspaceThreadSchema.index({ companyId: 1, createdAt: -1 });

export const CompanyModel = mongoose.model('Company', companySchema);
export const UserModel = mongoose.model('User', userSchema);
export const RefreshSessionModel = mongoose.model('RefreshSession', refreshSessionSchema);
export const TaskModel = mongoose.model('Task', taskSchema);
export const ApprovalModel = mongoose.model('Approval', approvalSchema);
export const DocumentMetaModel = mongoose.model('DocumentMeta', documentMetaSchema);
export const AuditLogModel = mongoose.model('AuditLog', auditLogSchema);
export const WorkflowModel = mongoose.model('Workflow', workflowSchema);
export const WorkspaceThreadModel = mongoose.model('WorkspaceThread', workspaceThreadSchema);
