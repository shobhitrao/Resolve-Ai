import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Cpu,
  FileText,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  AgentTraceStep,
  Department,
  SolveQueryResponseDTO,
  TaskDTO,
  WorkspaceThreadEntryDTO,
} from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { ENTERPRISE_AGENTS } from '../../data/agentsCatalog';
import {
  GroundednessBadge,
  PriorityLabel,
  TaskStatusPill,
} from '../../components/StatusPrimitives';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassSurface } from '../../components/ui/GlassSurface';
import { ApiClientError, api } from '../../lib/api';
import { formatAgent, formatDepartment, formatRelativeTime } from '../../lib/formatters';
import type { NavRoute } from '../../components/AppShell';

const SUGGESTED_PROMPTS: Array<{ label: string; dept: Department; agentId: string; query: string }> = [
  {
    label: 'VPN MTU latency fix',
    dept: 'it',
    agentId: 'it_agent',
    query: 'How do we fix WireGuard TLS handshake timeouts and MTU latency spikes?',
  },
  {
    label: 'Leave carryover policy',
    dept: 'hr',
    agentId: 'hr_agent',
    query: 'How many unused annual paid leave days can employees carry over?',
  },
  {
    label: 'Q3 sales drop & CSV stats',
    dept: 'data',
    agentId: 'data_agent',
    query: 'Analyze Q3 sales revenue trends and explain the conversion drop in June.',
  },
  {
    label: 'Operations SLA review',
    dept: 'operations',
    agentId: 'operations_agent',
    query: 'Summarize incident escalation thresholds and proposed remediation actions.',
  },
];

const DEPT_OPTIONS: Array<{ value: Department; label: string }> = [
  { value: 'general', label: 'Auto-route (Master AI)' },
  { value: 'it', label: 'IT & Infrastructure' },
  { value: 'hr', label: 'Human Resources' },
  { value: 'data', label: 'Data & Analytics' },
  { value: 'finance', label: 'Finance' },
  { value: 'sales', label: 'Sales' },
  { value: 'support', label: 'Customer Support' },
  { value: 'engineering', label: 'Engineering' },
  { value: 'operations', label: 'Operations' },
];

