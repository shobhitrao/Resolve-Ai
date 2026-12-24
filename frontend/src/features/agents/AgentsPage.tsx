import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Power,
  SlidersHorizontal,
} from 'lucide-react';
import type { AgentId, Department, TaskDTO } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { ENTERPRISE_AGENTS, type AgentProfile } from '../../data/agentsCatalog';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassModal } from '../../components/ui/GlassModal';
import { GlassSurface } from '../../components/ui/GlassSurface';
import { LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatDepartment } from '../../lib/formatters';

export function AgentsPage({
  onLaunchInWorkspace,
}: {
  onLaunchInWorkspace: (agentId: string, department: Department) => void;
}) {
  const { user, company, refreshMe } = useAuth();
  const { requireAuth } = useRequireAuth();
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [engineReachable, setEngineReachable] = useState<boolean>(false);
  const [enabledAgents, setEnabledAgents] = useState<AgentId[]>(company?.enabledAgents ?? []);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [configAgent, setConfigAgent] = useState<AgentProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'company_admin';

  const loadData = async () => {
    try {
      const [statusRes, taskList] = await Promise.all([api.getAgentStatus(), api.listTasks()]);
      setEngineReachable(statusRes.aiEngine.reachable);
      setEnabledAgents((statusRes.enabledAgents as AgentId[]) ?? []);
      setTasks(taskList);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to fetch agent status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const toggleAgentEnabled = async (agent: AgentProfile) => {
    if (
      !requireAuth({
        actionLabel: 'Configure AI Agent',
        message: 'Sign in to configure AI agents.',
      })
    ) {
      return;
    }
    if (!isAdmin) return;
    setSavingId(agent.id);
    setError(null);
    try {
      const exists = enabledAgents.includes(agent.backendAgentId);
      const next = exists
        ? enabledAgents.filter((id) => id !== agent.backendAgentId)
        : [...enabledAgents, agent.backendAgentId];
      await api.updateCompany({ enabledAgents: next });
      setEnabledAgents(next);
      await refreshMe();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update agent state');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-5">
      {/* Top Status Strip */}
      <GlassSurface variant="glass" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Multi-Agent Workforce Directory
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {enabledAgents.length} backend agents enabled · Groundedness threshold{' '}
              <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                {company?.accuracyThreshold ?? 90}%
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono-tabular text-xs ${
              engineReachable
                ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                : 'border-[var(--status-warning)]/25 bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                engineReachable ? 'bg-[var(--status-success)]' : 'bg-[var(--status-warning)]'
              }`}
            />
            AI Engine: {engineReachable ? 'Online' : 'Standby'}
          </span>
        </div>
      </GlassSurface>

      {error && (
        <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
          {error}
        </div>
      )}

      {/* Interactive Glass Agent Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ENTERPRISE_AGENTS.map((agent) => {
          const Icon = agent.icon;
          const isEnabled = enabledAgents.includes(agent.backendAgentId);
          const assignedTasks = tasks.filter(
            (t) =>
              t.assignedAgent === agent.backendAgentId ||
              (agent.department !== 'general' && t.department === agent.department),
          );
          const openCount = assignedTasks.filter(
            (t) => !['completed', 'rejected'].includes(t.status),
          ).length;

          return (
            <GlassSurface
              key={agent.id}
              variant="glass"
              interactive
              refractionEdge
              className="flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      style={{ color: agent.accentColor }}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {agent.name}
                      </h2>
                      <div className="text-[11px] text-[var(--text-muted)]">{agent.roleTag}</div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono-tabular text-[11px] ${
                      isEnabled
                        ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isEnabled ? 'bg-[var(--status-success)]' : 'bg-[var(--text-muted)]'
                      }`}
                    />
                    {isEnabled ? 'Active' : 'Paused'}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                  {agent.description}
                </p>

                {/* Assigned Tasks Summary */}
                <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[var(--text-secondary)]">Assigned tasks</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {openCount} open / {assignedTasks.length} total
                    </span>
                  </div>
                  {assignedTasks[0] ? (
                    <div className="mt-1.5 truncate text-[11px] text-[var(--text-muted)]">
                      Latest: {assignedTasks[0].title}
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                      Ready for department dispatch
                    </div>
                  )}
                </div>
              </div>

              {/* Actions & Controls */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3.5">
                <div className="flex items-center gap-1.5">
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfigAgent(agent)}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Configure
                  </GlassButton>
                  {isAdmin && !agent.isCoreOrchestrator && (
                    <GlassButton
                      variant="ghost"
                      size="sm"
                      disabled={savingId === agent.id}
                      onClick={() => void toggleAgentEnabled(agent)}
                      title={isEnabled ? 'Pause agent' : 'Activate agent'}
                    >
                      <Power
                        className={`h-3.5 w-3.5 ${
                          isEnabled ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                    </GlassButton>
                  )}
                </div>

                <GlassButton
                  variant="primary"
                  size="sm"
                  onClick={() => onLaunchInWorkspace(agent.id, agent.department)}
                >
                  Ask Agent
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </GlassButton>
              </div>
            </GlassSurface>
          );
        })}
      </div>

      {/* Agent Configuration Modal */}
      <GlassModal
        open={Boolean(configAgent)}
        onClose={() => setConfigAgent(null)}
        title={configAgent ? `${configAgent.name} Configuration` : 'Agent Configuration'}
        subtitle={configAgent?.roleTag}
      >
        {configAgent && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="font-semibold text-[var(--text-primary)]">Core Capabilities</div>
              <ul className="mt-2 space-y-1.5 text-[var(--text-secondary)]">
                {configAgent.capabilities.map((cap) => (
                  <li key={cap} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)]" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Department Scope</div>
                <div className="mt-1 font-medium text-[var(--text-primary)]">
                  {formatDepartment(configAgent.department)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Verifier Gate</div>
                <div className="mt-1 font-mono-tabular font-medium text-[var(--text-primary)]">
                  ≥ {company?.accuracyThreshold ?? 90}% Groundedness
                </div>
              </div>
            </div>

            {configAgent.isExtendedClientRole && (
              <div className="rounded-xl border border-[var(--accent-primary)]/25 bg-[var(--accent-primary)]/10 p-3 text-[11px] text-[var(--text-secondary)]">
                Routed through backend specialist pipeline `{configAgent.backendAgentId}` with
                department-scoped prompt framing.
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
              {isAdmin && !configAgent.isCoreOrchestrator ? (
                <GlassButton
                  variant="secondary"
                  size="sm"
                  disabled={savingId === configAgent.id}
                  onClick={() => void toggleAgentEnabled(configAgent)}
                >
                  <Power className="h-3.5 w-3.5" />
                  {enabledAgents.includes(configAgent.backendAgentId)
                    ? 'Disable Agent'
                    : 'Enable Agent'}
                </GlassButton>
              ) : (
                <span className="text-[11px] text-[var(--text-muted)]">
                  {configAgent.isCoreOrchestrator
                    ? 'Core orchestration agent is always active'
                    : 'Admin privileges required to toggle agent status'}
                </span>
              )}
              <GlassButton
                variant="primary"
                size="sm"
                onClick={() => {
                  const target = configAgent;
                  setConfigAgent(null);
                  onLaunchInWorkspace(target.id, target.department);
                }}
              >
                Open in Workspace
              </GlassButton>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
}
