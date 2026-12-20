import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

export interface CacheClient {
  readonly mode: 'redis' | 'memory';
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  close(): Promise<void>;
}

class MemoryCacheClient implements CacheClient {
  readonly mode = 'memory' as const;
  private store = new Map<string, { value: string; expiresAt: number }>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.store.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  async close(): Promise<void> {
    this.store.clear();
  }
}

class RedisCacheClient implements CacheClient {
  readonly mode = 'redis' as const;
  private client: Redis;

  constructor(url: string) {
    this.client = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
    });
    this.client.on('error', (err: Error) => {
      logger.warn({ err }, 'Redis client warning');
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        await this.client.del(...keys);
      }
    } while (cursor !== '0');
  }

  async close(): Promise<void> {
    await this.client.quit();
  }
}

let activeCache: CacheClient = new MemoryCacheClient();

export async function initCache(): Promise<CacheClient> {
  if (!env.REDIS_URL) {
    logger.info('REDIS_URL not configured; using in-memory L1 cache');
    activeCache = new MemoryCacheClient();
    return activeCache;
  }

  try {
    const redis = new RedisCacheClient(env.REDIS_URL);
    await redis.connect();
    logger.info('Connected to Redis cache');
    activeCache = redis;
  } catch (err) {
    logger.warn({ err }, 'Redis connection failed; falling back to in-memory cache');
    activeCache = new MemoryCacheClient();
  }
  return activeCache;
}

export function getCache(): CacheClient {
  return activeCache;
}
