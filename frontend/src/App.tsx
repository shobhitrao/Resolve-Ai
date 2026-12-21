import { useEffect, useState } from 'react';
import type { Department } from '@resolveai/shared-types';
import { AuthProvider, useAuth } from './app/AuthContext';
import { ThemeProvider } from './app/ThemeContext';
import { AppShell, type NavRoute, type NotificationItem } from './components/AppShell';
import { BrandLogo } from './components/ui/BrandLogo';
import { AppErrorBoundary, NotFoundState } from './components/ui/States';
import { AdminPage } from './features/admin/AdminPage';
import { AgentsPage } from './features/agents/AgentsPage';
import { AnalyticsPage } from './features/analytics/AnalyticsPage';
import { ApprovalsPage } from './features/approvals/ApprovalsPage';
import { AuditLogsPage } from './features/audit/AuditLogsPage';
import { AuthPage, type AuthMode } from './features/auth/AuthPage';
import { DocumentsPage } from './features/documents/DocumentsPage';
import { IntegrationsPage } from './features/integrations/IntegrationsPage';
import { KnowledgePage } from './features/knowledge/KnowledgePage';
import { LandingPage } from './features/landing/LandingPage';
import { OverviewPage } from './features/overview/OverviewPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { TasksPage } from './features/tasks/TasksPage';
import { TeamPage } from './features/team/TeamPage';
import { WorkflowsPage } from './features/workflows/WorkflowsPage';
import { WorkspacePage } from './features/workspace/WorkspacePage';
import { api } from './lib/api';

function AuthenticatedApp() {
  const { user, isDemo, loading, socket, startDemoSession, logout } = useAuth();
  const [unauthView, setUnauthView] = useState<'landing' | AuthMode>('landing');
  const [demoBooting, setDemoBooting] = useState(() => window.location.pathname === '/demo');
  const [demoError, setDemoError] = useState<string | null>(null);
  const [route, setRoute] = useState<NavRoute>('overview');
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [workspaceSeedAgent, setWorkspaceSeedAgent] = useState<string | undefined>(undefined);
  const [workspaceSeedDept, setWorkspaceSeedDept] = useState<Department | undefined>(undefined);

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
    setDemoError(null);
    void startDemoSession()
      .then(() => {
        window.history.replaceState(null, '', '/');
        setRoute('overview');
      })
      .catch((err) => {
        setDemoError(err instanceof Error ? err.message : 'Unable to start demo session');
      })
      .finally(() => setDemoBooting(false));
  }, [loading, user]);

  useEffect(() => {
    if (!user) return;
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

  const handleLaunchDemo = async () => {
    setDemoError(null);
    setDemoBooting(true);
    try {
      await startDemoSession();
      setRoute('overview');
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to start demo session');
    } finally {
      setDemoBooting(false);
    }
  };

  if (!user) {
    if (unauthView === 'landing') {
      return (
        <LandingPage
          onOpenAuth={(mode) => setUnauthView(mode)}
          onStartDemo={() => void handleLaunchDemo()}
          demoError={demoError}
        />
      );
    }
    return (
      <AuthPage
        key={unauthView}
        initialMode={unauthView}
        onBackToLanding={() => setUnauthView('landing')}
        onStartDemo={() => void handleLaunchDemo()}
      />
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
        setUnauthView('landing');
      }}
      onCreateAccountFromDemo={() => {
        logout();
        setUnauthView('register');
      }}
    >
      {renderRoute()}
    </AppShell>
  );
}

export function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}
