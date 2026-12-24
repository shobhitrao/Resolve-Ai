import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { getCache } from '../config/cache.js';
import { MemoryDataStore, setStoreForTests } from '../db/store.js';

const app = createApp();

describe('ResolveAI Core API — Auth, Multi-Tenancy, RBAC & HITL Approvals', () => {
  let store: MemoryDataStore;

  beforeEach(async () => {
    store = new MemoryDataStore();
    setStoreForTests(store);
    await getCache().delByPrefix('overview:');
  });

  async function registerCompany(companyName: string, email: string) {
    const res = await request(app).post('/api/v1/auth/register').send({
      companyName,
      industry: 'SaaS',
      adminName: `${companyName} Admin`,
      email,
      password: 'StrongPassword123!',
    });
    expect(res.status).toBe(201);
    return res.body.data;
  }

  it('registers workspace, rotates refresh token, and blocks refresh token reuse', async () => {
    const session = await registerCompany('Acme Corp', 'admin@acme.test');
    expect(session.user.role).toBe('company_admin');
    expect(session.company.slug).toBe('acme-corp');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${session.tokens.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.company.id).toBe(session.company.id);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: session.tokens.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.tokens.accessToken).toBeTruthy();

    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: session.tokens.refreshToken });
    expect(replayRes.status).toBe(401);
  });

  it('enforces strict multi-tenant data isolation between companies', async () => {
    const acme = await registerCompany('Acme Corp', 'admin@acme.test');
    const globex = await registerCompany('Globex Inc', 'admin@globex.test');

    const acmeTaskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${acme.tokens.accessToken}`)
      .send({
        title: 'Investigate Acme ERP sync error',
        description: 'ERP sync failed with HTTP 502 for batch 49',
        department: 'it',
        priority: 'high',
        requiresApproval: true,
        actionType: 'create_ticket',
      });
    expect(acmeTaskRes.status).toBe(201);
    const acmeTaskId = acmeTaskRes.body.data.task.id;
    const acmeApprovalId = acmeTaskRes.body.data.approval.id;

    // Globex must NOT see Acme tasks, approvals, or modify them
    const globexTasks = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${globex.tokens.accessToken}`);
    expect(globexTasks.status).toBe(200);
    expect(globexTasks.body.data.some((t: any) => t.id === acmeTaskId)).toBe(false);

    const crossTenantPatch = await request(app)
      .patch(`/api/v1/tasks/${acmeTaskId}`)
      .set('Authorization', `Bearer ${globex.tokens.accessToken}`)
      .send({ status: 'completed' });
    expect(crossTenantPatch.status).toBe(404);

    const crossTenantApprove = await request(app)
      .post(`/api/v1/approvals/${acmeApprovalId}/review`)
      .set('Authorization', `Bearer ${globex.tokens.accessToken}`)
      .send({ decision: 'approved' });
    expect(crossTenantApprove.status).toBe(404);
  });

  it('enforces RBAC on approvals, user creation, and audit logs', async () => {
    const acme = await registerCompany('Acme Corp', 'admin@acme.test');

    // Admin creates an employee
    const createEmp = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${acme.tokens.accessToken}`)
      .send({
        name: 'Riya Sharma',
        email: 'riya@acme.test',
        password: 'EmployeePass123!',
        role: 'employee',
        department: 'hr',
      });
    expect(createEmp.status).toBe(201);

    const empLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'riya@acme.test', password: 'EmployeePass123!' });
    expect(empLogin.status).toBe(200);
    const empToken = empLogin.body.data.tokens.accessToken;

    // Employee creates a task requiring approval
    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Update remote leave carryover policy',
        description: 'HR Agent proposed policy addendum for Q1 2027',
        department: 'hr',
        priority: 'medium',
        requiresApproval: true,
        actionType: 'assign_task',
      });
    expect(taskRes.status).toBe(201);
    const approvalId = taskRes.body.data.approval.id;

    // Employee CANNOT approve their own or any HITL action or view audit logs
    const empApprove = await request(app)
      .post(`/api/v1/approvals/${approvalId}/review`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ decision: 'approved' });
    expect(empApprove.status).toBe(403);

    const empAudits = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${empToken}`);
    expect(empAudits.status).toBe(403);

    // Company Admin CAN approve, and Audit Log captures both denial and approval
    const adminApprove = await request(app)
      .post(`/api/v1/approvals/${approvalId}/review`)
      .set('Authorization', `Bearer ${acme.tokens.accessToken}`)
      .send({ decision: 'approved', reviewNote: 'Verified against HR handbook' });
    expect(adminApprove.status).toBe(200);
    expect(adminApprove.body.data.status).toBe('approved');

    const adminAudits = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${acme.tokens.accessToken}`);
    expect(adminAudits.status).toBe(200);
    const actions = adminAudits.body.data.map((a: any) => a.action);
    expect(actions).toContain('rbac.access_denied');
    expect(actions).toContain('approval.approved');
  });

  it('enforces RBAC and tenant isolation on workflows and supports logout revocation', async () => {
    const acme = await registerCompany('Acme Workflows', 'wf@acme.test');
    const globex = await registerCompany('Globex Workflows', 'wf@globex.test');

    // Starter workflows seeded on registration
    const initialAcmeWfs = await request(app)
      .get('/api/v1/workflows')
      .set('Authorization', `Bearer ${acme.tokens.accessToken}`);
    expect(initialAcmeWfs.status).toBe(200);
    expect(initialAcmeWfs.body.data.length).toBe(2);

    const wfRes = await request(app)
      .post('/api/v1/workflows')
      .set('Authorization', `Bearer ${acme.tokens.accessToken}`)
      .send({
        name: 'Daily VPN anomaly digest',
        triggerType: 'schedule',
        department: 'it',
        promptTemplate: 'Summarize WireGuard VPN latency spikes and recommend MTU fixes.',
        requiresApproval: true,
      });
    expect(wfRes.status).toBe(201);

    // Globex only sees its own 2 seeded workflows, never Acme's custom workflow
    const globexList = await request(app)
      .get('/api/v1/workflows')
      .set('Authorization', `Bearer ${globex.tokens.accessToken}`);
    expect(globexList.status).toBe(200);
    expect(globexList.body.data.some((w: any) => w.id === wfRes.body.data.id)).toBe(false);

    // Logout revokes refresh token
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: acme.tokens.refreshToken });
    expect(logoutRes.status).toBe(200);

    const postLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: acme.tokens.refreshToken });
    expect(postLogoutRefresh.status).toBe(401);
  });

  it('provisions isolated ephemeral demo sessions and blocks admin/user access', async () => {
    const realCompany = await registerCompany('Real Private Org', 'ceo@private.test');

    const demo1Res = await request(app).post('/api/v1/auth/demo');
    expect(demo1Res.status).toBe(200);
    const demo1 = demo1Res.body.data;
    expect(demo1.user.role).toBe('demo_visitor');
    expect(demo1.user.isDemo).toBe(true);
    expect(demo1.company.isDemo).toBe(true);

    const demo2Res = await request(app).post('/api/v1/auth/demo');
    expect(demo2Res.status).toBe(200);
    const demo2 = demo2Res.body.data;
    expect(demo2.company.id).not.toBe(demo1.company.id);

    // Demo overview has realistic seeded metrics
    const overviewRes = await request(app)
      .get('/api/v1/overview')
      .set('Authorization', `Bearer ${demo1.tokens.accessToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.metrics.totalTasks).toBeGreaterThanOrEqual(4);
    expect(overviewRes.body.data.metrics.pendingApprovals).toBeGreaterThanOrEqual(2);

    // Demo visitor can create a task in their own sandbox, isolated from demo2 & realCompany
    const createdTaskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${demo1.tokens.accessToken}`)
      .send({
        title: 'Recruiter sandbox test task',
        description: 'Testing isolated demo task creation.',
        department: 'it',
        priority: 'medium',
        requiresApproval: false,
      });
    expect(createdTaskRes.status).toBe(201);

    const demo2Tasks = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${demo2.tokens.accessToken}`);
    expect(demo2Tasks.status).toBe(200);
    expect(demo2Tasks.body.data.some((t: any) => t.title === 'Recruiter sandbox test task')).toBe(false);

    const realTasks = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${realCompany.tokens.accessToken}`);
    expect(realTasks.body.data.some((t: any) => t.title === 'Recruiter sandbox test task')).toBe(false);

    // Demo visitor is strictly blocked from real users, audit logs, and admin mutations
    const usersBlocked = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${demo1.tokens.accessToken}`);
    expect(usersBlocked.status).toBe(403);

    const auditBlocked = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${demo1.tokens.accessToken}`);
    expect(auditBlocked.status).toBe(403);

    const companyBlocked = await request(app)
      .patch('/api/v1/company')
      .set('Authorization', `Bearer ${demo1.tokens.accessToken}`)
      .send({ accuracyThreshold: 70 });
    expect(companyBlocked.status).toBe(403);

    // Demo visitor gets a valid response (simulated when AI Engine is offline, or grounded/guarded when online)
    const solveRes = await request(app)
      .post('/api/v1/workspace/solve')
      .set('Authorization', `Bearer ${demo1.tokens.accessToken}`)
      .send({ query: 'Check WireGuard MTU settings', department: 'it' });
    expect(solveRes.status).toBe(200);
    expect(['demo_simulator', 'verifier_guard', 'extractive_grounded']).toContain(
      solveRes.body.data.provider,
    );
  });
});