export function WorkspacePage({
  initialAgentId,
  initialDepartment,
  onNavigate,
  onDataMutated,
}: {
  initialAgentId?: string;
  initialDepartment?: Department;
  onNavigate?: (route: NavRoute) => void;
  onDataMutated: () => void;
}) {
  const { user, socket } = useAuth();
  const { isGuest, requireAuth } = useRequireAuth();
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState<Department>(initialDepartment ?? 'general');
  const [selectedAgentId, setSelectedAgentId] = useState<string>(initialAgentId ?? 'master_agent');
  const [autoPropose, setAutoPropose] = useState(true);
  const [solving, setSolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePromptText, setActivePromptText] = useState<string>('');
  const [result, setResult] = useState<SolveQueryResponseDTO | null>(null);
  const [streamedAnswer, setStreamedAnswer] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);

  const [liveTrace, setLiveTrace] = useState<AgentTraceStep[]>([]);
  const [threads, setThreads] = useState<WorkspaceThreadEntryDTO[]>([]);
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [historyOpen, setHistoryOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalDecisionMessage, setApprovalDecisionMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const canUploadDocs =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';
  const canReviewApprovals = canUploadDocs;

  useEffect(() => {
    if (initialAgentId) setSelectedAgentId(initialAgentId);
    if (initialDepartment) setDepartment(initialDepartment);
  }, [initialAgentId, initialDepartment]);

  const loadWorkspaceData = async () => {
    const [taskList, threadList] = await Promise.all([
      api.listTasks(),
      api.listWorkspaceThreads(),
    ]);
    setTasks(taskList);
    setThreads(threadList);
    if (!result && threadList.length > 0 && threadList[0]) {
      setResult(threadList[0].result);
      setActivePromptText(threadList[0].query);
      setStreamedAnswer(threadList[0].result.answer);
    }
  };

  useEffect(() => {
    void loadWorkspaceData();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onTrace = (step: AgentTraceStep) => {
      setLiveTrace((prev) => [...prev, step]);
    };
    socket.on('agent:trace', onTrace);
    return () => {
      socket.off('agent:trace', onTrace);
    };
  }, [socket]);

  // Smooth progressive text reveal for newly computed verified answers
  useEffect(() => {
    if (!isStreaming || !result?.answer) return;
    const full = result.answer;
    let index = 0;
    const step = Math.max(4, Math.ceil(full.length / 45));
    const timer = window.setInterval(() => {
      index = Math.min(full.length, index + step);
      setStreamedAnswer(full.slice(0, index));
      if (index >= full.length) {
        window.clearInterval(timer);
        setIsStreaming(false);
      }
    }, 16);
    return () => window.clearInterval(timer);
  }, [isStreaming, result?.answer]);

  const agentOptions = useMemo(
    () =>
      ENTERPRISE_AGENTS.filter((a) => a.id !== 'verifier_agent').map((a) => ({
        value: a.id,
        label: a.name,
        description: a.roleTag,
      })),
    [],
  );

  const handleAgentChange = (agentId: string) => {
    setSelectedAgentId(agentId);
    const found = ENTERPRISE_AGENTS.find((a) => a.id === agentId);
    if (found) {
      setDepartment(found.department);
    }
  };

  const executeSolve = async () => {
    setError(null);
    setApprovalDecisionMessage(null);
    setSolving(true);
    setLiveTrace([]);
    setIsStreaming(false);
    setActivePromptText(query.trim());

    try {
      if (attachedFile && canUploadDocs) {
        setUploadingFile(true);
        await api.uploadKnowledgeDocument(
          attachedFile,
          department === 'general' ? 'it' : department,
        );
        setAttachedFile(null);
        setUploadingFile(false);
      }

      const agentObj = ENTERPRISE_AGENTS.find((a) => a.id === selectedAgentId);
      const effectiveQuery =
        agentObj && agentObj.id !== 'master_agent'
          ? `[Target Specialist: ${agentObj.name}] ${query.trim()}`
          : query.trim();

      const response = await api.solveWorkspaceQuery({
        query: effectiveQuery,
        department,
        createActionIfProposed: autoPropose,
      });
      setResult(response);
      setStreamedAnswer('');
      setIsStreaming(true);
      await loadWorkspaceData();
      onDataMutated();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reach AI Engine');
    } finally {
      setUploadingFile(false);
      setSolving(false);
    }
  };

  const handleSolve = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim() || query.trim().length < 3) {
      setError('Please enter at least 3 characters.');
      return;
    }

    requireAuth({
      actionLabel: 'Run Verified AI Analysis',
      message: 'Sign in to run an AI analysis.',
      confirmAfterAuth: true,
      pendingAction: executeSolve,
    });
  };

  const handleInlineApproval = async (decision: 'approved' | 'rejected') => {
    if (!result?.createdApproval) return;
    setApprovalBusy(true);
    try {
      const updated = await api.reviewApproval(result.createdApproval.id, {
        decision,
        reviewNote: `Reviewed inline from AI Workspace`,
      });
      setResult({ ...result, createdApproval: updated });
      setApprovalDecisionMessage(`Action ${decision} and recorded in audit trail.`);
      await loadWorkspaceData();
      onDataMutated();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to finalize approval');
    } finally {
      setApprovalBusy(false);
    }
  };

  const filteredThreads = threads.filter((t) =>
    t.query.toLowerCase().includes(historySearch.trim().toLowerCase()),
  );

  const activeTrace = result?.trace ?? liveTrace;

  return (
    <div className="relative flex flex-col gap-4 xl:flex-row">
      {/* Floating Collapsible Glass Conversation History Sidebar */}
      <AnimatePresence initial={false}>
        {historyOpen && (
          <motion.aside
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 272 }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="hidden shrink-0 overflow-hidden xl:block"
          >
            <GlassSurface variant="glass" className="flex h-[calc(100vh-124px)] flex-col rounded-2xl p-3.5">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <History className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>Conversations</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="New query"
                    onClick={() => {
                      setQuery('');
                      setResult(null);
                      setStreamedAnswer('');
                      setActivePromptText('');
                      setLiveTrace([]);
                      setError(null);
                    }}
                    className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Collapse history"
                    onClick={() => setHistoryOpen(false)}
                    className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)]"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter threads..."
                className="mt-3 h-8 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />

              <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {filteredThreads.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                    No conversation history yet
                  </div>
                ) : (
                  filteredThreads.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setQuery(entry.query);
                        setActivePromptText(entry.query);
                        setDepartment(entry.department);
                        setResult(entry.result);
                        setStreamedAnswer(entry.result.answer);
                        setIsStreaming(false);
                        setApprovalDecisionMessage(null);
                      }}
                      className={`w-full cursor-pointer rounded-xl border p-2.5 text-left transition-colors ${
                        activePromptText === entry.query
                          ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="line-clamp-2 text-xs font-medium text-[var(--text-primary)]">
                        {entry.query}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>{formatDepartment(entry.department)}</span>
                        <span className="font-mono-tabular">
                          {entry.result.groundednessScore.toFixed(0)}% ·{' '}
                          {formatRelativeTime(entry.createdAt)}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </GlassSurface>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Clean Central AI Workspace */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Top Workspace Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!historyOpen && (
              <GlassButton
                variant="glass"
                size="sm"
                onClick={() => setHistoryOpen(true)}
                className="hidden xl:inline-flex"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
                History
              </GlassButton>
            )}
            <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-success)]" />
              <span>Citation-Gated Verification Active</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInspectorOpen((o) => !o)}
            className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] lg:inline-flex"
          >
            {inspectorOpen ? (
              <>
                <PanelRightClose className="h-3.5 w-3.5" />
                Hide Inspector
              </>
            ) : (
              <>
                <PanelRightOpen className="h-3.5 w-3.5" />
                Expand Results Panel
              </>
            )}
          </button>
        </div>

        {/* Large Intelligent Liquid Glass AI Input Box */}
        <GlassSurface
          variant="elevated"
          interactive
          refractionEdge
          className="rounded-3xl p-4 sm:p-5"
        >
          <form onSubmit={handleSolve} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <GlassDropdown
                label="Department Scope"
                value={department}
                onChange={(val) => setDepartment(val)}
                options={DEPT_OPTIONS}
              />
              <GlassDropdown
                label="Specialist Agent"
                value={selectedAgentId}
                onChange={handleAgentChange}
                options={agentOptions}
              />
              <div className="flex items-end">
                <label className="flex h-9 w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Gate proposed actions
                  </span>
                  <input
                    type="checkbox"
                    checked={autoPropose}
                    onChange={(e) => setAutoPropose(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-[var(--accent-primary)]"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/85 p-3 focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]/20">
              <textarea
                rows={3}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleSolve();
                  }
                }}
                placeholder="Ask ResolveAI anything across IT, HR, Finance, Sales, Operations, or uploaded datasets..."
                className="w-full resize-none bg-transparent text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />

              {attachedFile && (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-3 py-1.5 text-xs">
                  <span className="flex items-center gap-2 truncate font-medium text-[var(--text-primary)]">
                    <Upload className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {attachedFile.name} ({Math.max(1, Math.round(attachedFile.size / 1024))} KB)
                    {!canUploadDocs && ' — upload requires Manager/Admin role'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    aria-label="Remove attached file"
                    className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => setAttachedFile(e.target.files?.[0] ?? null)}
                  />
                  <GlassButton
                    variant="ghost"
                    size="sm"
                    disabled={!canUploadDocs && !isGuest}
                    title={
                      canUploadDocs || isGuest
                        ? 'Attach & index file to workspace knowledge base'
                        : 'Manager or Admin role required to index documents'
                    }
                    onClick={() => {
                      requireAuth({
                        actionLabel: 'Attach Document',
                        message: 'Sign in to upload your documents.',
                        pendingAction: () => fileInputRef.current?.click(),
                      });
                    }}
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    Attach File
                  </GlassButton>
                  <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                    ⌘/Ctrl + Enter to run
                  </span>
                </div>

                <GlassButton type="submit" variant="primary" size="md" loading={solving}>
                  <Send className="h-3.5 w-3.5" />
                  {uploadingFile
                    ? 'Indexing attachment...'
                    : solving
                      ? 'Orchestrating agents...'
                      : 'Run Verified Analysis'}
                </GlassButton>
              </div>
            </div>

            {/* Suggested Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                <Sparkles className="h-3 w-3 text-[var(--accent-primary)]" />
                Suggested:
              </span>
              {SUGGESTED_PROMPTS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDepartment(preset.dept);
                    setSelectedAgentId(preset.agentId);
                    setQuery(preset.query);
                  }}
                  className="cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]"
              >
                {error}
              </div>
            )}
          </form>
        </GlassSurface>

        {/* Clean 70% Enterprise Response & Citations Reader */}
        <div className="enterprise-surface rounded-2xl p-5 sm:p-6">
          {solving ? (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-3 text-xs font-medium text-[var(--accent-primary)]">
                <Cpu className="h-4 w-4 animate-spin" />
                <span>Master AI Agent routing across specialist graph & verifying citations...</span>
              </div>
              <div className="space-y-2">
                <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                <div className="skeleton-shimmer h-4 w-full rounded" />
                <div className="skeleton-shimmer h-4 w-2/3 rounded" />
              </div>
            </div>
          ) : !result ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ShieldCheck className="h-7 w-7 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <div className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                Zero-Hallucination Workspace Ready
              </div>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
                Upload PDFs, CSVs, or load the sample enterprise pack in Knowledge Base, then submit
                a prompt above to inspect verified answers, source citations, and agent traces.
              </p>
              {onNavigate && (
                <div className="mt-4">
                  <GlassButton variant="secondary" size="sm" onClick={() => onNavigate('knowledge')}>
                    Open Knowledge Base
                    <ChevronRight className="h-3.5 w-3.5" />
                  </GlassButton>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Result Meta Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <GroundednessBadge score={result.groundednessScore} />
                  <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {result.provider} / {result.model}
                  </span>
                  {result.cached && (
                    <span className="rounded-lg border border-[var(--accent-primary)]/25 bg-[var(--accent-primary)]/10 px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--accent-primary)]">
                      Cache hit
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {result.selectedAgents.map((agent) => (
                    <span
                      key={agent}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      {formatAgent(agent)}
                    </span>
                  ))}
                </div>
              </div>

              {activePromptText && (
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  Query: <span className="text-[var(--text-primary)]">{activePromptText}</span>
                </div>
              )}

              {result.status === 'insufficient_evidence' && (
                <div className="flex items-start gap-3 rounded-xl border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/10 p-3.5 text-xs text-[var(--status-warning)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    Insufficient verified evidence in your workspace documents or datasets. Upload
                    relevant files or load the sample pack in Knowledge Base first.
                  </div>
                </div>
              )}

              {/* Crisp, Distraction-Free AI Output */}
              <div className="whitespace-pre-wrap text-sm leading-7 text-[var(--text-primary)]">
                {streamedAnswer || result.answer}
                {isStreaming && (
                  <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-[var(--accent-primary)] align-middle" />
                )}
              </div>

              {/* Human Approval Controls */}
              {result.createdApproval && (
                <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                        <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />
                        <span>Proposed Action: {result.createdApproval.title}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Status: <span className="font-mono-tabular">{result.createdApproval.status}</span> ·{' '}
                        {result.createdApproval.actionType.replace(/_/g, ' ')}
                      </div>
                    </div>

                    {result.createdApproval.status === 'pending' && canReviewApprovals && (
                      <div className="flex items-center gap-2">
                        <GlassButton
                          variant="danger"
                          size="sm"
                          disabled={approvalBusy}
                          onClick={() => void handleInlineApproval('rejected')}
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </GlassButton>
                        <GlassButton
                          variant="primary"
                          size="sm"
                          disabled={approvalBusy}
                          onClick={() => void handleInlineApproval('approved')}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve Action
                        </GlassButton>
                      </div>
                    )}
                  </div>
                  {approvalDecisionMessage && (
                    <div className="mt-2 text-xs text-[var(--status-success)]">
                      {approvalDecisionMessage}
                    </div>
                  )}
                </div>
              )}

              {/* Source Citations */}
              {result.citations.length > 0 && (
                <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Verified source citations ({result.citations.length})
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {result.citations.map((c) => (
                      <div
                        key={c.chunkId}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono-tabular text-[var(--text-primary)]">
                          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                            <span className="truncate">{c.sourceName}</span>
                          </span>
                          <span className="shrink-0 text-[11px] text-[var(--status-success)]">
                            {(c.relevanceScore * 100).toFixed(0)}%
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          {c.excerpt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Expandable Results & Execution Inspector Panel */}
      <AnimatePresence initial={false}>
        {inspectorOpen && (
          <motion.aside
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 320 }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="w-full shrink-0 space-y-4 overflow-hidden xl:w-80"
          >
            {/* Agent Execution Status */}
            <div className="enterprise-surface rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Agent Execution Trace
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {activeTrace.length} steps
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {activeTrace.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    Run a query to inspect LangGraph execution telemetry.
                  </div>
                ) : (
                  activeTrace.map((step, i) => (
                    <div
                      key={`${step.agentId}-${i}`}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          {formatAgent(step.agentId)}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--status-success)]">
                          {step.durationMs}ms
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--text-muted)]">{step.summary}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Memory Hits */}
            {result && result.memoryHits.length > 0 && (
              <div className="enterprise-surface rounded-2xl p-4">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Verified Memory Recall
                </div>
                <div className="mt-2.5 space-y-2">
                  {result.memoryHits.slice(0, 3).map((mem, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-2.5 text-xs"
                    >
                      <div className="line-clamp-1 font-medium text-[var(--text-primary)]">
                        {mem.previousQuery}
                      </div>
                      <div className="mt-1 font-mono-tabular text-[11px] text-[var(--accent-primary)]">
                        {(mem.similarity * 100).toFixed(0)}% similarity · {mem.groundednessScore}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tracked Workspace Tasks */}
            <div className="enterprise-surface rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Recent Tasks
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {tasks.length}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {tasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-2.5"
                  >
                    <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {task.title}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <PriorityLabel priority={task.priority} />
                      <TaskStatusPill status={task.status} />
                    </div>
                  </div>
                ))}
                {tasks.length === 0 && (
                  <div className="py-4 text-center text-xs text-[var(--text-muted)]">
                    No tasks queued yet
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
