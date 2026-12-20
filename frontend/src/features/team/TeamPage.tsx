import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, Users } from 'lucide-react';
import type { AuthUserDTO, Department, UserRole } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassModal } from '../../components/ui/GlassModal';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatDepartment, formatRole } from '../../lib/formatters';

export function TeamPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<AuthUserDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<Exclude<UserRole, 'super_admin'>>('employee');
  const [newDept, setNewDept] = useState<Department>('it');
  const [submitting, setSubmitting] = useState(false);

  const isManagerOrAdmin =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';
  const isAdmin = user?.role === 'super_admin' || user?.role === 'company_admin';

  const loadUsers = async () => {
    if (!isManagerOrAdmin) {
      setLoading(false);
      return;
    }
    try {
      const list = await api.listUsers();
      setUsers(list);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [user?.role]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.createUser({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        department: newDept,
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setInviteOpen(false);
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to provision team member');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateRole = async (
    targetId: string,
    patch: { role?: Exclude<UserRole, 'super_admin'>; department?: Department; isActive?: boolean },
  ) => {
    try {
      await api.updateUser(targetId, patch);
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update user');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  if (!isManagerOrAdmin) {
    return (
      <EmptyState
        icon={Shield}
        title="Manager or Admin access required"
        description="Your current role does not have permission to view or manage the organization directory."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <Users className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{users.length} active workspace member{users.length === 1 ? '' : 's'}</span>
        </div>
        {isAdmin && (
          <GlassButton variant="primary" size="sm" onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Provision Member
          </GlassButton>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
          {error}
        </div>
      )}

      <div className="enterprise-surface overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3">Member</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[var(--bg-surface-subtle)]">
                  <td className="px-5 py-3.5 font-medium text-[var(--text-primary)]">{u.name}</td>
                  <td className="px-4 py-3.5 font-mono-tabular text-[var(--text-secondary)]">
                    {u.email}
                  </td>
                  <td className="px-4 py-3.5">
                    {isAdmin && u.role !== 'super_admin' && u.id !== user?.id ? (
                      <div className="w-40">
                        <GlassDropdown
                          value={u.role}
                          onChange={(val) =>
                            void handleUpdateRole(u.id, {
                              role: val as Exclude<UserRole, 'super_admin'>,
                            })
                          }
                          options={[
                            { value: 'employee', label: 'Employee' },
                            { value: 'manager', label: 'Manager' },
                            { value: 'company_admin', label: 'Company Admin' },
                          ]}
                        />
                      </div>
                    ) : (
                      <span className="text-[var(--text-secondary)]">{formatRole(u.role)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-[var(--text-secondary)]">
                    {formatDepartment(u.department)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span
                      className={`rounded-lg border px-2 py-0.5 font-mono-tabular text-[11px] ${
                        u.isActive
                          ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <GlassModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Provision Team Member"
        subtitle="Create a tenant-scoped account with RBAC permissions"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <input
            type="text"
            required
            placeholder="Full name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="Work email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Temporary password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-3">
            <GlassDropdown
              label="Role"
              value={newRole}
              onChange={(val) => setNewRole(val as Exclude<UserRole, 'super_admin'>)}
              options={[
                { value: 'employee', label: 'Employee' },
                { value: 'manager', label: 'Manager' },
                { value: 'company_admin', label: 'Company Admin' },
              ]}
            />
            <GlassDropdown
              label="Department"
              value={newDept}
              onChange={(val) => setNewDept(val as Department)}
              options={[
                { value: 'it', label: 'IT' },
                { value: 'hr', label: 'HR' },
                { value: 'data', label: 'Data' },
                { value: 'finance', label: 'Finance' },
                { value: 'sales', label: 'Sales' },
                { value: 'operations', label: 'Operations' },
                { value: 'general', label: 'General' },
              ]}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" size="md" onClick={() => setInviteOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton type="submit" variant="primary" size="md" loading={submitting}>
              Provision Account
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
