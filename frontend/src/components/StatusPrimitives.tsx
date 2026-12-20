import type { ApprovalStatus, TaskPriority, TaskStatus } from '@resolveai/shared-types';

export function GroundednessBadge({ score }: { score?: number }) {
  if (typeof score !== 'number') return null;
  const verified = score >= 90;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-mono-tabular font-medium ${
        verified
          ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
          : 'border-[var(--status-warning)]/25 bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          verified ? 'bg-[var(--status-success)]' : 'bg-[var(--status-warning)]'
        }`}
        aria-hidden="true"
      />
      {score.toFixed(1)}% verified
    </span>
  );
}

const taskStatusStyles: Record<TaskStatus, string> = {
  pending: 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]',
  in_progress:
    'border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]',
  pending_approval:
    'border-[var(--status-warning)]/30 bg-[var(--status-warning)]/12 text-[var(--status-warning)]',
  approved:
    'border-[var(--status-success)]/30 bg-[var(--status-success)]/12 text-[var(--status-success)]',
  completed:
    'border-[var(--status-success)]/30 bg-[var(--status-success)]/12 text-[var(--status-success)]',
  rejected:
    'border-[var(--status-error)]/30 bg-[var(--status-error)]/12 text-[var(--status-error)]',
};

const taskStatusLabels: Record<TaskStatus, string> = {
  pending: 'Queued',
  in_progress: 'In progress',
  pending_approval: 'Awaiting approval',
  approved: 'Approved',
  completed: 'Completed',
  rejected: 'Rejected',
};

export function TaskStatusPill({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-medium ${taskStatusStyles[status]}`}
    >
      {taskStatusLabels[status]}
    </span>
  );
}

export function ApprovalStatusPill({ status }: { status: ApprovalStatus }) {
  const styles: Record<ApprovalStatus, string> = {
    pending:
      'border-[var(--status-warning)]/30 bg-[var(--status-warning)]/12 text-[var(--status-warning)]',
    approved:
      'border-[var(--status-success)]/30 bg-[var(--status-success)]/12 text-[var(--status-success)]',
    rejected:
      'border-[var(--status-error)]/30 bg-[var(--status-error)]/12 text-[var(--status-error)]',
  };
  const labels: Record<ApprovalStatus, string> = {
    pending: 'Pending review',
    approved: 'Approved',
    rejected: 'Rejected',
  };
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: TaskPriority }) {
  const map: Record<TaskPriority, { text: string; cls: string }> = {
    low: { text: 'Low', cls: 'text-[var(--text-muted)]' },
    medium: { text: 'Medium', cls: 'text-[var(--text-secondary)]' },
    high: { text: 'High', cls: 'text-[var(--status-warning)]' },
    critical: { text: 'Critical', cls: 'text-[var(--status-error)]' },
  };
  return <span className={`text-xs font-medium ${map[priority].cls}`}>{map[priority].text}</span>;
}
