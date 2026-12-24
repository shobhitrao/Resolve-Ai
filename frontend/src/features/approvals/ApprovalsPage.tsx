import { useEffect, useState } from 'react';
import { Check, CheckSquare, X } from 'lucide-react';
import type { ApprovalDTO, ApprovalStatus } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { ApprovalStatusPill, GroundednessBadge } from '../../components/StatusPrimitives';
import { GlassButton } from '../../components/ui/GlassButton';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatAgent } from '../../lib/formatters';

export function ApprovalsPage({ onDataMutated }: { onDataMutated: () => void }) {
  const { user } = useAuth();
  const { isGuest, requireAuth } = useRequireAuth();
  const [approvals, setApprovals] = useState<ApprovalDTO[]>([]);
  const [filter, setFilter] = useState<'all' | ApprovalStatus>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const canReview =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';

  const loadApprovals = async () => {
    try {
      const data = await api.listApprovals();
      setApprovals(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApprovals();
  }, []);

  const handleReview = async (id: string, decision: 'approved' | 'rejected') => {
    requireAuth({
      actionLabel: `${decision === 'approved' ? 'Approve' : 'Reject'} Execution`,
      message: 'Sign in to review and approve actions.',
      confirmAfterAuth: true,
      pendingAction: async () => {
        setError(null);
        setBusyId(id);
        try {
          await api.reviewApproval(id, {
            decision,
            reviewNote: notes[id] || undefined,
          });
          await loadApprovals();
          onDataMutated();
        } catch (err) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to review action');
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const filtered = approvals.filter((a) => filter === 'all' || a.status === filter);

  if (loading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === tab
                  ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
          {filtered.length} request{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {!canReview && !isGuest && (
        <div className="rounded-xl border border-[var(--status-warning)]/25 bg-[var(--status-warning)]/10 px-4 py-3 text-xs text-[var(--status-warning)]">
          Read-only view: Manager or Company Admin permissions are required to approve or reject
          agent actions.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No approval requests in this view"
            description="High-impact actions proposed by AI agents or workflows appear here for human verification."
          />
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="enterprise-surface space-y-4 rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h2>
                    <ApprovalStatusPill status={item.status} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{formatAgent(item.requestedByAgent)}</span>
                    <span>·</span>
                    <span>{item.actionType.replace(/_/g, ' ')}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
                <GroundednessBadge score={item.groundednessScore} />
              </div>

              <pre className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 font-mono-tabular text-xs text-[var(--text-secondary)]">
                {JSON.stringify(item.payloadPreview, null, 2)}
              </pre>

              {item.status === 'pending' && (canReview || isGuest) && (
                <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Optional review note for audit log"
                    value={notes[item.id] ?? ''}
                    onChange={(e) => setNotes({ ...notes, [item.id]: e.target.value })}
                    className="h-9 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <GlassButton
                      variant="danger"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleReview(item.id, 'rejected')}
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </GlassButton>
                    <GlassButton
                      variant="primary"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleReview(item.id, 'approved')}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve execution
                    </GlassButton>
                  </div>
                </div>
              )}

              {item.reviewNote && (
                <div className="text-xs text-[var(--text-muted)]">
                  Review note: <span className="text-[var(--text-primary)]">{item.reviewNote}</span>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
