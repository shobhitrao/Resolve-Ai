import { useState } from 'react';
import { Blocks, CheckCircle2, ExternalLink, Settings2, Webhook } from 'lucide-react';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassModal } from '../../components/ui/GlassModal';
import { GlassSurface } from '../../components/ui/GlassSurface';
import type { NavRoute } from '../../components/AppShell';

interface ConnectorItem {
  id: string;
  name: string;
  category: string;
  description: string;
  status: 'connected' | 'available';
  endpointHint: string;
}

const INITIAL_CONNECTORS: ConnectorItem[] = [
  {
    id: 'slack',
    name: 'Slack Enterprise Grid',
    category: 'Messaging',
    description: 'Deliver AI workspace summaries and interactive manager approval notifications.',
    status: 'available',
    endpointHint: 'Workflow Webhook / Slack Incoming URL',
  },
  {
    id: 'jira',
    name: 'Jira Cloud',
    category: 'Issue Tracking',
    description: 'Create verified engineering and IT remediation tickets from agent proposals.',
    status: 'available',
    endpointHint: 'REST API v3 Token + Project Key',
  },
  {
    id: 'github',
    name: 'GitHub',
    category: 'Engineering',
    description: 'Link deployment regressions and PR diffs into IT and Engineering agent context.',
    status: 'available',
    endpointHint: 'GitHub App Installation ID',
  },
  {
    id: 'google-drive',
    name: 'Google Workspace',
    category: 'Knowledge Sync',
    description: 'Sync HR policies, runbooks, and spreadsheets into your tenant Qdrant index.',
    status: 'available',
    endpointHint: 'Service Account Read-Only Scope',
  },
  {
    id: 'snowflake',
    name: 'Snowflake',
    category: 'Data Warehouse',
    description: 'Feed governed KPI exports directly into Data Analyst & Anomaly ML pipelines.',
    status: 'available',
    endpointHint: 'Key-Pair Read Role',
  },
  {
    id: 'webhooks',
    name: 'Outbound Webhooks',
    category: 'Automation',
    description: 'Live workflow execution hooks configured directly inside Workflow Builder.',
    status: 'connected',
    endpointHint: 'Active in Workflow Studio',
  },
];

export function IntegrationsPage({ onNavigate }: { onNavigate: (route: NavRoute) => void }) {
  const { requireAuth } = useRequireAuth();
  const [connectors, setConnectors] = useState<ConnectorItem[]>(INITIAL_CONNECTORS);
  const [activeConnector, setActiveConnector] = useState<ConnectorItem | null>(null);
  const [webhookInput, setWebhookInput] = useState('');

  const handleSaveConnector = () => {
    if (!activeConnector) return;
    requireAuth({
      actionLabel: `Connect ${activeConnector.name}`,
      message: 'Sign in to connect external integrations.',
      pendingAction: () => {
        setConnectors((prev) =>
          prev.map((c) => (c.id === activeConnector.id ? { ...c, status: 'connected' } : c)),
        );
        setActiveConnector(null);
        setWebhookInput('');
      },
    });
  };

  return (
    <div className="space-y-5">
      <GlassSurface variant="glass" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <Blocks className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Enterprise Connector Hub
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              Demo integration catalog · Outbound workflow webhooks are live in Workflow Builder
            </div>
          </div>
        </div>

        <GlassButton variant="secondary" size="sm" onClick={() => onNavigate('workflows')}>
          <Webhook className="h-3.5 w-3.5" />
          Configure Workflow Webhooks
        </GlassButton>
      </GlassSurface>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {connectors.map((item) => (
          <div
            key={item.id}
            className="enterprise-surface flex flex-col justify-between rounded-2xl p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{item.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">{item.category}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono-tabular text-[11px] ${
                    item.status === 'connected'
                      ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {item.status === 'connected' && <CheckCircle2 className="h-3 w-3" />}
                  {item.status === 'connected' ? 'Configured' : 'Available'}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                {item.description}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
              <span className="truncate text-[11px] text-[var(--text-muted)]">
                {item.endpointHint}
              </span>
              <GlassButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (item.id === 'webhooks') {
                    onNavigate('workflows');
                  } else {
                    setActiveConnector(item);
                  }
                }}
              >
                {item.id === 'webhooks' ? (
                  <>
                    Open <ExternalLink className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    <Settings2 className="h-3.5 w-3.5" />
                    Setup
                  </>
                )}
              </GlassButton>
            </div>
          </div>
        ))}
      </div>

      <GlassModal
        open={Boolean(activeConnector)}
        onClose={() => setActiveConnector(null)}
        title={activeConnector ? `Configure ${activeConnector.name}` : 'Configure Integration'}
        subtitle="Demo preview configuration — external OAuth credentials are not persisted on server"
      >
        {activeConnector && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--status-warning)]/25 bg-[var(--status-warning)]/10 p-3 text-[var(--status-warning)]">
              Demo preview: To dispatch real outbound payloads today, attach an HTTPS webhook URL
              directly to any workflow in Workflow Builder.
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                {activeConnector.endpointHint}
              </label>
              <input
                type="text"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="Enter workspace endpoint or project key..."
                className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <GlassButton variant="ghost" size="sm" onClick={() => setActiveConnector(null)}>
                Cancel
              </GlassButton>
              <GlassButton variant="primary" size="sm" onClick={handleSaveConnector}>
                Mark Configured (Preview)
              </GlassButton>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
}
