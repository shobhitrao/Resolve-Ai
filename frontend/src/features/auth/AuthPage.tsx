import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  MailCheck,
  Moon,
  Shield,
  Sun,
} from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useTheme } from '../../app/ThemeContext';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassSurface } from '../../components/ui/GlassSurface';
import { ApiClientError, api } from '../../lib/api';

export type AuthMode = 'register' | 'login' | 'forgot';

export function AuthPage({
  initialMode = 'login',
  onBackToLanding,
  onStartDemo,
}: {
  initialMode?: AuthMode;
  onBackToLanding?: () => void;
  onStartDemo?: () => void;
}) {
  const { applySession } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resetSubmitted, setResetSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'forgot') {
      setSubmitting(true);
      window.setTimeout(() => {
        setSubmitting(false);
        setResetSubmitted(true);
      }, 350);
      return;
    }

    setSubmitting(true);
    try {
      const session =
        mode === 'register'
          ? await api.registerWorkspace({ companyName, industry, adminName, email, password })
          : await api.login({ email, password });
      applySession(session);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4 text-[var(--text-primary)] lg:p-8">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="ambient-grid absolute inset-0 opacity-45" />
      </div>

      <div className="relative z-10 w-full max-w-[1080px]">
        <div className="mb-4 flex items-center justify-between">
          {onBackToLanding ? (
            <GlassButton variant="ghost" size="sm" onClick={onBackToLanding}>
              <ArrowLeft className="h-4 w-4" />
              Back to ResolveAI
            </GlassButton>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="glass-surface flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <GlassSurface
          variant="elevated"
          refractionEdge
          className="animate-page-enter grid w-full grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-12"
        >
          <div className="p-6 sm:p-10 lg:col-span-6">
            <BrandLogo size="md" subtitle="Enterprise AI Platform" />

            <div className="mt-7">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                {mode === 'register'
                  ? 'Create company workspace'
                  : mode === 'forgot'
                    ? 'Reset workspace password'
                    : 'Sign in to workspace'}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                {mode === 'register'
                  ? 'Provision an isolated multi-agent tenant with RBAC and human approval gates.'
                  : mode === 'forgot'
                    ? 'Enter your work email to request password recovery instructions.'
                    : 'Access your organization operations console, AI workspace, and approvals.'}
              </p>
            </div>

            {mode !== 'forgot' && (
              <div className="mt-6 inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    mode === 'register'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  New workspace
                </button>
              </div>
            )}

            {mode === 'forgot' && resetSubmitted ? (
              <div className="mt-6 space-y-4 rounded-2xl border border-[var(--status-success)]/25 bg-[var(--status-success)]/10 p-5">
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-success)]" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Recovery request recorded
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                      If an account matches <span className="font-mono-tabular">{email}</span>,
                      contact your Company Admin or configure an SMTP relay on the API service to
                      dispatch automated reset links.
                    </p>
                  </div>
                </div>
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setResetSubmitted(false);
                    setMode('login');
                  }}
                >
                  Return to Sign In
                </GlassButton>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {mode === 'register' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="companyName"
                          className="block text-xs font-medium text-[var(--text-secondary)]"
                        >
                          Company name
                        </label>
                        <input
                          id="companyName"
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Acme Logistics"
                          className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="industry"
                          className="block text-xs font-medium text-[var(--text-secondary)]"
                        >
                          Industry
                        </label>
                        <input
                          id="industry"
                          type="text"
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                          placeholder="SaaS"
                          className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="adminName"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Your full name
                      </label>
                      <input
                        id="adminName"
                        type="text"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="Ankit Verma"
                        className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Work email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="password"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setError(null);
                          }}
                          className="cursor-pointer text-xs font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
                    />
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]"
                  >
                    {error}
                  </div>
                )}

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  className="w-full"
                >
                  {mode === 'forgot' && <KeyRound className="h-4 w-4" />}
                  {submitting
                    ? 'Processing...'
                    : mode === 'register'
                      ? 'Create workspace'
                      : mode === 'forgot'
                        ? 'Request recovery'
                        : 'Sign in'}
                </GlassButton>

                {onStartDemo && mode !== 'forgot' && (
                  <div className="border-t border-[var(--border-hairline)] pt-4">
                    <GlassButton
                      type="button"
                      variant="glass"
                      size="lg"
                      onClick={onStartDemo}
                      className="w-full"
                    >
                      Try Live Demo (No Sign-Up Required)
                    </GlassButton>
                  </div>
                )}

                {mode === 'forgot' && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Back to sign in
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>

          <div className="hidden border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                Verification pipeline
              </div>
              <h2 className="mt-2 text-lg font-medium text-[var(--text-primary)]">
                Evidence-backed answers with human approval gates
              </h2>

              <div className="enterprise-surface-subtle mt-6 space-y-4 rounded-2xl p-5">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Master AI Agent → Data & IT Agents
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--status-success)]/25 bg-[var(--status-success)]/10 px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--status-success)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-success)]" />
                    96.4% verified
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  Checkout conversion dropped 14.2% after release v4.18 due to WireGuard relay MTU
                  fragmentation on EU-West nodes.
                </p>

                <div className="space-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-muted)]">
                  <div className="font-mono-tabular text-[var(--text-primary)]">
                    Source: network-runbook-2026.txt · Section 3.2
                  </div>
                  <div>Proposed action: Open Jira INFRA-412 and update MTU policy to 1380.</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[var(--border-hairline)] pt-6 text-xs text-[var(--text-muted)]">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
                <span>Tenant isolated</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" strokeWidth={1.6} />
                <span>Citation gated</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[var(--accent-secondary)]" strokeWidth={1.6} />
                <span>RBAC enforced</span>
              </div>
            </div>
          </div>
        </GlassSurface>
      </div>
    </div>
  );
}
