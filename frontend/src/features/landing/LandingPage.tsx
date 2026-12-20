import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  FileCheck2,
  GitBranch,
  Layers,
  Lock,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  Terminal,
  Workflow,
} from 'lucide-react';
import { useTheme } from '../../app/ThemeContext';
import { ENTERPRISE_AGENTS } from '../../data/agentsCatalog';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassModal } from '../../components/ui/GlassModal';
import { GlassSurface } from '../../components/ui/GlassSurface';

interface DemoScenario {
  id: string;
  label: string;
  department: string;
  query: string;
  answer: string;
  groundedness: number;
  citation: string;
  proposedAction: string;
  trace: Array<{ agent: string; stage: string; ms: number }>;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'it',
    label: 'IT Infrastructure',
    department: 'IT & Infra',
    query: 'Why are EU-West WireGuard relay nodes reporting intermittent TLS handshake timeouts?',
    answer:
      'EU-West WireGuard relay clusters experience packet fragmentation when interface MTU exceeds 1420 bytes. Lowering tunnel MTU to 1380 and verifying gateway pool maxPoolSize=40 resolves the TLS handshake timeouts.',
    groundedness: 97.4,
    citation: 'network-runbook-2026.txt · Section 3.2 (98% match)',
    proposedAction: 'Create ticket INFRA-412: Update WireGuard MTU policy to 1380',
    trace: [
      { agent: 'Master AI Agent', stage: 'Intent & Department Route', ms: 42 },
      { agent: 'IT Support Agent', stage: 'Hybrid Qdrant RAG Retrieval', ms: 118 },
      { agent: 'Verifier Gate', stage: 'Citation Groundedness Check', ms: 64 },
    ],
  },
  {
    id: 'data',
    label: 'Data & Forecasting',
    department: 'Data & BI',
    query: 'Diagnose the June revenue dip in Q3 sales and project the next 3 periods.',
    answer:
      'Isolation Forest flagged June (revenue $118,400, z-score -2.41) alongside a 16.1% conversion drop and 78 support tickets. XGBoost forecasts recovery across Oct–Dec averaging $171,200/mo.',
    groundedness: 98.1,
    citation: 'q3-sales-revenue.csv · Rows 6–9 (96% match)',
    proposedAction: 'Trigger Revenue Anomaly Review Workflow for Sales & Support Ops',
    trace: [
      { agent: 'Master AI Agent', stage: 'Dataset & ML Route', ms: 38 },
      { agent: 'Data Analyst Agent', stage: 'Isolation Forest + XGBoost', ms: 194 },
      { agent: 'Verifier Gate', stage: 'Numeric Groundedness Audit', ms: 51 },
    ],
  },
  {
    id: 'hr',
    label: 'HR & Policy',
    department: 'Human Resources',
    query: 'How many unused annual leave days can full-time employees carry over into Q1?',
    answer:
      'Full-time employees receive 24 annual paid leave days per calendar year, and up to 8 unused days automatically carry over into Q1 of the following year.',
    groundedness: 99.0,
    citation: 'hr-leave-policy-2027.txt · Policy Clause 2.1 (99% match)',
    proposedAction: 'Publish policy clarification to HR Self-Service Queue',
    trace: [
      { agent: 'Master AI Agent', stage: 'Policy Domain Route', ms: 34 },
      { agent: 'HR Agent', stage: 'Tenant Policy Vector Search', ms: 89 },
      { agent: 'Verifier Gate', stage: 'Exact Clause Match', ms: 44 },
    ],
  },
  {
    id: 'finance',
    label: 'Finance & Controls',
    department: 'Finance',
    query: 'Verify Q4 cloud GPU commitment variance against approved department budget.',
    answer:
      'Inference cluster utilization rose 18.4% above baseline due to seasonal batch indexing. Reallocating $14,200 from idle staging capacity keeps Q4 net variance within 1.8% of budget.',
    groundedness: 95.6,
    citation: 'fy26-cloud-budget-controls.pdf · p. 9 (94% match)',
    proposedAction: 'Request CFO/Manager Approval for capacity reallocation',
    trace: [
      { agent: 'Master AI Agent', stage: 'Financial Governance Route', ms: 41 },
      { agent: 'Finance Agent', stage: 'Ledger & Policy Cross-Check', ms: 146 },
      { agent: 'Verifier Gate', stage: 'Threshold & Approval Gate', ms: 59 },
    ],
  },
];

