import { PAGE_CHANNEL } from '@/services/requestCapture/constants';
import type {
  BodyPreview,
  CapturedRequest,
  ErrorKind,
  HeaderPair,
  ResourceType,
} from '@/types/capture';

const ERROR_KINDS = new Set<ErrorKind>(['none', 'network', 'abort', 'timeout']);
const RESOURCE_TYPES = new Set<ResourceType>(['fetch', 'xhr']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function stringField(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function parseBody(value: unknown): BodyPreview | null {
  if (!isRecord(value) || typeof value.kind !== 'string') return null;
  if (value.kind === 'empty') return { kind: 'empty' };
  if (value.kind === 'text' || value.kind === 'json') {
    if (typeof value.text !== 'string') return null;
    return {
      kind: value.kind,
      text: value.text.slice(0, 65_536),
      truncated: Boolean(value.truncated),
    };
  }
  if (value.kind === 'unavailable') {
    return {
      kind: 'unavailable',
      reason: typeof value.reason === 'string' ? value.reason.slice(0, 300) : 'Not available',
    };
  }
  return null;
}

function parseHeaders(value: unknown): HeaderPair[] {
  if (!Array.isArray(value)) return [];
  const headers: HeaderPair[] = [];
  for (const item of value.slice(0, 40)) {
    if (!isRecord(item) || typeof item.name !== 'string' || typeof item.value !== 'string') continue;
    headers.push({ name: item.name.slice(0, 80), value: item.value.slice(0, 500) });
  }
  return headers;
}

function parseRequest(value: unknown): CapturedRequest | null {
  if (!isRecord(value)) return null;
  const id = stringField(value.id, 80);
  const url = stringField(value.url, 4000);
  const method = stringField(value.method, 16);
  const resourceType = value.resourceType;
  const errorKind = value.errorKind;
  const requestBody = parseBody(value.requestBody);
  const responseBody = parseBody(value.responseBody);
  if (!id || !url || !method || !requestBody || !responseBody) return null;
  if (!RESOURCE_TYPES.has(resourceType as ResourceType)) return null;
  if (!ERROR_KINDS.has(errorKind as ErrorKind)) return null;
  if (!/^[A-Za-z0-9-]{1,16}$/.test(method)) return null;
  if (typeof value.startedAt !== 'number' || typeof value.durationMs !== 'number') return null;

  const status =
    value.status === null
      ? null
      : typeof value.status === 'number' && Number.isFinite(value.status)
        ? Math.max(0, Math.min(999, Math.round(value.status)))
        : null;

  const names = Array.isArray(value.redactedHeaderNames)
    ? value.redactedHeaderNames
        .filter((name): name is string => typeof name === 'string')
        .slice(0, 20)
        .map((name) => name.slice(0, 80))
    : [];

  return {
    id,
    url,
    method: method.toUpperCase(),
    status,
    pending: value.pending === true,
    ok:
      value.pending !== true &&
      (errorKind as ErrorKind) === 'none' &&
      status !== null &&
      status >= 200 &&
      status < 300,
    errorKind: errorKind as ErrorKind,
    detail: typeof value.detail === 'string' ? value.detail.slice(0, 300) : null,
    startedAt: value.startedAt,
    durationMs: Math.max(0, Math.round(value.durationMs)),
    resourceType: resourceType as ResourceType,
    requestHeaders: parseHeaders(value.requestHeaders),
    responseHeaders: parseHeaders(value.responseHeaders),
    requestBody,
    responseBody,
    redactedHeaderNames: names,
  };
}

export function parseCapturedMessage(
  input: unknown,
): { nonce: string; request: CapturedRequest } | null {
  if (!isRecord(input)) return null;
  if (input.channel !== PAGE_CHANNEL || input.kind !== 'captured') return null;
  const nonce = stringField(input.nonce, 80);
  const request = parseRequest(input.request);
  if (!nonce || !request) return null;
  return { nonce, request };
}
