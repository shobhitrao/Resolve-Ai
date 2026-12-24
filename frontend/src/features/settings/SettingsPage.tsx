import React, { useState } from 'react';
import { Moon, Palette, Settings, Sun } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { useTheme } from '../../app/ThemeContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { ApiClientError, api } from '../../lib/api';

export function SettingsPage() {
  const { user, company, refreshMe } = useAuth();
  const { requireAuth } = useRequireAuth();
  const { theme, setTheme, reducedGlass, setReducedGlass } = useTheme();
  const [name, setName] = useState(company?.name ?? '');
  const [industry, setIndustry] = useState(company?.industry ?? '');
  const [threshold, setThreshold] = useState(company?.accuracyThreshold ?? 90);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'company_admin';

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !requireAuth({
        actionLabel: 'Save Organization Settings',
        message: 'Sign in to save workspace settings.',
      })
    ) {
      return;
    }
    if (!isAdmin) return;
    setSaving(true);
    setStatusMsg(null);
    setError(null);
    try {
      await api.updateCompany({
        name: name.trim() || undefined,
        industry: industry.trim() || undefined,
        accuracyThreshold: threshold,
      });
      await refreshMe();
      setStatusMsg('Organization settings saved.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="enterprise-surface rounded-2xl p-6 lg:col-span-7">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] pb-4">
          <Settings className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Organization Profile
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tenant slug: <span className="font-mono-tabular">{company?.slug}</span> · Plan:{' '}
              <span className="uppercase">{company?.plan}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveOrg} className="mt-5 space-y-4">
          <div>
            <label htmlFor="orgName" className="block text-xs font-medium text-[var(--text-secondary)]">
              Organization name
            </label>
            <input
              id="orgName"
              type="text"
              disabled={!isAdmin}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="orgIndustry" className="block text-xs font-medium text-[var(--text-secondary)]">
              Industry
            </label>
            <input
              id="orgIndustry"
              type="text"
              disabled={!isAdmin}
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-60"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Verification accuracy threshold
              </span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {threshold}%
              </span>
            </div>
            <input
              type="range"
              min={70}
              max={100}
              disabled={!isAdmin}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--accent-primary)]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]">
              {error}
            </div>
          )}
          {statusMsg && <div className="text-xs text-[var(--status-success)]">{statusMsg}</div>}

          {isAdmin ? (
            <GlassButton type="submit" variant="primary" size="md" loading={saving}>
              Save Organization Settings
            </GlassButton>
          ) : (
            <div className="text-xs text-[var(--text-muted)]">
              Only Company Admins can modify organization settings.
            </div>
          )}
        </form>
      </div>

      <div className="enterprise-surface space-y-5 rounded-2xl p-6 lg:col-span-5">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] pb-4">
          <Palette className="h-5 w-5 text-[var(--accent-secondary)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Interface &amp; Liquid Glass
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Customize theme and transparency accessibility
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Color Theme</div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-xs font-medium transition-colors ${
                theme === 'dark'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark Liquid Glass
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-xs font-medium transition-colors ${
                theme === 'light'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Sun className="h-4 w-4" />
              Light Enterprise
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 text-xs">
          <div>
            <div className="font-medium text-[var(--text-primary)]">Reduced Transparency Mode</div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Use solid high-contrast surfaces instead of backdrop blur
            </div>
          </div>
          <input
            type="checkbox"
            checked={reducedGlass}
            onChange={(e) => setReducedGlass(e.target.checked)}
            className="h-4 w-4 cursor-pointer accent-[var(--accent-primary)]"
          />
        </label>
      </div>
    </div>
  );
}
