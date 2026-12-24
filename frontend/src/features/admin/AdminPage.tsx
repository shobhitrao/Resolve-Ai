import { useEffect, useState } from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatAgent } from '../../lib/formatters';

export function AdminPage() {
  const { user, company, refreshMe } = useAuth();
  const { requireAuth } = useRequireAuth();
  const [agentStatus, setAgentStatus] = useState<{
    aiEngine: { reachable: boolean; details: Record<string, unknown> | null };
    enabledAgents: string[];
    registry: Record<string, unknown> | null;
  } | null>(null);
  const [threshold, setThreshold] = useState(company?.accuracyThreshold ?? 90);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'company_admin';

  const loadAdminData = async () => {
    try {
      const statusRes = await api.getAgentStatus();
      setAgentStatus(statusRes);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to fetch diagnostics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const handleThresholdSave = async () => {
    if (
      !requireAuth({
        actionLabel: 'Save Groundedness Gate',
        message: 'Sign in to save workspace settings.',
      })
    ) {
      return;
    }
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      await api.updateCompany({ accuracyThreshold: threshold });
      await refreshMe();
      await loadAdminData();
      setSavedMsg(`Groundedness gate updated to ${threshold}%`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update threshold');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;

  const registeredAgents = Array.isArray((agentStatus?.registry as any)?.agents)
    ? ((agentStatus?.registry as any).agents as Array<{ id: string; name: string }>).map((a) => a.id)
    : (agentStatus?.enabledAgents ?? []);

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="enterprise-surface space-y-4 rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Cpu className="h-5 w-5 text-[var(--accent-primary)]" />
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  AI Engine Connectivity
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Python FastAPI LangGraph &amp; Qdrant verification runtime
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 font-mono-tabular text-xs ${
                agentStatus?.aiEngine.reachable
                  ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                  : 'border-[var(--status-warning)]/25 bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  agentStatus?.aiEngine.reachable
                    ? 'bg-[var(--status-success)]'
                    : 'bg-[var(--status-warning)]'
                }`}
              />
              {agentStatus?.aiEngine.reachable ? 'Connected' : 'Offline'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {registeredAgents.map((agent) => (
              <span
                key={agent}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
              >
                {formatAgent(agent)}
              </span>
            ))}
          </div>
        </div>

        <div className="enterprise-surface space-y-4 rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[var(--status-success)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Groundedness Threshold Gate
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Minimum citation verification score before presenting answers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-2">
            <input
              type="range"
              min={70}
              max={100}
              value={threshold}
              disabled={!isAdmin}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="flex-1 cursor-pointer accent-[var(--accent-primary)]"
            />
            <span className="w-14 text-right font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
              {threshold}%
            </span>
            {isAdmin && (
              <GlassButton
                variant="primary"
                size="sm"
                loading={saving}
                onClick={() => void handleThresholdSave()}
              >
                Save Gate
              </GlassButton>
            )}
          </div>
          {savedMsg && <div className="text-xs text-[var(--status-success)]">{savedMsg}</div>}
        </div>
      </section>

      <section className="enterprise-surface rounded-2xl p-6">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Role-Based Access Control Matrix
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Enforced server-side across API endpoints and tenant sockets
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
              <tr>
                <th className="py-2.5 pr-4">Capability</th>
                <th className="py-2.5 pr-4">Employee</th>
                <th className="py-2.5 pr-4">Manager</th>
                <th className="py-2.5">Company Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[var(--text-secondary)]">
              {[
                ['Query AI Workspace & Create Tasks', 'Yes', 'Yes', 'Yes'],
                ['Approve / Reject Proposed Actions', 'No', 'Yes', 'Yes'],
                ['Upload Documents & Run Workflows', 'No', 'Yes', 'Yes'],
                ['Inspect Audit Logs & Team Directory', 'No', 'Yes', 'Yes'],
                ['Provision Users & Edit Accuracy Gate', 'No', 'No', 'Yes'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">{row[0]}</td>
                  <td className="py-3 pr-4 font-mono-tabular">{row[1]}</td>
                  <td className="py-3 pr-4 font-mono-tabular">{row[2]}</td>
                  <td className="py-3 font-mono-tabular">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
