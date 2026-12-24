import React, { useEffect, useState } from 'react';
import { ListTodo, Plus, Search } from 'lucide-react';
import type {
  AgentId,
  ApprovalDTO,
  Department,
  TaskDTO,
  TaskPriority,
  TaskStatus,
} from '@resolveai/shared-types';
import { useRequireAuth } from '../../app/GuestAuthContext';
import {
  GroundednessBadge,
  PriorityLabel,
  TaskStatusPill,
} from '../../components/StatusPrimitives';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassModal } from '../../components/ui/GlassModal';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatAgent, formatDepartment, formatRelativeTime } from '../../lib/formatters';

export function TasksPage({ onDataMutated }: { onDataMutated: () => void }) {
  const { requireAuth } = useRequireAuth();
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState<Department>('it');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assignedAgent, setAssignedAgent] = useState<AgentId>('it_agent');
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [actionType, setActionType] = useState<ApprovalDTO['actionType']>('assign_task');
  const [submitting, setSubmitting] = useState(false);

  const loadTasks = async () => {
    setError(null);
    try {
      const data = await api.listTasks();
      setTasks(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTasks();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createTask({
        title,
        description,
        department,
        priority,
        assignedAgent,
        requiresApproval,
        actionType,
      });
      setTitle('');
      setDescription('');
      setModalOpen(false);
      await loadTasks();
      onDataMutated();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: TaskStatus) => {
    requireAuth({
      actionLabel: 'Update Task Status',
      message: 'Sign in to create or update tasks.',
      pendingAction: async () => {
        try {
          await api.updateTask(id, { status });
          await loadTasks();
          onDataMutated();
        } catch (err) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to update task');
        }
      },
    });
  };

  const filtered = tasks.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  if (loading) return <LoadingSkeleton rows={4} />;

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
              placeholder="Search tasks..."
              className="h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pr-3 pl-9 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="w-44">
            <GlassDropdown
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as 'all' | TaskStatus)}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'pending', label: 'Queued' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'pending_approval', label: 'Awaiting Approval' },
                { value: 'approved', label: 'Approved' },
                { value: 'completed', label: 'Completed' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />
          </div>
        </div>

        <GlassButton
          variant="primary"
          size="sm"
          onClick={() =>
            requireAuth({
              actionLabel: 'Create Operational Task',
              message: 'Sign in to create or update tasks.',
              pendingAction: () => setModalOpen(true),
            })
          }
        >
          <Plus className="h-3.5 w-3.5" />
          New Task
        </GlassButton>
      </div>

      {error && <ErrorState message={error} onRetry={() => void loadTasks()} />}

      {filtered.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No matching operational tasks"
          description="Create a task manually or run a multi-agent query in the AI Workspace to generate tracked remediation tasks."
          action={
            <GlassButton variant="primary" size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Task
            </GlassButton>
          }
        />
      ) : (
        <div className="enterprise-surface overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Assigned Agent</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Groundedness</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Transition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((task) => (
                  <tr
                    key={task.id}
                    className="transition-colors hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <td className="max-w-xs px-5 py-3.5">
                      <div className="truncate font-medium text-[var(--text-primary)]">
                        {task.title}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                        {formatRelativeTime(task.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-secondary)]">
                      {formatDepartment(task.department)}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-secondary)]">
                      {formatAgent(task.assignedAgent)}
                    </td>
                    <td className="px-4 py-3.5">
                      <PriorityLabel priority={task.priority} />
                    </td>
                    <td className="px-4 py-3.5">
                      {typeof task.groundednessScore === 'number' ? (
                        <GroundednessBadge score={task.groundednessScore} />
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <TaskStatusPill status={task.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-block w-36 text-left">
                        <GlassDropdown
                          value={task.status}
                          onChange={(val) => void handleStatusChange(task.id, val as TaskStatus)}
                          options={[
                            { value: 'pending', label: 'Queued' },
                            { value: 'in_progress', label: 'In progress' },
                            { value: 'pending_approval', label: 'Awaiting approval' },
                            { value: 'approved', label: 'Approved' },
                            { value: 'completed', label: 'Completed' },
                            { value: 'rejected', label: 'Rejected' },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <GlassModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Operational Task"
        subtitle="Assign a cross-department task with optional human approval gate"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="taskTitle" className="block text-xs font-medium text-[var(--text-secondary)]">
              Task title
            </label>
            <input
              id="taskTitle"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Audit WireGuard MTU policy on EU-West"
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="taskDesc" className="block text-xs font-medium text-[var(--text-secondary)]">
              Description
            </label>
            <textarea
              id="taskDesc"
              required
              minLength={5}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed operational scope and acceptance criteria..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                { value: 'support', label: 'Support' },
                { value: 'engineering', label: 'Engineering' },
                { value: 'operations', label: 'Operations' },
              ]}
            />
            <GlassDropdown
              label="Priority"
              value={priority}
              onChange={(val) => setPriority(val as TaskPriority)}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'critical', label: 'Critical' },
              ]}
            />
            <GlassDropdown
              label="Specialist Agent"
              value={assignedAgent}
              onChange={(val) => setAssignedAgent(val as AgentId)}
              options={[
                { value: 'master_agent', label: 'Master AI' },
                { value: 'it_agent', label: 'IT Agent' },
                { value: 'hr_agent', label: 'HR Agent' },
                { value: 'finance_agent', label: 'Finance Agent' },
                { value: 'data_agent', label: 'Data Agent' },
                { value: 'sales_agent', label: 'Sales Agent' },
                { value: 'operations_agent', label: 'Operations Agent' },
                { value: 'support_agent', label: 'Support Agent' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 py-2.5 text-xs">
              <span className="font-medium text-[var(--text-primary)]">Require approval gate</span>
              <input
                type="checkbox"
                checked={requiresApproval}
                onChange={(e) => setRequiresApproval(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[var(--accent-primary)]"
              />
            </label>
            {requiresApproval && (
              <GlassDropdown
                value={actionType}
                onChange={(val) => setActionType(val as ApprovalDTO['actionType'])}
                options={[
                  { value: 'assign_task', label: 'Assign task' },
                  { value: 'create_ticket', label: 'Create ticket' },
                  { value: 'trigger_workflow', label: 'Trigger workflow' },
                  { value: 'send_email', label: 'Send email' },
                  { value: 'execute_script', label: 'Execute script' },
                ]}
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton type="submit" variant="primary" size="md" loading={submitting}>
              Create Task
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
