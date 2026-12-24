import crypto from 'node:crypto';
import type {
  AnomalyReportDTO,
  ClassifyProblemDTO,
  SolveQueryResponseDTO,
} from '@resolveai/shared-types';
import { env } from '../config/env.js';

export function signAiPayload(body: string | Buffer = ''): { timestamp: string; signature: string } {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const hmac = crypto.createHmac('sha256', env.AI_INTERNAL_SECRET);
  hmac.update(`${timestamp}.`);
  hmac.update(body);
  return { timestamp, signature: hmac.digest('hex') };
}

async function postSignedJson<T>(path: string, payload: Record<string, unknown>, timeoutMs = 15000): Promise<T> {
  const body = JSON.stringify(payload);
  const { timestamp, signature } = signAiPayload(body);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.AI_ENGINE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-ResolveAI-Timestamp': timestamp,
        'X-ResolveAI-Signature': signature,
      },
      body,
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`AI Engine ${path} failed (${res.status}): ${errText}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAiEngineHealth(): Promise<{
  reachable: boolean;
  details: Record<string, unknown> | null;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${env.AI_ENGINE_URL}/health`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { reachable: false, details: null };
    const details = (await res.json()) as Record<string, unknown>;
    return { reachable: true, details };
  } catch {
    return { reachable: false, details: null };
  }
}

export async function fetchAiAgentRegistry(): Promise<Record<string, unknown> | null> {
  try {
    const { timestamp, signature } = signAiPayload('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${env.AI_ENGINE_URL}/api/v1/agents/registry`, {
      headers: {
        'X-ResolveAI-Timestamp': timestamp,
        'X-ResolveAI-Signature': signature,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function solveQueryWithAiEngine(input: {
  companyId: string;
  query: string;
  department: string;
  accuracyThreshold: number;
}): Promise<SolveQueryResponseDTO> {
  return postSignedJson<SolveQueryResponseDTO>(
    '/api/v1/agents/solve',
    {
      company_id: input.companyId,
      query: input.query,
      department: input.department,
      accuracy_threshold: input.accuracyThreshold,
    },
    30000,
  );
}

export async function ingestDocumentToAiEngine(input: {
  companyId: string;
  docId: string;
  department: string;
  filename: string;
  mimeType: string;
  fileBuffer: Buffer;
}): Promise<{ chunkCount: number; datasetPersisted: boolean }> {
  const boundary = `----ResolveAIBoundary${crypto.randomBytes(12).toString('hex')}`;
  const parts: Buffer[] = [];
  const pushField = (name: string, value: string) => {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
        'utf-8',
      ),
    );
  };

  pushField('company_id', input.companyId);
  pushField('doc_id', input.docId);
  pushField('department', input.department);

  const safeFilename = input.filename.replace(/["\r\n]/g, '_');
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${safeFilename}"\r\nContent-Type: ${input.mimeType}\r\n\r\n`,
      'utf-8',
    ),
  );
  parts.push(input.fileBuffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf-8'));

  const bodyBytes = Buffer.concat(parts);
  const { timestamp, signature } = signAiPayload(bodyBytes);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);

  try {
    const res = await fetch(`${env.AI_ENGINE_URL}/api/v1/rag/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'X-ResolveAI-Timestamp': timestamp,
        'X-ResolveAI-Signature': signature,
      },
      body: bodyBytes,
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`AI Engine ingest failed (${res.status}): ${errText}`);
    }
    return (await res.json()) as { chunkCount: number; datasetPersisted: boolean };
  } finally {
    clearTimeout(timer);
  }
}

export async function storeVerifiedMemory(input: {
  companyId: string;
  memoryId: string;
  query: string;
  resolution: string;
  department: string;
  groundednessScore: number;
}): Promise<void> {
  await postSignedJson('/api/v1/memory/store', {
    company_id: input.companyId,
    memory_id: input.memoryId,
    query: input.query,
    resolution: input.resolution,
    department: input.department,
    groundedness_score: input.groundednessScore,
  });
}

export async function classifyProblemWithAiEngine(text: string): Promise<ClassifyProblemDTO> {
  return postSignedJson<ClassifyProblemDTO>('/api/v1/ml/classify', { text });
}

export async function getAnomaliesFromAiEngine(input: {
  companyId: string;
  metricName?: string;
  datasetName?: string;
  values?: number[];
  labels?: string[];
}): Promise<AnomalyReportDTO> {
  return postSignedJson<AnomalyReportDTO>('/api/v1/ml/anomalies', {
    company_id: input.companyId,
    metric_name: input.metricName ?? 'revenue',
    dataset_name: input.datasetName,
    values: input.values,
    labels: input.labels,
  });
}
