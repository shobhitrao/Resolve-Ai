import { useEffect, useState } from 'react';
import { Download, ScrollText, Search, Shield } from 'lucide-react';
import type { AuditLogDTO } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassModal } from '../../components/ui/GlassModal';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatRole } from '../../lib/formatters';

export function AuditLogsPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AuditLogDTO['status']>('all');
  const [inspectLog, setInspectLog] = useState<AuditLogDTO | null>(null);

  const canView =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';

  useEffect(() => {
    if (!canView) {
      setLoading(false);
      return;
    }
    void api
      .listAuditLogs()
      .then(setLogs)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Unable to load logs'))
      .finally(() => setLoading(false));
  }, [canView]);

  const filtered = logs.filter((l) => {
    const matchStatus = statusFilter === 'all' || l.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.action.toLowerCase().includes(q) ||
      l.resourceType.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const exportCsv = () => {
    const header = 'timestamp,action,resourceType,actorRole,status\n';
    const rows = filtered
      .map(
        (l) =>
          `${l.createdAt},${l.action},${l.resourceType},${l.actorRole ?? 'system'},${l.status}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resolveai-audit-logs.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  if (!canView) {
    return (
      <EmptyState
        icon={Shield}
        title="Audit logs restricted"
        description="Manager or Company Admin privileges are required to inspect tenant audit records."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by action or resource..."
              className="h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pr-3 pl-9 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="w-40">
            <GlassDropdown
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as 'all' | AuditLogDTO['status'])}
              options={[
                { value: 'all', label: 'All outcomes' },
                { value: 'success', label: 'Success' },
                { value: 'denied', label: 'Denied' },
                { value: 'error', label: 'Error' },
              ]}
            />
          </div>
        </div>

        <GlassButton variant="secondary" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </GlassButton>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No matching audit events"
          description="Security, RBAC, workflow, and approval events will appear here."
        />
      ) : (
        <div className="enterprise-surface overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-5 py-3 text-right">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--bg-surface-subtle)]">
                    <td className="px-5 py-3 font-mono-tabular text-[var(--text-muted)]">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular font-medium text-[var(--text-primary)]">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{log.resourceType}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {log.actorRole ? formatRole(log.actorRole) : 'System'}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular">
                      <span
                        className={
                          log.status === 'denied' || log.status === 'error'
                            ? 'text-[var(--status-error)]'
                            : 'text-[var(--status-success)]'
                        }
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectLog(log)}
                        className="cursor-pointer text-xs font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <GlassModal
        open={Boolean(inspectLog)}
        onClose={() => setInspectLog(null)}
        title={inspectLog ? `Audit Event: ${inspectLog.action}` : 'Audit Event'}
        subtitle={inspectLog ? new Date(inspectLog.createdAt).toLocaleString() : undefined}
      >
        {inspectLog && (
          <pre className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 font-mono-tabular text-xs text-[var(--text-secondary)]">
            {JSON.stringify(inspectLog, null, 2)}
          </pre>
        )}
      </GlassModal>
    </div>
  );
}
