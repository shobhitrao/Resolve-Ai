import { Keyboard, LogOut, ShieldCheck, UserCircle } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { formatDepartment, formatRole } from '../../lib/formatters';

export function ProfilePage() {
  const { user, company, socketConnected, logout } = useAuth();

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="enterprise-surface space-y-5 rounded-2xl p-6 lg:col-span-7">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <UserCircle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{user?.name}</h2>
              <div className="font-mono-tabular text-xs text-[var(--text-muted)]">{user?.email}</div>
            </div>
          </div>

          <GlassButton variant="danger" size="sm" onClick={logout}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </GlassButton>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { label: 'Role', value: user ? formatRole(user.role) : '-' },
            { label: 'Department', value: user ? formatDepartment(user.department) : '-' },
            { label: 'Organization', value: company?.name ?? '-' },
            { label: 'Realtime Socket', value: socketConnected ? 'Connected' : 'Reconnecting' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5"
            >
              <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
              <div className="mt-1 text-sm font-medium text-[var(--text-primary)]">{item.value}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[var(--status-success)]/25 bg-[var(--status-success)]/10 p-3.5 text-xs text-[var(--status-success)]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Authenticated via tenant-isolated JWT session with automatic token rotation.</span>
        </div>
      </div>

      <div className="enterprise-surface space-y-4 rounded-2xl p-6 lg:col-span-5">
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
          <Keyboard className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Keyboard Shortcuts</h2>
        </div>

        <div className="space-y-2.5 text-xs">
          {[
            { key: 'Ctrl / ⌘ + K', desc: 'Open Quick Navigation Palette' },
            { key: 'Ctrl / ⌘ + Enter', desc: 'Submit prompt in AI Workspace' },
            { key: 'Esc', desc: 'Close active modal or dropdown' },
          ].map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 py-2.5"
            >
              <span className="text-[var(--text-secondary)]">{s.desc}</span>
              <kbd className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--text-primary)]">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