const INTEGRATIONS = [
  { name: 'Slack', category: 'Messaging', detail: 'Slash commands and inline approvals' },
  { name: 'Jira', category: 'Engineering', detail: 'Verified ticket creation and triage' },
  { name: 'GitHub', category: 'Code', detail: 'PR summaries and incident links' },
  { name: 'Snowflake', category: 'Data Warehouse', detail: 'Governed analytical queries' },
  { name: 'Google Workspace', category: 'Documents', detail: 'Policy and Drive ingestion' },
  { name: 'Salesforce', category: 'CRM', detail: 'Account context and renewal signals' },
  { name: 'Okta SSO', category: 'Identity', detail: 'SCIM and RBAC role mapping' },
  { name: 'Webhooks', category: 'Automation', detail: 'Signed HMAC workflow triggers' },
];

export function LandingPage({
  onOpenAuth,
}: {
  onOpenAuth: (mode: 'login' | 'register' | 'forgot') => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const [activeScenarioId, setActiveScenarioId] = useState<string>('it');
  const [runningDemo, setRunningDemo] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);

  const scenario =
    DEMO_SCENARIOS.find((s) => s.id === activeScenarioId) ?? DEMO_SCENARIOS[0]!;

  const triggerPreviewRun = (id: string) => {
    setActiveScenarioId(id);
    setRunningDemo(true);
    window.setTimeout(() => setRunningDemo(false), 320);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Subtle architectural grid */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="ambient-grid absolute inset-0 opacity-40" />
      </div>

      {/* Floating Transparent Liquid Glass Navigation */}
      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
        <GlassSurface
          variant="elevated"
          refractionEdge
          className="mx-auto flex h-14 max-w-[1340px] items-center justify-between rounded-2xl px-4 sm:px-5"
        >
          <a href="#top" className="focus-visible:outline-none">
            <BrandLogo size="sm" subtitle="Enterprise OS" />
          </a>

          <nav className="hidden items-center gap-6 text-sm font-normal text-[var(--text-muted)] md:flex">
            <a href="#preview" className="transition-colors hover:text-[var(--text-primary)]">
              Workspace
            </a>
            <a href="#departments" className="transition-colors hover:text-[var(--text-primary)]">
              Departments
            </a>
            <a href="#workflow" className="transition-colors hover:text-[var(--text-primary)]">
              Orchestration
            </a>
            <a href="#integrations" className="transition-colors hover:text-[var(--text-primary)]">
              Integrations
            </a>
            <a href="#security" className="transition-colors hover:text-[var(--text-primary)]">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="cursor-pointer px-2 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Sign in
            </button>
            <GlassButton variant="primary" size="sm" onClick={() => onOpenAuth('register')}>
              Launch workspace
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </GlassButton>
          </div>
        </GlassSurface>
      </header>

      <main
        id="top"
        className="relative z-10 mx-auto max-w-[1340px] space-y-12 px-4 pt-6 pb-12 sm:px-6 sm:pt-8"
      >
        {/* Hero + Immediate Product Preview */}
        <section className="space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-3xl text-center"
          >
            <h1 className="text-4xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-[52px] sm:leading-[1.08]">
              One Workspace. Every Department. Powered by AI.
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-muted)]">
              ResolveAI orchestrates specialist agents across IT, HR, Finance, Sales, Operations,
              and Data—verifying every answer against company knowledge with human approval gates.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <GlassButton variant="primary" size="lg" onClick={() => onOpenAuth('register')}>
                Create organization workspace
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </GlassButton>
              <GlassButton
                variant="glass"
                size="lg"
                onClick={() => {
                  document.getElementById('preview')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <Play className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.5} />
                Explore live preview
              </GlassButton>
            </div>
          </motion.div>

          {/* Interactive AI Workspace Preview */}
          <motion.div
            id="preview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          >
            <GlassSurface
              variant="elevated"
              interactive
              refractionEdge
              className="rounded-2xl p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2.5">
                  <Terminal className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.5} />
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Universal AI Workspace
                  </span>
                  <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono-tabular text-xs text-[var(--text-muted)]">
                    Interactive preview
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DEMO_SCENARIOS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => triggerPreviewRun(item.id)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        item.id === activeScenarioId
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
                <div className="enterprise-surface flex flex-col justify-between rounded-xl p-5 lg:col-span-8">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        Prompt · {scenario.department}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-success)]/25 bg-[var(--status-success)]/10 px-2 py-0.5 font-mono-tabular text-xs font-medium text-[var(--status-success)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-success)]" />
                        {scenario.groundedness.toFixed(1)}% verified
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                      {scenario.query}
                    </p>

                    <div className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
                      {runningDemo ? (
                        <div className="space-y-2 py-1">
                          <div className="skeleton-shimmer h-3.5 w-4/5 rounded" />
                          <div className="skeleton-shimmer h-3.5 w-3/5 rounded" />
                        </div>
                      ) : (
                        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                          {scenario.answer}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs">
                    <div className="flex items-center gap-2 font-mono-tabular text-[var(--text-muted)]">
                      <FileCheck2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      <span>{scenario.citation}</span>
                    </div>
                    <GlassButton variant="secondary" size="sm" onClick={() => onOpenAuth('register')}>
                      Try with your docs
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </GlassButton>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-3 lg:col-span-4">
                  <div className="enterprise-surface flex-1 rounded-xl p-4">
                    <div className="text-xs font-medium text-[var(--text-primary)]">
                      Multi-agent execution trace
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {scenario.trace.map((step, idx) => (
                        <div
                          key={step.agent}
                          className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--text-primary)]">
                              {idx + 1}. {step.agent}
                            </div>
                            <div className="truncate text-xs text-[var(--text-muted)]">
                              {step.stage}
                            </div>
                          </div>
                          <span className="font-mono-tabular text-xs text-[var(--status-success)]">
                            {step.ms}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="enterprise-surface rounded-xl p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-primary)]">
                        Human approval gate
                      </span>
                      <span className="font-mono-tabular text-xs text-[var(--status-warning)]">
                        Pending review
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {scenario.proposedAction}
                    </p>
                  </div>
                </div>
              </div>
            </GlassSurface>
          </motion.div>

          {/* Compact 4-Metric Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Specialist agents', value: '10+', sub: 'Department-tuned' },
              { label: 'Groundedness gate', value: '90%+', sub: 'Citation verified' },
              { label: 'Execution graph', value: 'LangGraph', sub: 'Traceable state' },
              { label: 'Approval control', value: 'RBAC', sub: 'Human-in-the-loop' },
            ].map((stat) => (
              <div key={stat.label} className="enterprise-surface rounded-xl p-4">
                <div className="font-mono-tabular text-xl font-medium text-[var(--text-primary)]">
                  {stat.value}
                </div>
                <div className="mt-1 text-xs font-medium text-[var(--text-secondary)]">
                  {stat.label}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{stat.sub}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Product Architecture */}
        <section className="space-y-4">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[var(--accent-primary)]">
              Product architecture
            </div>
            <h2 className="mt-1 text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Built for deterministic enterprise execution
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Database,
                step: '01',
                title: 'Tenant-isolated hybrid RAG',
                desc: 'Index PDFs, CSVs, XLSX, and runbooks into dense and BM25 collections scoped strictly to your organization.',
              },
              {
                icon: Cpu,
                step: '02',
                title: 'LangGraph multi-agent routing',
                desc: 'Master Orchestrator classifies intent and dispatches specialist department agents alongside ML analytics pipelines.',
              },
              {
                icon: ShieldCheck,
                step: '03',
                title: 'Verifier and approval gates',
                desc: 'Every response is scored for citation groundedness first, with high-impact actions gated for manager approval.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="enterprise-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                    </div>
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-medium text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Department-Wise AI Capabilities */}
        <section id="departments" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                Multi-agent workforce
              </div>
              <h2 className="mt-1 text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-3xl">
                Specialist intelligence for every department
              </h2>
            </div>
            <GlassButton variant="secondary" size="sm" onClick={() => onOpenAuth('register')}>
              Configure agents
            </GlassButton>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ENTERPRISE_AGENTS.slice(0, 8).map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.id}
                  className="enterprise-surface flex flex-col rounded-2xl p-5 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {agent.name}
                      </div>
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {agent.roleTag}
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[var(--text-muted)]">
                    {agent.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Multi-Agent Workflow Visualization */}
        <section id="workflow">
          <GlassSurface variant="glass" refractionEdge className="rounded-2xl p-6">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between lg:col-span-5">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
                    <Workflow className="h-4 w-4" strokeWidth={1.5} />
                    Visual workflow orchestration
                  </div>
                  <h2 className="mt-1.5 text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                    Design, branch, and audit autonomous pipelines
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    Build event-driven workflows on a node-based React Flow canvas—combining
                    triggers, AI agents, conditional branches, webhook actions, and mandatory human
                    approvals.
                  </p>

                  <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
                    {[
                      'Draggable glass nodes for Triggers, Agents, Conditions, and Approvals',
                      'Real-time execution telemetry and groundedness scoring per run',
                      'Anomaly-triggered workflows connected to Isolation Forest alerts',
                    ].map((bullet) => (
                      <li key={bullet} className="flex items-center gap-2">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[var(--status-success)]"
                          strokeWidth={1.5}
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5">
                  <GlassButton variant="primary" size="md" onClick={() => onOpenAuth('register')}>
                    Open workflow studio
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </GlassButton>
                </div>
              </div>

              <div className="enterprise-surface flex flex-col justify-between rounded-xl p-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      tag: 'Trigger',
                      title: 'Anomaly alert',
                      sub: 'Z-Score > 2.0 detected',
                    },
                    {
                      tag: 'Agent node',
                      title: 'Data + IT agents',
                      sub: 'Root-cause correlation',
                    },
                    {
                      tag: 'Approval gate',
                      title: 'Manager sign-off',
                      sub: 'RBAC-enforced execution',
                    },
                  ].map((node, i) => (
                    <div
                      key={node.title}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4"
                    >
                      <div className="flex items-center justify-between font-mono-tabular text-xs">
                        <span className="text-[var(--accent-primary)]">{node.tag}</span>
                        <span className="text-[var(--text-muted)]">0{i + 1}</span>
                      </div>
                      <div className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                        {node.title}
                      </div>
                      <div className="mt-1 text-xs text-[var(--text-muted)]">{node.sub}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <BarChart3 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      XGBoost forecasts
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      3-step operational projections
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <GitBranch className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      Conditional routing
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      Threshold-based escalation
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <Layers className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      Live socket stream
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      Sub-second status sync
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                  <span>Pipeline verification gate active</span>
                  <span className="font-mono-tabular text-[var(--status-success)]">
                    Last run: 97.4% grounded
                  </span>
                </div>
              </div>
            </div>
          </GlassSurface>
        </section>

        {/* Integrations */}
        <section id="integrations" className="space-y-4">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[var(--accent-primary)]">Ecosystem</div>
            <h2 className="mt-1 text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Connects cleanly with your enterprise stack
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {INTEGRATIONS.map((item) => (
              <div key={item.name} className="enterprise-surface rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">{item.name}</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                    {item.category}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Security & Privacy */}
        <section id="security">
          <div className="enterprise-surface rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--status-success)]">
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                  Enterprise security and governance
                </div>
                <h2 className="mt-1.5 text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                  Zero-trust tenant isolation by default
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                  Every API route, vector query, dataset file, and WebSocket room is strictly
                  partitioned by tenant ID with JWT and HMAC internal service signing.
                </p>
              </div>
              <GlassButton variant="secondary" size="md" onClick={() => setSecurityModalOpen(true)}>
                Inspect security controls
              </GlassButton>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: 'Tenant isolation',
                  desc: 'Strict tenant partitioning across MongoDB, Redis cache, and Qdrant collections.',
                },
                {
                  title: 'RBAC enforcement',
                  desc: 'Super Admin, Company Admin, Manager, and Employee permissions checked server-side.',
                },
                {
                  title: 'HMAC AI bridge',
                  desc: 'Internal FastAPI AI Engine requests authenticated via cryptographic HMAC signatures.',
                },
                {
                  title: 'Immutable audit trail',
                  desc: 'Every login, document index, approval decision, and RBAC denial is recorded.',
                },
              ].map((sec) => (
                <div
                  key={sec.title}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4"
                >
                  <div className="text-xs font-medium text-[var(--text-primary)]">{sec.title}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">{sec.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section>
          <GlassSurface
            variant="elevated"
            interactive
            refractionEdge
            className="flex flex-col items-center justify-between gap-6 rounded-2xl p-6 text-center sm:flex-row sm:text-left"
          >
            <div>
              <h2 className="text-xl font-medium text-[var(--text-primary)] sm:text-2xl">
                Ready to deploy ResolveAI across your organization
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Provision an isolated company workspace in seconds and seed enterprise sample data.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <GlassButton variant="glass" size="lg" onClick={() => onOpenAuth('login')}>
                Sign in
              </GlassButton>
              <GlassButton variant="primary" size="lg" onClick={() => onOpenAuth('register')}>
                Start free workspace
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </GlassButton>
            </div>
          </GlassSurface>
        </section>
      </main>

      {/* Professional Footer */}
      <footer className="relative z-10 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-[1340px] grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <BrandLogo size="sm" subtitle="Enterprise AI platform" />
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
              Multi-agent intelligence, deterministic workflows, and human-gated enterprise
              automation.
            </p>
          </div>
          <div>
            <div className="text-xs font-medium text-[var(--text-primary)]">Platform</div>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <a href="#preview" className="hover:text-[var(--text-primary)]">
                  AI workspace
                </a>
              </li>
              <li>
                <a href="#departments" className="hover:text-[var(--text-primary)]">
                  Specialist agents
                </a>
              </li>
              <li>
                <a href="#workflow" className="hover:text-[var(--text-primary)]">
                  Workflow builder
                </a>
              </li>
              <li>
                <a href="#integrations" className="hover:text-[var(--text-primary)]">
                  Integrations
                </a>
              </li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-medium text-[var(--text-primary)]">Governance</div>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <a href="#security" className="hover:text-[var(--text-primary)]">
                  Security architecture
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(true)}
                  className="cursor-pointer hover:text-[var(--text-primary)]"
                >
                  Compliance and privacy
                </button>
              </li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-medium text-[var(--text-primary)]">Access</div>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="cursor-pointer hover:text-[var(--text-primary)]"
                >
                  Sign in
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="cursor-pointer hover:text-[var(--text-primary)]"
                >
                  Create workspace
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('forgot')}
                  className="cursor-pointer hover:text-[var(--text-primary)]"
                >
                  Reset password
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[var(--border-hairline)] px-4 py-4 text-center text-xs text-[var(--text-muted)]">
          © {new Date().getFullYear()} ResolveAI Enterprise Operating Platform. All workspace data
          isolated per tenant.
        </div>
      </footer>

      <GlassModal
        open={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        title="ResolveAI Security & Privacy Architecture"
        subtitle="Built-in safeguards across API, vector storage, and AI orchestration"
      >
        <div className="space-y-4 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="font-medium text-[var(--text-primary)]">
              1. Multi-tenant data isolation
            </div>
            <p className="mt-1 text-[var(--text-muted)]">
              All MongoDB records, Redis cache entries, uploaded CSV/PDF documents, and Qdrant
              vector chunks are keyed by authenticated tenant ID.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="font-medium text-[var(--text-primary)]">
              2. Groundedness and human approval gates
            </div>
            <p className="mt-1 text-[var(--text-muted)]">
              Responses below your organization&apos;s accuracy threshold are flagged as
              insufficient evidence. Proposed write actions require explicit Manager or Admin review.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="font-medium text-[var(--text-primary)]">
              3. Cryptographic transport and auditability
            </div>
            <p className="mt-1 text-[var(--text-muted)]">
              JWT bearer sessions with refresh rotation, HMAC-authenticated FastAPI calls, Helmet
              security headers, and immutable audit logs.
            </p>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
