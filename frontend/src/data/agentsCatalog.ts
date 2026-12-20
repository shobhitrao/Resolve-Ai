import type { AgentId, Department } from '@resolveai/shared-types';
import {
  BarChart3,
  Bot,
  Briefcase,
  Code2,
  Cpu,
  Headphones,
  Megaphone,
  Scale,
  Server,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import type React from 'react';

export interface AgentProfile {
  id: string;
  backendAgentId: AgentId;
  name: string;
  shortName: string;
  department: Department;
  roleTag: string;
  description: string;
  capabilities: string[];
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accentColor: string;
  isCoreOrchestrator?: boolean;
  isExtendedClientRole?: boolean;
}

export const ENTERPRISE_AGENTS: AgentProfile[] = [
  {
    id: 'master_agent',
    backendAgentId: 'master_agent',
    name: 'Master AI Agent',
    shortName: 'Master Orchestrator',
    department: 'general',
    roleTag: 'Orchestration & Routing',
    description:
      'Coordinates multi-department reasoning, dispatches specialist agents, and enforces citation verification gates.',
    capabilities: [
      'Intent & department classification',
      'Multi-agent graph orchestration',
      'Groundedness threshold enforcement',
    ],
    icon: Cpu,
    accentColor: '#588BFF',
    isCoreOrchestrator: true,
  },
  {
    id: 'hr_agent',
    backendAgentId: 'hr_agent',
    name: 'HR Agent',
    shortName: 'HR Policy',
    department: 'hr',
    roleTag: 'People & Policy',
    description:
      'Resolves leave policies, onboarding checklists, compensation bands, and employee handbook compliance questions.',
    capabilities: ['Leave & PTO calculations', 'Policy citation retrieval', 'Onboarding task drafting'],
    icon: Users,
    accentColor: '#9270FF',
  },
  {
    id: 'finance_agent',
    backendAgentId: 'finance_agent',
    name: 'Finance Agent',
    shortName: 'Finance & Margin',
    department: 'finance',
    roleTag: 'FP&A & Controls',
    description:
      'Audits expense policies, procurement approvals, budget variance, and revenue reconciliation workflows.',
    capabilities: ['Variance & margin checks', 'Expense policy verification', 'Approval payload drafting'],
    icon: Briefcase,
    accentColor: '#34D399',
  },
  {
    id: 'it_agent',
    backendAgentId: 'it_agent',
    name: 'IT Support Agent',
    shortName: 'IT & Infra',
    department: 'it',
    roleTag: 'Infrastructure & SRE',
    description:
      'Diagnoses VPN/WireGuard timeouts, gateway errors, IAM provisioning, and production runbook remediation.',
    capabilities: ['Runbook root-cause lookup', 'Incident ticket drafting', 'Config & MTU diagnostics'],
    icon: Server,
    accentColor: '#588BFF',
  },
  {
    id: 'marketing_agent',
    backendAgentId: 'research_agent',
    name: 'Marketing Agent',
    shortName: 'Marketing',
    department: 'general',
    roleTag: 'Campaigns & Positioning',
    description:
      'Analyzes campaign attribution, competitive positioning briefs, and brand messaging backed by approved docs.',
    capabilities: ['Campaign brief synthesis', 'Market intelligence RAG', 'Launch checklist automation'],
    icon: Megaphone,
    accentColor: '#9270FF',
    isExtendedClientRole: true,
  },
  {
    id: 'sales_agent',
    backendAgentId: 'sales_agent',
    name: 'Sales Agent',
    shortName: 'Sales Ops',
    department: 'sales',
    roleTag: 'Revenue & Pipeline',
    description:
      'Tracks pipeline velocity, enterprise security questionnaires, pricing tiers, and renewal risk signals.',
    capabilities: ['RFP & security response', 'Pipeline conversion analysis', 'Account follow-up actions'],
    icon: TrendingUp,
    accentColor: '#34D399',
  },
  {
    id: 'operations_agent',
    backendAgentId: 'operations_agent',
    name: 'Operations Agent',
    shortName: 'Operations',
    department: 'operations',
    roleTag: 'SOP & Logistics',
    description:
      'Automates cross-team SOP execution, vendor SLAs, incident escalation chains, and recurring audits.',
    capabilities: ['SLA compliance checks', 'Cross-team task routing', 'Workflow trigger automation'],
    icon: Bot,
    accentColor: '#FBBF24',
  },
  {
    id: 'data_agent',
    backendAgentId: 'data_agent',
    name: 'Data Analyst Agent',
    shortName: 'Data Analyst',
    department: 'data',
    roleTag: 'ML & Forecasting',
    description:
      'Executes statistical diagnostics on CSV/XLSX datasets, detects anomalies, and forecasts operational KPIs.',
    capabilities: ['CSV/XLSX statistical audit', 'Isolation Forest anomalies', 'XGBoost series forecasting'],
    icon: BarChart3,
    accentColor: '#588BFF',
  },
  {
    id: 'legal_agent',
    backendAgentId: 'verifier_agent',
    name: 'Legal Assistant Agent',
    shortName: 'Legal & Compliance',
    department: 'general',
    roleTag: 'Contracts & Risk',
    description:
      'Cross-checks DPA clauses, vendor compliance terms, and policy adherence against verified workspace repositories.',
    capabilities: ['Clause & policy verification', 'Compliance risk flagging', 'Audit trail attestation'],
    icon: Scale,
    accentColor: '#FBBF24',
    isExtendedClientRole: true,
  },
  {
    id: 'support_agent',
    backendAgentId: 'support_agent',
    name: 'Customer Support Agent',
    shortName: 'Customer Support',
    department: 'support',
    roleTag: 'Tier 2 Escalations',
    description:
      'Synthesizes verified troubleshooting steps from runbooks and prepares customer-ready resolution drafts.',
    capabilities: ['Ticket triage & routing', 'Verified resolution drafts', 'Escalation handoff'],
    icon: Headphones,
    accentColor: '#588BFF',
  },
  {
    id: 'coding_agent',
    backendAgentId: 'coding_agent',
    name: 'Engineering Agent',
    shortName: 'Engineering',
    department: 'engineering',
    roleTag: 'Code & Systems',
    description:
      'Assists engineering teams with service architecture, deployment runbooks, and incident post-mortems.',
    capabilities: ['Architecture Q&A', 'Runbook patch proposals', 'Release impact review'],
    icon: Code2,
    accentColor: '#9270FF',
  },
  {
    id: 'verifier_agent',
    backendAgentId: 'verifier_agent',
    name: 'Verifier Gate',
    shortName: 'Verifier',
    department: 'general',
    roleTag: 'Zero-Hallucination Gate',
    description:
      'Scores every candidate response against retrieved source chunks before returning or queuing actions.',
    capabilities: ['Citation groundedness scoring', 'Confidence threshold gating', 'Hallucination blocking'],
    icon: ShieldCheck,
    accentColor: '#34D399',
    isCoreOrchestrator: true,
  },
];
