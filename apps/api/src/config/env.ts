import crypto from 'node:crypto';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const KNOWN_INSECURE_SECRETS = new Set([
  'resolveai_dev_access_secret_change_in_production_32chars',
  'resolveai_dev_refresh_secret_change_in_production_32chars',
  'resolveai_internal_hmac_secret_change_in_production',
  'replace-with-32-plus-char-random-access-secret',
  'replace-with-32-plus-char-random-refresh-secret',
  'replace-with-shared-32-char-internal-hmac-secret',
  'changeme',
  'change-me',
  'secret',
  'default',
  'dev-secret',
]);

function isInsecureSecret(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (trimmed.length < 32) return true;
  const lower = trimmed.toLowerCase();
  if (KNOWN_INSECURE_SECRETS.has(lower)) return true;
  return (
    lower.includes('change_in_production') ||
    lower.includes('replace-with-') ||
    lower.includes('replace_with_')
  );
}

const rawSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4100),
  CORS_ORIGIN: z.string().default('http://localhost:5180'),
  MONGODB_URI: z.string().optional().default(''),
  REDIS_URL: z.string().optional().default(''),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  AI_ENGINE_URL: z.string().url().default('http://127.0.0.1:8010'),
  AI_INTERNAL_SECRET: z.string().optional(),
});

const parsed = rawSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

if (raw.NODE_ENV === 'production') {
  const errors: string[] = [];

  if (isInsecureSecret(raw.JWT_ACCESS_SECRET)) {
    errors.push('JWT_ACCESS_SECRET must be set to a strong non-default secret (>= 32 chars)');
  }
  if (isInsecureSecret(raw.JWT_REFRESH_SECRET)) {
    errors.push('JWT_REFRESH_SECRET must be set to a strong non-default secret (>= 32 chars)');
  }
  if (
    raw.JWT_ACCESS_SECRET &&
    raw.JWT_REFRESH_SECRET &&
    raw.JWT_ACCESS_SECRET.trim() === raw.JWT_REFRESH_SECRET.trim()
  ) {
    errors.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production');
  }
  if (isInsecureSecret(raw.AI_INTERNAL_SECRET)) {
    errors.push('AI_INTERNAL_SECRET must be set to a strong non-default secret (>= 32 chars)');
  }

  if (errors.length > 0) {
    console.error('Production security configuration error:', errors.join('; '));
    process.exit(1);
  }
}

function resolveNonProdSecret(value: string | undefined, name: string): string {
  const trimmed = value?.trim();
  if (trimmed && trimmed.length >= 16) {
    return trimmed;
  }
  if (raw.NODE_ENV === 'development') {
    console.warn(
      `[security] ${name} is not configured in .env; generating an ephemeral process-local secret for development.`,
    );
  }
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  ...raw,
  JWT_ACCESS_SECRET:
    raw.NODE_ENV === 'production'
      ? raw.JWT_ACCESS_SECRET!.trim()
      : resolveNonProdSecret(raw.JWT_ACCESS_SECRET, 'JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET:
    raw.NODE_ENV === 'production'
      ? raw.JWT_REFRESH_SECRET!.trim()
      : resolveNonProdSecret(raw.JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET'),
  AI_INTERNAL_SECRET:
    raw.NODE_ENV === 'production'
      ? raw.AI_INTERNAL_SECRET!.trim()
      : resolveNonProdSecret(raw.AI_INTERNAL_SECRET, 'AI_INTERNAL_SECRET'),
};
