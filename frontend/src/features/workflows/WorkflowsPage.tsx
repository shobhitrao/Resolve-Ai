import React, { useCallback, useEffect, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  ControlButton,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import {
  Bot,
  CheckCircle2,
  GitBranch,
  Lock,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  Webhook,
  Zap,
} from 'lucide-react';
import type { Department, WorkflowDTO } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { useTheme } from '../../app/ThemeContext';
import { GroundednessBadge } from '../../components/StatusPrimitives';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassModal } from '../../components/ui/GlassModal';
import { GlassSurface } from '../../components/ui/GlassSurface';
import { ApiClientError, api } from '../../lib/api';
import { formatDepartment } from '../../lib/formatters';

type WorkflowNodeKind = 'trigger' | 'agent' | 'condition' | 'action' | 'approval';

interface WorkflowNodeData extends Record<string, unknown> {
  kind: WorkflowNodeKind;
  title: string;
  subtitle: string;
  status: 'idle' | 'running' | 'completed';
  configDetail?: string;
}

const NODE_STYLES: Record<
  WorkflowNodeKind,
  {
    label: string;
    color: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  trigger: { label: 'TRIGGER', color: '#FBBF24', icon: Zap },
  agent: { label: 'AI AGENT', color: '#588BFF', icon: Bot },
  condition: { label: 'BRANCH', color: '#9270FF', icon: GitBranch },
  action: { label: 'ACTION', color: '#34D399', icon: Webhook },
  approval: { label: 'APPROVAL', color: '#F87171', icon: ShieldAlert },
};

function GlassWorkflowNode({ data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const meta = NODE_STYLES[data.kind] ?? NODE_STYLES.agent;
  const Icon = meta.icon;

  return (
    <div
      className={`glass-surface-elevated min-w-[210px] rounded-2xl p-3.5 transition-colors ${
        selected ? 'ring-2 ring-[var(--accent-primary)]' : ''
      }`}
      style={{
        borderColor:
          data.status === 'running'
            ? '#588BFF'
            : data.status === 'completed'
              ? '#34D399'
              : undefined,
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--bg-surface)] !bg-[var(--accent-primary)]"
      />

      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 text-[10px] font-mono-tabular font-semibold tracking-wider"
          style={{ color: meta.color }}
        >
          <Icon className="h-3.5 w-3.5" />
          {meta.label}
        </span>

        {data.status === 'running' && (
          <span className="h-2 w-2 animate-ping rounded-full bg-[var(--accent-primary)]" />
        )}
        {data.status === 'completed' && (
          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)]" />
        )}
      </div>

      <div className="mt-2 text-xs font-semibold text-[var(--text-primary)]">{data.title}</div>
      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{data.subtitle}</div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--bg-surface)] !bg-[var(--accent-primary)]"
      />
    </div>
  );
}

const nodeTypes = { glassNode: GlassWorkflowNode };

function buildGraphFromWorkflow(wf?: WorkflowDTO): {
  nodes: Node<WorkflowNodeData>[];
  edges: Edge[];
} {
  const triggerTitle = wf
    ? `Trigger: ${wf.triggerType.replace(/_/g, ' ')}`
    : 'Anomaly / Ticket Trigger';
  const deptLabel = wf ? formatDepartment(wf.department) : 'IT & Infra';
  const requiresApproval = wf ? wf.requiresApproval : true;

  const nodes: Node<WorkflowNodeData>[] = [
    {
      id: 'n1',
      type: 'glassNode',
      position: { x: 40, y: 110 },
      data: {
        kind: 'trigger',
        title: triggerTitle,
        subtitle: wf ? wf.name : 'Event stream listener',
        status: 'idle',
      },
    },
    {
      id: 'n2',
      type: 'glassNode',
      position: { x: 310, y: 110 },
      data: {
        kind: 'agent',
        title: `${deptLabel} Specialist Agent`,
        subtitle: wf
          ? wf.promptTemplate.length > 48
            ? `${wf.promptTemplate.slice(0, 45)}...`
            : wf.promptTemplate
          : 'Hybrid RAG + tool diagnostics',
        status: 'idle',
      },
    },
    {
      id: 'n3',
      type: 'glassNode',
      position: { x: 580, y: 50 },
      data: {
        kind: 'condition',
        title: 'Groundedness Gate',
        subtitle: 'Score >= threshold check',
        status: 'idle',
      },
    },
    {
      id: 'n4',
      type: 'glassNode',
      position: { x: 580, y: 200 },
      data: {
        kind: 'action',
        title: wf?.webhookUrl ? 'Dispatch Webhook' : 'Create Remediation Task',
        subtitle: wf?.webhookUrl ?? 'Workspace action payload',
        status: 'idle',
      },
    },
  ];

  const edges: Edge[] = [
    { id: 'e1-2', source: 'n1', target: 'n2', animated: true, style: { stroke: '#588BFF' } },
    { id: 'e2-3', source: 'n2', target: 'n3', animated: true, style: { stroke: '#9270FF' } },
    { id: 'e3-4', source: 'n3', target: 'n4', animated: true, style: { stroke: '#34D399' } },
  ];

  if (requiresApproval) {
    nodes.push({
      id: 'n5',
      type: 'glassNode',
      position: { x: 850, y: 110 },
      data: {
        kind: 'approval',
        title: 'Human Approval Gate',
        subtitle: 'Manager / Admin RBAC review',
        status: 'idle',
      },
    });
    edges.push({
      id: 'e4-5',
      source: 'n4',
      target: 'n5',
      animated: true,
      style: { stroke: '#FBBF24' },
    });
  }

  return { nodes, edges };
}

