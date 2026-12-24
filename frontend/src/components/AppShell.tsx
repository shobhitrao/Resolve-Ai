import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  Blocks,
  Bot,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  Database,
  FileText,
  GitBranch,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  ScrollText,
  Settings,
  ShieldCheck,
  Sun,
  Terminal,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '@resolveai/shared-types';
import { useAuth } from '../app/AuthContext';
import { useRequireAuth } from '../app/GuestAuthContext';
import { useTheme } from '../app/ThemeContext';
import { formatDepartment, formatRole } from '../lib/formatters';
import { BrandLogo } from './ui/BrandLogo';
import { GlassModal } from './ui/GlassModal';

export type NavRoute =
  | 'overview'
  | 'workspace'
  | 'agents'
  | 'tasks'
  | 'approvals'
  | 'workflows'
  | 'knowledge'
  | 'documents'
  | 'analytics'
  | 'integrations'
  | 'team'
  | 'audit'
  | 'admin'
  | 'settings'
  | 'profile';

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  route?: NavRoute;
}

interface NavItem {
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
  group: 'core' | 'build' | 'governance';
  roles?: UserRole[];
}

const ROUTE_META: Record<NavRoute, { title: string; subtitle: string }> = {
  overview: { title: 'Enterprise Dashboard', subtitle: 'Operations, agents & automation metrics' },
  workspace: { title: 'Universal AI Workspace', subtitle: 'Multi-agent problem solving with verified citations' },
  agents: { title: 'AI Agent Workforce', subtitle: 'Manage specialist department agents & controls' },
  tasks: { title: 'Task Manager', subtitle: 'Cross-department operational task tracking' },
  approvals: { title: 'Approval Center', subtitle: 'Human-in-the-loop execution governance' },
  workflows: { title: 'Workflow Builder', subtitle: 'Visual multi-agent node orchestration studio' },
  knowledge: { title: 'Knowledge Base', subtitle: 'Hybrid RAG index & semantic retrieval' },
  documents: { title: 'Document Management', subtitle: 'Upload, inspect & govern workspace files' },
  analytics: { title: 'Business Analytics', subtitle: 'Isolation Forest anomalies, XGBoost & ML routing' },
  integrations: { title: 'Integrations', subtitle: 'Enterprise webhooks & ecosystem connectors' },
  team: { title: 'Team Management', subtitle: 'Directory, provisioning & role assignment' },
  audit: { title: 'Audit Logs', subtitle: 'Immutable security & compliance trail' },
  admin: { title: 'Admin Panel', subtitle: 'AI Engine health, thresholds & tenant diagnostics' },
  settings: { title: 'Organization Settings', subtitle: 'Workspace configuration & glass preferences' },
  profile: { title: 'User Profile', subtitle: 'Account identity, role permissions & shortcuts' },
};

