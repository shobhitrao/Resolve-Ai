import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@resolveai/shared-types';
import { env } from '../config/env.js';
import { getStore } from '../db/store.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export interface AccessTokenPayload {
  sub: string;
  companyId: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: AccessTokenPayload;
  tenantId?: string;
}

export const asyncHandler =
  (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    void fn(req as AuthenticatedRequest, res, next).catch(next);
  };

export async function authenticateJwt(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(unauthorized('Missing or invalid Authorization header'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as AccessTokenPayload;
    if (!decoded.sub || !decoded.companyId || !decoded.role) {
      next(unauthorized('Malformed authentication token'));
      return;
    }

    const user = await getStore().findUserById(decoded.sub, decoded.companyId);
    if (!user || !user.isActive) {
      next(unauthorized('User account is inactive or unavailable'));
      return;
    }

    req.auth = { ...decoded, role: user.role };
    req.tenantId = decoded.companyId;
    next();
  } catch {
    next(unauthorized('Access token expired or invalid'));
  }
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.auth || !req.tenantId) {
      next(unauthorized());
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      await getStore().createAuditLog({
        companyId: req.tenantId,
        actorUserId: req.auth.sub,
        actorRole: req.auth.role,
        action: 'rbac.access_denied',
        resourceType: 'auth',
        status: 'denied',
        ipAddress: req.ip,
        metadata: { path: req.originalUrl, requiredRoles: allowedRoles },
      });
      next(forbidden(`Requires one of roles: ${allowedRoles.join(', ')}`));
      return;
    }

    next();
  };
}
