import { Router } from 'express';
import { z } from 'zod';
import { getStore } from '../../db/store.js';
import { authenticateJwt, asyncHandler } from '../../middleware/auth.js';
import { unauthorized } from '../../utils/errors.js';
import {
  loginUser,
  logoutSession,
  refreshAuthSession,
  registerWorkspace,
  startDemoSession,
} from './auth.service.js';

const registerSchema = z.object({
  companyName: z.string().min(2).max(80),
  industry: z.string().min(2).max(60).optional(),
  adminName: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export const authRouter = Router();

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const session = await registerWorkspace({ ...body, ipAddress: req.ip });
    res.status(201).json({ success: true, data: session });
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const session = await loginUser({ ...body, ipAddress: req.ip });
    res.status(200).json({ success: true, data: session });
  }),
);

authRouter.post(
  '/demo',
  asyncHandler(async (req, res) => {
    const session = await startDemoSession(req.ip);
    res.status(200).json({ success: true, data: session });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokens = await refreshAuthSession(refreshToken);
    res.status(200).json({ success: true, data: { tokens } });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (refreshToken) {
      await logoutSession(refreshToken, req.ip);
    }
    res.status(200).json({ success: true, data: { loggedOut: true } });
  }),
);

authRouter.get(
  '/me',
  authenticateJwt,
  asyncHandler(async (req, res) => {
    if (!req.auth || !req.tenantId) throw unauthorized();
    const store = getStore();
    const [user, company] = await Promise.all([
      store.findUserById(req.auth.sub, req.tenantId),
      store.findCompanyById(req.tenantId),
    ]);
    if (!user || !company) throw unauthorized('Session no longer valid');

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          companyId: user.companyId,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          isActive: user.isActive,
          isDemo: user.role === 'demo_visitor',
          createdAt: user.createdAt,
        },
        company: { ...company, isDemo: user.role === 'demo_visitor' },
      },
    });
  }),
);
