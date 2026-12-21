import type { AgentId, Department, UserRole } from '@resolveai/shared-types';

const DEPARTMENT_LABELS: Record<Department, string> = {
  it: 'IT & Infra',
  hr: 'Human Resources',
  data: 'Data & BI',
  finance: 'Finance',
  sales: 'Sales',
  support: 'Customer Support',
  engineering: 'Engineering',
  operations: 'Operations',
  general: 'General',
};

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  company_admin: 'Company Admin',
  manager: 'Manager',
  employee: 'Employee',
  demo_visitor: 'Demo Visitor',
};

const AGENT_LABELS: Record<string, string> = {
  master_agent: 'Master AI Agent',
  it_agent: 'IT Support Agent',
  hr_agent: 'HR Agent',
  data_agent: 'Data Analyst Agent',
  verifier_agent: 'Verifier Gate',
  finance_agent: 'Finance Agent',
  sales_agent: 'Sales Agent',
  support_agent: 'Customer Support Agent',
  coding_agent: 'Engineering Agent',
  research_agent: 'Marketing & Research Agent',
  operations_agent: 'Operations Agent',
  marketing_agent: 'Marketing Agent',
  legal_agent: 'Legal Assistant Agent',
};

export function formatDepartment(dept: string): string {
  return DEPARTMENT_LABELS[dept as Department] ?? dept;
}

export function formatRole(role: string): string {
  return ROLE_LABELS[role as UserRole] ?? role.replace(/_/g, ' ');
}

export function formatAgent(agentId?: string): string {
  if (!agentId) return 'Master AI Agent';
  return AGENT_LABELS[agentId as AgentId] ?? agentId.replace(/_/g, ' ');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}