export function WorkflowsPage({ onDataMutated }: { onDataMutated: () => void }) {
  const { user } = useAuth();
  const { isGuest, requireAuth } = useRequireAuth();
  const { theme } = useTheme();
  const [workflows, setWorkflows] = useState<WorkflowDTO[]>([]);
  const [selectedWfId, setSelectedWfId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<WorkflowDTO['triggerType']>('manual');
  const [department, setDepartment] = useState<Department>('it');
  const [promptTemplate, setPromptTemplate] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(true);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastOutput, setLastOutput] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<Node<WorkflowNodeData> | null>(null);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance<
    Node<WorkflowNodeData>,
    Edge
  > | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const initialGraph = buildGraphFromWorkflow();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<WorkflowNodeData>>(initialGraph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialGraph.edges);

  const canManage =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';

  const loadWorkflows = async () => {
    const data = await api.listWorkflows();
    setWorkflows(data);
    if (data.length > 0 && !selectedWfId) {
      setSelectedWfId(data[0]!.id);
      const graph = buildGraphFromWorkflow(data[0]);
      setNodes(graph.nodes);
      setEdges(graph.edges);
    }
  };

  useEffect(() => {
    void loadWorkflows();
  }, []);

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((eds) => addEdge({ ...connection, animated: true, style: { stroke: '#588BFF' } }, eds)),
    [setEdges],
  );

  const selectWorkflow = (wf: WorkflowDTO) => {
    setSelectedWfId(wf.id);
    setSelectedNode(null);
    const graph = buildGraphFromWorkflow(wf);
    setNodes(graph.nodes);
    setEdges(graph.edges);
  };

  const addCanvasNode = (kind: WorkflowNodeKind) => {
    const id = `n-${Date.now()}`;
    const meta = NODE_STYLES[kind];
    const newNode: Node<WorkflowNodeData> = {
      id,
      type: 'glassNode',
      position: { x: 200 + Math.round(Math.random() * 240), y: 80 + Math.round(Math.random() * 140) },
      data: {
        kind,
        title: `New ${meta.label.toLowerCase()} node`,
        subtitle: 'Drag to connect pipeline',
        status: 'idle',
      },
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNode(newNode);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.createWorkflow({
        name,
        triggerType,
        department,
        promptTemplate,
        requiresApproval,
        webhookUrl: webhookUrl.trim() || undefined,
      });
      setName('');
      setPromptTemplate('');
      setWebhookUrl('');
      setCreateModalOpen(false);
      await loadWorkflows();
      selectWorkflow(created);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create workflow');
    }
  };

  const handleRun = async (id: string) => {
    requireAuth({
      actionLabel: 'Execute Automated Workflow',
      message: 'Sign in to execute automated workflows.',
      confirmAfterAuth: true,
      pendingAction: async () => {
        setError(null);
        setBusyId(id);
        setNodes((prev) => prev.map((n) => ({ ...n, data: { ...n.data, status: 'running' } })));
        try {
          const res = await api.runWorkflow(id);
          setLastOutput(res.solveResult.answer);
          setNodes((prev) => prev.map((n) => ({ ...n, data: { ...n.data, status: 'completed' } })));
          await loadWorkflows();
          onDataMutated();
        } catch (err) {
          setNodes((prev) => prev.map((n) => ({ ...n, data: { ...n.data, status: 'idle' } })));
          setError(err instanceof ApiClientError ? err.message : 'Workflow execution failed');
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const handleToggle = async (wf: WorkflowDTO) => {
    requireAuth({
      actionLabel: 'Toggle Workflow',
      message: 'Sign in to manage automated workflows.',
      pendingAction: async () => {
        await api.toggleWorkflow(wf.id, !wf.isActive);
        await loadWorkflows();
      },
    });
  };

  const handleDelete = async (id: string) => {
    requireAuth({
      actionLabel: 'Delete Workflow',
      message: 'Sign in to manage automated workflows.',
      confirmAfterAuth: true,
      pendingAction: async () => {
        await api.deleteWorkflow(id);
        if (selectedWfId === id) setSelectedWfId(null);
        await loadWorkflows();
      },
    });
  };

  const activeWorkflow = workflows.find((w) => w.id === selectedWfId);

  return (
    <div className="space-y-4">
      {/* Top Studio Header Bar */}
      <GlassSurface variant="glass" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--text-primary)]">Node Palette:</span>
          {(['trigger', 'agent', 'condition', 'action', 'approval'] as WorkflowNodeKind[]).map(
            (kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => addCanvasNode(kind)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Plus className="h-3 w-3 text-[var(--accent-primary)]" />
                {NODE_STYLES[kind].label}
              </button>
            ),
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeWorkflow && (canManage || isGuest) && (
            <GlassButton
              variant="secondary"
              size="sm"
              loading={busyId === activeWorkflow.id}
              disabled={!activeWorkflow.isActive}
              onClick={() => void handleRun(activeWorkflow.id)}
            >
              <Play className="h-3.5 w-3.5 text-[var(--status-success)]" />
              {busyId === activeWorkflow.id ? 'Executing...' : 'Run Selected'}
            </GlassButton>
          )}
          {(canManage || isGuest) && (
            <GlassButton
              variant="primary"
              size="sm"
              onClick={() =>
                requireAuth({
                  actionLabel: 'Create Automated Workflow',
                  message: 'Sign in to create and execute automated workflows.',
                  pendingAction: () => setCreateModalOpen(true),
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              New Workflow
            </GlassButton>
          )}
        </div>
      </GlassSurface>

      {error && (
        <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
          {error}
        </div>
      )}

      {/* Visual Canvas + Config Sidebar */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Interactive React Flow Canvas */}
        <div className="enterprise-surface relative h-[460px] overflow-hidden rounded-2xl xl:col-span-8">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onInit={setRfInstance}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_e, node) => setSelectedNode(node)}
            nodeTypes={nodeTypes}
            nodesDraggable={!isLocked}
            nodesConnectable={!isLocked}
            elementsSelectable={!isLocked}
            minZoom={0.25}
            maxZoom={2.5}
            zoomOnScroll
            zoomOnPinch
            panOnDrag
            fitView
            fitViewOptions={{ padding: 0.24, duration: 280 }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1}
              color={theme === 'dark' ? 'rgba(245,247,250,0.12)' : 'rgba(15,23,42,0.14)'}
            />
            <Controls showZoom={false} showFitView={false} showInteractive={false}>
              <ControlButton
                title="Zoom in"
                aria-label="Zoom in"
                onClick={() => void rfInstance?.zoomIn({ duration: 220 })}
              >
                <Plus className="h-3.5 w-3.5" />
              </ControlButton>
              <ControlButton
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => void rfInstance?.zoomOut({ duration: 220 })}
              >
                <Minus className="h-3.5 w-3.5" />
              </ControlButton>
              <ControlButton
                title="Fit view"
                aria-label="Fit view"
                onClick={() => void rfInstance?.fitView({ padding: 0.24, duration: 300 })}
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </ControlButton>
              <ControlButton
                title={isLocked ? 'Unlock graph' : 'Lock graph'}
                aria-label={isLocked ? 'Unlock graph' : 'Lock graph'}
                onClick={() => setIsLocked((v) => !v)}
              >
                {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              </ControlButton>
            </Controls>
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) => NODE_STYLES[(n.data as WorkflowNodeData)?.kind ?? 'agent'].color}
              maskColor={theme === 'dark' ? 'rgba(7,9,15,0.65)' : 'rgba(245,247,250,0.65)'}
            />
          </ReactFlow>
        </div>

        {/* Workflow Configuration & Node Inspector Panel */}
        <div className="space-y-4 xl:col-span-4">
          <div className="enterprise-surface rounded-2xl p-4">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Node Inspector
              </span>
              <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                {nodes.length} nodes · {edges.length} links
              </span>
            </div>

            {selectedNode ? (
              <div className="mt-3 space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)]">Node Title</label>
                  <input
                    type="text"
                    value={selectedNode.data.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNodes((prev) =>
                        prev.map((n) =>
                          n.id === selectedNode.id ? { ...n, data: { ...n.data, title: val } } : n,
                        ),
                      );
                      setSelectedNode((prev) =>
                        prev ? { ...prev, data: { ...prev.data, title: val } } : null,
                      );
                    }}
                    className="mt-1 h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)]">Subtitle / Rule</label>
                  <input
                    type="text"
                    value={selectedNode.data.subtitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNodes((prev) =>
                        prev.map((n) =>
                          n.id === selectedNode.id
                            ? { ...n, data: { ...n.data, subtitle: val } }
                            : n,
                        ),
                      );
                      setSelectedNode((prev) =>
                        prev ? { ...prev, data: { ...prev.data, subtitle: val } } : null,
                      );
                    }}
                    className="mt-1 h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                Click any glass node on the canvas to edit its properties or drag handles to wire
                branches.
              </div>
            )}
          </div>

          {lastOutput && (
            <div className="enterprise-surface rounded-2xl p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
                <Sparkles className="h-3.5 w-3.5" />
                Latest Execution Output
              </div>
              <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-secondary)]">
                {lastOutput}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Saved Workflows Directory */}
      <div className="enterprise-surface rounded-2xl p-5">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Saved Automation Workflows
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Click any workflow to load its execution graph on the visual canvas
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {workflows.length} total
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {workflows.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No workflows configured yet. Click &ldquo;New Workflow&rdquo; to create one.
            </div>
          ) : (
            workflows.map((wf) => (
              <div
                key={wf.id}
                onClick={() => selectWorkflow(wf)}
                className={`flex cursor-pointer flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
                  selectedWfId === wf.id
                    ? 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/8'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {wf.name}
                    </span>
                    <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                      {wf.triggerType.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        wf.isActive ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {wf.isActive ? 'active' : 'paused'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">{wf.promptTemplate}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    <span>{formatDepartment(wf.department)}</span>
                    <span>Runs: {wf.runCount}</span>
                    {typeof wf.lastGroundednessScore === 'number' && (
                      <GroundednessBadge score={wf.lastGroundednessScore} />
                    )}
                  </div>
                </div>

                {canManage && (
                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      disabled={busyId === wf.id || !wf.isActive}
                      onClick={() => void handleRun(wf.id)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {busyId === wf.id ? 'Running...' : 'Run'}
                    </GlassButton>
                    <GlassButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleToggle(wf)}
                      title={wf.isActive ? 'Pause workflow' : 'Resume workflow'}
                    >
                      <Pause className="h-3.5 w-3.5" />
                    </GlassButton>
                    <GlassButton
                      variant="danger"
                      size="sm"
                      onClick={() => void handleDelete(wf.id)}
                      title="Delete workflow"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </GlassButton>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create Workflow Glass Modal */}
      <GlassModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Automation Workflow"
        subtitle="Configure trigger, specialist department prompt, and human approval gate"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="wfName" className="block text-xs font-medium text-[var(--text-secondary)]">
              Workflow name
            </label>
            <input
              id="wfName"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Weekly VPN anomaly audit"
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <GlassDropdown
              label="Trigger"
              value={triggerType}
              onChange={(val) => setTriggerType(val as WorkflowDTO['triggerType'])}
              options={[
                { value: 'manual', label: 'Manual' },
                { value: 'schedule', label: 'Scheduled' },
                { value: 'anomaly_alert', label: 'Anomaly Alert' },
                { value: 'ticket_created', label: 'Ticket Created' },
              ]}
            />
            <GlassDropdown
              label="Department"
              value={department}
              onChange={(val) => setDepartment(val as Department)}
              options={[
                { value: 'it', label: 'IT' },
                { value: 'hr', label: 'HR' },
                { value: 'data', label: 'Data' },
                { value: 'finance', label: 'Finance' },
                { value: 'sales', label: 'Sales' },
                { value: 'operations', label: 'Operations' },
              ]}
            />
          </div>

          <div>
            <label htmlFor="wfPrompt" className="block text-xs font-medium text-[var(--text-secondary)]">
              Agent instruction template
            </label>
            <textarea
              id="wfPrompt"
              required
              rows={3}
              value={promptTemplate}
              onChange={(e) => setPromptTemplate(e.target.value)}
              placeholder="Check WireGuard TLS timeouts against network runbooks and propose ticket"
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="wfWebhook" className="block text-xs font-medium text-[var(--text-secondary)]">
              Webhook URL (optional)
            </label>
            <input
              id="wfWebhook"
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hooks.example.com/resolveai"
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 py-3 text-xs">
            <span className="font-medium text-[var(--text-primary)]">
              Require Human Approval before execution
            </span>
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
              className="h-4 w-4 cursor-pointer accent-[var(--accent-primary)]"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" size="md" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton type="submit" variant="primary" size="md">
              Save Workflow
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
