import React from 'react';
import { AlertTriangle, Compass, Inbox, RefreshCw } from 'lucide-react';
import { GlassButton } from './GlassButton';

export function LoadingSkeleton({
  rows = 3,
  className = '',
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-3 ${className}`} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="enterprise-surface rounded-xl p-4"
        >
          <div className="skeleton-shimmer h-3.5 w-1/3 rounded-md" />
          <div className="skeleton-shimmer mt-2.5 h-3 w-2/3 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="enterprise-surface flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/8 p-6"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-error)]" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{message}</p>
          {onRetry && (
            <div className="mt-4">
              <GlassButton variant="secondary" size="sm" onClick={onRetry}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry request
              </GlassButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function NotFoundState({ onBack }: { onBack: () => void }) {
  return (
    <EmptyState
      icon={Compass}
      title="View not found"
      description="The requested workspace module does not exist or you do not have access to view it."
      action={
        <GlassButton variant="primary" size="sm" onClick={onBack}>
          Return to Operations
        </GlassButton>
      }
    />
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message || 'Unexpected rendering error' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
          <div className="w-full max-w-md">
            <ErrorState
              title="Interface recovered from an error"
              message={this.state.errorMessage}
              onRetry={() => this.setState({ hasError: false, errorMessage: '' })}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
