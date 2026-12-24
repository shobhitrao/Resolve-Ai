import { Suspense, lazy, useEffect, useState } from 'react';
import type { Department } from '@resolveai/shared-types';
import { AuthProvider, useAuth } from './app/AuthContext';
import { GuestAuthProvider } from './app/GuestAuthContext';
import { ThemeProvider } from './app/ThemeContext';
import { AppShell, type NavRoute, type NotificationItem } from './components/AppShell';
import { LoginModal } from './components/auth/LoginModal';
import { BrandLogo } from './components/ui/BrandLogo';
import { AppErrorBoundary, LoadingSkeleton, NotFoundState } from './components/ui/States';
import { api } from './lib/api';

const AdminPage = lazy(() =>
  import('./features/admin/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const AgentsPage = lazy(() =>
  import('./features/agents/AgentsPage').then((m) => ({ default: m.AgentsPage })),
);
const AnalyticsPage = lazy(() =>
  import('./features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const ApprovalsPage = lazy(() =>
  import('./features/approvals/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })),
);
const AuditLogsPage = lazy(() =>
  import('./features/audit/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
const DocumentsPage = lazy(() =>
  import('./features/documents/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
);
const IntegrationsPage = lazy(() =>
  import('./features/integrations/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })),
);
const KnowledgePage = lazy(() =>
  import('./features/knowledge/KnowledgePage').then((m) => ({ default: m.KnowledgePage })),
);
const OverviewPage = lazy(() =>
  import('./features/overview/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const ProfilePage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const TasksPage = lazy(() =>
  import('./features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })),
);
const TeamPage = lazy(() =>
  import('./features/team/TeamPage').then((m) => ({ default: m.TeamPage })),
);
const WorkflowsPage = lazy(() =>
  import('./features/workflows/WorkflowsPage').then((m) => ({ default: m.WorkflowsPage })),
);
const WorkspacePage = lazy(() =>
  import('./features/workspace/WorkspacePage').then((m) => ({ default: m.WorkspacePage })),
);

const ROUTE_STORAGE_KEY = 'resolveai_active_route';
const VALID_ROUTES = new Set<NavRoute>([
  'overview',
  'workspace',
  'agents',
  'tasks',
  'approvals',
  'workflows',
  'knowledge',
  'documents',
  'analytics',
  'integrations',
  'team',
  'audit',
  'admin',
  'settings',
  'profile',
]);

function getInitialRoute(): NavRoute {
  const saved = sessionStorage.getItem(ROUTE_STORAGE_KEY) as NavRoute | null;
  return saved && VALID_ROUTES.has(saved) ? saved : 'overview';
}

function AuthenticatedApp() {
  const { user, isDemo, loading, socket, startDemoSession, logout } = useAuth();
  const [demoBooting, setDemoBooting] = useState(() => window.location.pathname === '/demo');
  const [route, setRouteState] = useState<NavRoute>(getInitialRoute);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [workspaceSeedAgent, setWorkspaceSeedAgent] = useState<string | undefined>(undefined);
  const [workspaceSeedDept, setWorkspaceSeedDept] = useState<Department | undefined>(undefined);

  const setRoute = (next: NavRoute) => {
    sessionStorage.setItem(ROUTE_STORAGE_KEY, next);
    setRouteState(next);
  };

  useEffect(() => {
    if (loading) return;
    if (window.location.pathname !== '/demo') return;

    if (user) {
      window.history.replaceState(null, '', '/');
      setRoute('overview');
      setDemoBooting(false);
      return;
    }

    setDemoBooting(true);
    void startDemoSession()
      .then(() => {
        window.history.replaceState(null, '', '/');
        setRoute('overview');
      })
      .catch(() => {})
      .finally(() => setDemoBooting(false));
  }, [loading, user]);

  useEffect(() => {
    void api
      .getOverview()
      .then((d) => setPendingApprovals(d.metrics.pendingApprovals))
      .catch(() => {});
  }, [user, refreshKey]);

  useEffect(() => {
    if (!socket) return;

    const pushNotification = (title: string, detail: string, targetRoute?: NavRoute) => {
      setNotifications((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          detail,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          route: targetRoute,
        },
        ...prev.slice(0, 9),
      ]);
    };

    const onApprovalCreated = (payload: { title?: string }) => {
      setRefreshKey((k) => k + 1);
      pushNotification('Approval requested', payload?.title ?? 'New action awaiting review', 'approvals');
    };
    const onApprovalReviewed = (payload: { title?: string; status?: string }) => {
      setRefreshKey((k) => k + 1);
      pushNotification(
        `Action ${payload?.status ?? 'reviewed'}`,
        payload?.title ?? 'Approval queue updated',
        'approvals',
      );
    };
    const onTaskCreated = (payload: { title?: string }) => {
      setRefreshKey((k) => k + 1);
      pushNotification('Task created', payload?.title ?? 'New operational task', 'tasks');
    };
    const onDocIndexed = (payload: { filename?: string }) => {
      pushNotification('Document indexed', payload?.filename ?? 'Knowledge base updated', 'documents');
    };

    socket.on('approval:created', onApprovalCreated);
    socket.on('approval:reviewed', onApprovalReviewed);
    socket.on('task:created', onTaskCreated);
    socket.on('document:indexed', onDocIndexed);

    return () => {
      socket.off('approval:created', onApprovalCreated);
      socket.off('approval:reviewed', onApprovalReviewed);
      socket.off('task:created', onTaskCreated);
      socket.off('document:indexed', onDocIndexed);
    };
  }, [socket]);

  if (loading || demoBooting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)] text-[var(--text-muted)]">
        <BrandLogo
          size="lg"
          subtitle={
            demoBooting ? 'Preparing ResolveAI Demo Workspace...' : 'Initializing enterprise workspace...'
          }
        />
      </div>
    );
  }

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  const launchAgentInWorkspace = (agentId: string, department: Department) => {
    setWorkspaceSeedAgent(agentId);
    setWorkspaceSeedDept(department);
    setRoute('workspace');
  };

  const renderRoute = () => {
    switch (route) {
      case 'overview':
        return (
          <OverviewPage
            key={`overview-${refreshKey}`}
            onNavigate={setRoute}
            onPendingCountChange={setPendingApprovals}
          />
        );
      case 'workspace':
        return (
          <WorkspacePage
            initialAgentId={workspaceSeedAgent}
            initialDepartment={workspaceSeedDept}
            onNavigate={setRoute}
            onDataMutated={triggerRefresh}
          />
        );
      case 'agents':
        return <AgentsPage onLaunchInWorkspace={launchAgentInWorkspace} />;
      case 'tasks':
        return <TasksPage onDataMutated={triggerRefresh} />;
      case 'approvals':
        return <ApprovalsPage onDataMutated={triggerRefresh} />;
      case 'workflows':
        return <WorkflowsPage onDataMutated={triggerRefresh} />;
      case 'knowledge':
        return <KnowledgePage onNavigate={setRoute} />;
      case 'documents':
        return <DocumentsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'integrations':
        return <IntegrationsPage onNavigate={setRoute} />;
      case 'team':
        return <TeamPage />;
      case 'audit':
        return <AuditLogsPage />;
      case 'admin':
        return <AdminPage />;
      case 'settings':
        return <SettingsPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <NotFoundState onBack={() => setRoute('overview')} />;
    }
  };

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      pendingApprovalsCount={pendingApprovals}
      notifications={notifications}
      onClearNotifications={() => setNotifications([])}
      isDemo={isDemo}
      onExitDemo={() => {
        logout();
        setRoute('overview');
      }}
      onCreateAccountFromDemo={() => {
        logout();
        setRoute('overview');
      }}
    >
      <Suspense fallback={<LoadingSkeleton rows={5} />}>{renderRoute()}</Suspense>
      <LoginModal />
    </AppShell>
  );
}

export function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <GuestAuthProvider>
            <AuthenticatedApp />
          </GuestAuthProvider>
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}