export function AppShell({
  activeRoute,
  onNavigate,
  pendingApprovalsCount,
  notifications = [],
  onClearNotifications,
  isDemo = false,
  onExitDemo,
  onCreateAccountFromDemo,
  children,
}: {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  pendingApprovalsCount: number;
  notifications?: NotificationItem[];
  onClearNotifications?: () => void;
  isDemo?: boolean;
  onExitDemo?: () => void;
  onCreateAccountFromDemo?: () => void;
  children: React.ReactNode;
}) {
  const { user, company, socketConnected, logout } = useAuth();
  const { isGuest, openAuthModal } = useRequireAuth();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const notifRef = useRef<HTMLDivElement>(null);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: Activity, group: 'core' },
    { id: 'workspace', label: 'AI Workspace', icon: Terminal, group: 'core' },
    { id: 'agents', label: 'AI Agents', icon: Bot, group: 'core' },
    { id: 'tasks', label: 'Task Manager', icon: ListTodo, group: 'core' },
    {
      id: 'approvals',
      label: 'Approval Center',
      icon: CheckSquare,
      badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
      group: 'core',
    },
    { id: 'workflows', label: 'Workflow Builder', icon: GitBranch, group: 'build' },
    { id: 'knowledge', label: 'Knowledge Base', icon: Database, group: 'build' },
    { id: 'documents', label: 'Documents', icon: FileText, group: 'build' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'build' },
    { id: 'integrations', label: 'Integrations', icon: Blocks, group: 'build' },
    {
      id: 'team',
      label: 'Team',
      icon: Users,
      group: 'governance',
      roles: ['super_admin', 'company_admin', 'manager'],
    },
    {
      id: 'audit',
      label: 'Audit Logs',
      icon: ScrollText,
      group: 'governance',
      roles: ['super_admin', 'company_admin', 'manager'],
    },
    { id: 'admin', label: 'Admin Panel', icon: ShieldCheck, group: 'governance' },
    { id: 'settings', label: 'Org Settings', icon: Settings, group: 'governance' },
    { id: 'profile', label: 'Profile', icon: UserCircle, group: 'governance' },
  ];

  const visibleNavItems = navItems.filter(
    (item) => !item.roles || (user?.role && item.roles.includes(user.role)),
  );

  // Ctrl+K / Cmd+K quick navigation palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [notifOpen]);

  const groups: Array<{ key: NavItem['group']; label: string }> = [
    { key: 'core', label: 'Workspace' },
    { key: 'build', label: 'Intelligence & Flows' },
    { key: 'governance', label: 'Organization' },
  ];

  const renderSidebarContent = (isCompact: boolean) => (
    <div className="glass-surface-elevated glass-refraction-edge flex h-full flex-col rounded-2xl p-3">
      {/* Pinned Sidebar Header */}
      <div className="shrink-0">
        <div
          className={`flex items-center ${
            isCompact ? 'justify-center' : 'justify-between'
          } border-b border-[var(--border-hairline)] pb-3`}
        >
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="cursor-pointer text-left focus-visible:outline-none"
          >
            <BrandLogo
              size="sm"
              showWordmark={!isCompact}
              subtitle={!isCompact ? (company?.name ?? 'ResolveAI Preview') : undefined}
            />
          </button>

          {!isCompact && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)] lg:flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="mx-auto mt-2 hidden h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)] lg:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Independently Scrollable Navigation List */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 pr-1">
        <nav className="space-y-5" aria-label="Primary navigation">
          {groups.map((grp) => {
            const items = visibleNavItems.filter((i) => i.group === grp.key);
            if (items.length === 0) return null;
            return (
              <div key={grp.key}>
                {!isCompact && (
                  <div className="mb-1.5 px-2.5 text-xs font-medium text-[var(--text-muted)]">
                    {grp.label}
                  </div>
                )}
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeRoute === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={isCompact ? item.label : undefined}
                        onClick={() => {
                          onNavigate(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`relative flex h-9 w-full cursor-pointer items-center ${
                          isCompact ? 'justify-center px-0' : 'justify-between px-2.5'
                        } rounded-xl text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/40 ${
                          isActive
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-nav-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-primary)]/14"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[var(--accent-primary)]' : ''
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          {!isCompact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!isCompact && typeof item.badge === 'number' && (
                          <span className="relative z-10 rounded-md bg-[var(--status-warning)]/18 px-1.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--status-warning)]">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Pinned Sidebar Footer */}
      <div className="mt-2 shrink-0 space-y-2 border-t border-[var(--border-hairline)] pt-3">
        {!isCompact && (
          <div className="flex items-center justify-between px-2 text-[11px]">
            <span className="text-[var(--text-muted)]">Realtime stream</span>
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[var(--text-secondary)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isGuest
                    ? 'bg-[var(--accent-primary)]'
                    : socketConnected
                      ? 'bg-[var(--status-success)]'
                      : 'bg-[var(--text-muted)]'
                }`}
              />
              {isGuest ? 'Preview' : socketConnected ? 'Live' : 'Connecting'}
            </span>
          </div>
        )}

        <div
          className={`flex items-center ${
            isCompact ? 'justify-center' : 'justify-between'
          } rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-2`}
        >
          {!isCompact && (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="min-w-0 cursor-pointer text-left focus-visible:outline-none"
            >
              <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                {user?.name ?? 'Guest Visitor'}
              </div>
              <div className="truncate text-[11px] text-[var(--text-muted)]">
                {user
                  ? `${formatRole(user.role)} · ${formatDepartment(user.department)}`
                  : 'Preview Mode · Read-only'}
              </div>
            </button>
          )}
          {isGuest ? (
            <button
              type="button"
              onClick={() => openAuthModal('login', 'Sign in to access your workspace and save your work.')}
              title="Sign in"
              aria-label="Sign in"
              className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none"
            >
              {isCompact ? 'In' : 'Sign In'}
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--status-error)] focus-visible:outline-none"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.6} />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const filteredCmdItems = visibleNavItems.filter(
    (item) =>
      item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()) ||
      ROUTE_META[item.id].subtitle.toLowerCase().includes(cmdQuery.trim().toLowerCase()),
  );

  const meta = ROUTE_META[activeRoute];

  return (
    <div className="relative flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Subtle Ambient Grid */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="ambient-grid absolute inset-0 opacity-45" />
      </div>

      {/* Floating Collapsible Glass Sidebar (Desktop) */}
      <motion.aside
        animate={{ width: collapsed ? 84 : 264 }}
        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
        className="sticky top-0 z-30 hidden h-screen shrink-0 p-3 pr-0 lg:block"
      >
        {renderSidebarContent(collapsed)}
      </motion.aside>

      {/* Mobile Glass Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative z-10 h-full w-72 p-3"
            >
              {renderSidebarContent(false)}
            </motion.div>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="Close navigation menu"
              className="flex-1 bg-black/55 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col p-3 lg:p-3">
        {/* Floating Liquid Glass Topbar */}
        <header className="glass-surface sticky top-3 z-20 flex h-14 items-center justify-between gap-3 rounded-2xl px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)] sm:text-base">
                {meta.title}
              </h1>
              <p className="hidden truncate text-[11px] text-[var(--text-muted)] sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isGuest && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/12 px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                  Preview Mode
                </span>
                <button
                  type="button"
                  onClick={() =>
                    openAuthModal(
                      'login',
                      'Sign in to your ResolveAI workspace to unlock all actions.',
                    )
                  }
                  className="h-8 cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openAuthModal(
                      'register',
                      'Create a free workspace to upload documents and run live AI agents.',
                    )
                  }
                  className="hidden h-8 cursor-pointer items-center rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)] sm:inline-flex"
                >
                  Sign Up
                </button>
              </div>
            )}

            {!isGuest && isDemo && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/12 px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                  Demo Mode
                </span>
                {onCreateAccountFromDemo && (
                  <button
                    type="button"
                    onClick={onCreateAccountFromDemo}
                    className="hidden h-8 cursor-pointer items-center rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)] sm:inline-flex"
                  >
                    Create Account
                  </button>
                )}
                {onExitDemo && (
                  <button
                    type="button"
                    onClick={onExitDemo}
                    className="h-8 cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    Exit Demo
                  </button>
                )}
              </div>
            )}

            {/* Quick Command Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden h-8 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:inline-flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Quick jump</span>
              <kbd className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[10px]">
                ⌘K
              </kbd>
            </button>

            {/* Threshold indicator */}
            <span className="hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] xl:inline-flex xl:items-center xl:gap-1.5">
              Gate{' '}
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {company?.accuracyThreshold ?? 90}%
              </span>
            </span>

            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)]"
              >
                <Bell className="h-4 w-4" />
                {(notifications.length > 0 || pendingApprovalsCount > 0) && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="glass-surface-elevated absolute right-0 z-40 mt-2 w-80 rounded-2xl p-4"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Workspace Alerts
                      </span>
                      {notifications.length > 0 && onClearNotifications && (
                        <button
                          type="button"
                          onClick={onClearNotifications}
                          className="cursor-pointer text-[11px] text-[var(--accent-primary)] hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                      {pendingApprovalsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('approvals');
                            setNotifOpen(false);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--status-warning)]/25 bg-[var(--status-warning)]/10 p-2.5 text-left text-xs"
                        >
                          <span className="font-medium text-[var(--text-primary)]">
                            {pendingApprovalsCount} pending approval{pendingApprovalsCount > 1 ? 's' : ''}
                          </span>
                          <span className="text-[11px] text-[var(--status-warning)]">Review →</span>
                        </button>
                      )}

                      {notifications.length === 0 && pendingApprovalsCount === 0 ? (
                        <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                          All caught up. Live events appear here.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (n.route) onNavigate(n.route);
                              setNotifOpen(false);
                            }}
                            className="block w-full cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-primary)]">
                              <span className="truncate">{n.title}</span>
                              <span className="shrink-0 font-mono-tabular text-[10px] text-[var(--text-muted)]">
                                {n.time}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                              {n.detail}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-muted)] transition-colors hover:bg-[var(--border-hairline)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Clean Page Canvas */}
        <main
          key={activeRoute}
          className="animate-page-enter mx-auto w-full max-w-[1440px] flex-1 pt-4 pb-8"
        >
          {children}
        </main>
      </div>

      {/* Command Palette Modal */}
      <GlassModal
        open={cmdOpen}
        onClose={() => {
          setCmdOpen(false);
          setCmdQuery('');
        }}
        title="Quick Navigation"
        subtitle="Jump directly to any ResolveAI workspace module"
        maxWidth="max-w-lg"
      >
        <input
          type="text"
          autoFocus
          value={cmdQuery}
          onChange={(e) => setCmdQuery(e.target.value)}
          placeholder="Search pages (e.g. Workflows, Agents, Audit Logs)..."
          className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
        />
        <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
          {filteredCmdItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setCmdOpen(false);
                  setCmdQuery('');
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--border-hairline)]"
              >
                <div className="flex items-center gap-3">
                  <Icon className="h-4 w-4 text-[var(--accent-primary)]" />
                  <div>
                    <div className="text-xs font-medium text-[var(--text-primary)]">{item.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {ROUTE_META[item.id].subtitle}
                    </div>
                  </div>
                </div>
                {activeRoute === item.id && (
                  <span className="text-[11px] font-medium text-[var(--accent-primary)]">Active</span>
                )}
              </button>
            );
          })}
        </div>
      </GlassModal>
    </div>
  );
}
