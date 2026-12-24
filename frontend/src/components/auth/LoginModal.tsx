import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { ApiClientError, api } from '../../lib/api';
import { GlassButton } from '../ui/GlassButton';
import { GlassModal } from '../ui/GlassModal';

export function LoginModal() {
  const { applySession } = useAuth();
  const {
    modalOpen,
    pendingRequest,
    closeAuthModal,
    completeAuthAndResume,
    confirmDialog,
    dismissConfirmDialog,
    executeConfirmedAction,
  } = useRequireAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (modalOpen) {
      setMode(pendingRequest?.initialMode ?? 'login');
      setError(null);
    }
  }, [modalOpen, pendingRequest?.initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const session =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.registerWorkspace({
              companyName,
              industry,
              adminName,
              email,
              password,
            });
      applySession(session);
      completeAuthAndResume();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <GlassModal
        open={modalOpen}
        onClose={closeAuthModal}
        title="Sign in to continue"
      >
        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          {pendingRequest?.message ??
            'Create a free account or sign in to use this feature and save your work.'}
        </p>
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--accent-primary)]/20 bg-[var(--accent-primary)]/8 px-3 py-2 text-xs text-[var(--text-secondary)]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
          <span>
            You&apos;re currently in <strong>Guest Preview Mode</strong>. Sign in to unlock real AI
            execution, file uploads, and persistent storage.
          </span>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium transition-colors ${
              mode === 'login'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium transition-colors ${
              mode === 'register'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Company name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Enterprise Inc."
                  className="h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Industry
                  </label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="Technology"
                    className="h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Work email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <GlassButton type="submit" variant="primary" size="md" loading={submitting} className="w-full">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="h-3.5 w-3.5" />
            </GlassButton>
            <GlassButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={closeAuthModal}
              className="w-full"
            >
              Continue Exploring
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <GlassModal
        open={Boolean(confirmDialog)}
        onClose={dismissConfirmDialog}
        title="Confirm action"
      >
        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          You are now signed in. Proceed with &ldquo;{confirmDialog?.actionLabel ?? 'this action'}&rdquo;?
        </p>
        <div className="flex items-center gap-2 rounded-xl border border-[var(--status-success)]/25 bg-[var(--status-success)]/10 px-3 py-2 text-xs text-[var(--text-secondary)]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
          <span>Authenticated workspace ready. Confirm to execute this operation.</span>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <GlassButton variant="ghost" size="sm" onClick={dismissConfirmDialog}>
            Cancel
          </GlassButton>
          <GlassButton
            variant="primary"
            size="sm"
            onClick={() => void executeConfirmedAction()}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Confirm &amp; Execute
          </GlassButton>
        </div>
      </GlassModal>
    </>
  );
}
