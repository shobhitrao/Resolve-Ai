import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { AccessTokenPayload } from '../middleware/auth.js';

let ioInstance: Server | null = null;

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      next(new Error('Unauthorized socket connection'));
      return;
    }

    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
      socket.data.auth = payload;
      next();
    } catch {
      next(new Error('Invalid or expired socket token'));
    }
  });

  io.on('connection', (socket) => {
    const auth = socket.data.auth as AccessTokenPayload | undefined;
    if (!auth) {
      socket.disconnect(true);
      return;
    }

    const room = `company:${auth.companyId}`;
    void socket.join(room);
    logger.debug({ userId: auth.sub, companyId: auth.companyId }, 'Socket connected');

    socket.emit('workspace:connected', {
      companyId: auth.companyId,
      connectedAt: new Date().toISOString(),
    });
  });

  ioInstance = io;
  return io;
}

export function emitCompanyEvent(companyId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`company:${companyId}`).emit(event, payload);
}

export async function closeSocketServer(): Promise<void> {
  if (!ioInstance) return;
  await ioInstance.close();
  ioInstance = null;
}
