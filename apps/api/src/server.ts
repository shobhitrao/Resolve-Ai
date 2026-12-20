import http from 'node:http';
import { createApp } from './app.js';
import { initCache } from './config/cache.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { initDataStore } from './db/store.js';
import { closeSocketServer, initSocketServer } from './sockets/socketServer.js';

async function bootstrap(): Promise<void> {
  await initDataStore();
  const cache = await initCache();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, cacheMode: cache.mode, nodeEnv: env.NODE_ENV },
      'ResolveAI API Gateway listening',
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down ResolveAI API Gateway');
    await closeSocketServer();
    await cache.close();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
