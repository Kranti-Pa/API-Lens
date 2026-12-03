import { MAX_REQUESTS_PER_TAB, RECENT_LIMIT } from '@/services/requestCapture/constants';
import { betterBody } from '@/services/requestCapture/body';
import { isFailed, isSuccess, requestPath } from '@/utils/request';
import type {
  CapturedRequest,
  PopupSnapshot,
  RecentRequest,
  RequestStats,
  TabSession,
} from '@/types/capture';

export function emptyStats(): RequestStats {
  return { total: 0, success: 0, failed: 0, averageMs: null };
}

export function summarize(requests: CapturedRequest[]): RequestStats {
  if (requests.length === 0) return emptyStats();
  let success = 0;
  let failed = 0;
  let durationTotal = 0;
  let completed = 0;
  for (const request of requests) {
    if (request.pending) continue;
    completed += 1;
    if (isSuccess(request)) success += 1;
    if (isFailed(request)) failed += 1;
    durationTotal += request.durationMs;
  }
  return {
    total: requests.length,
    success,
    failed,
    averageMs: completed ? Math.round(durationTotal / completed) : null,
  };
}

export function mergeRequest(
  existing: CapturedRequest | undefined,
  incoming: CapturedRequest,
): CapturedRequest {
  if (!existing) return incoming;
  if (!existing.pending && incoming.pending) return existing;
  return {
    ...existing,
    ...incoming,
    requestHeaders: incoming.requestHeaders.length ? incoming.requestHeaders : existing.requestHeaders,
    responseHeaders: incoming.responseHeaders.length
      ? incoming.responseHeaders
      : existing.responseHeaders,
    redactedHeaderNames: Array.from(
      new Set([...existing.redactedHeaderNames, ...incoming.redactedHeaderNames]),
    ),
    requestBody: betterBody(existing.requestBody, incoming.requestBody),
    responseBody: betterBody(existing.responseBody, incoming.responseBody),
    detail: incoming.detail ?? existing.detail,
    durationMs: Math.max(existing.durationMs, incoming.durationMs),
  };
}

export function upsertRequest(
  requests: CapturedRequest[],
  incoming: CapturedRequest,
  limit = MAX_REQUESTS_PER_TAB,
): CapturedRequest[] {
  const index = requests.findIndex((request) => request.id === incoming.id);
  const next = requests.slice();
  if (index === -1) next.push(incoming);
  else next[index] = mergeRequest(next[index], incoming);
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function createSession(tabId: number, pageUrl: string, nonce: string): TabSession {
  return { tabId, pageUrl, monitoring: true, stopReason: null, stopMessage: null, requests: [], nonce };
}

export function recentRequests(requests: CapturedRequest[], limit = RECENT_LIMIT): RecentRequest[] {
  return requests.slice(-limit).reverse().map((request) => ({
    id: request.id,
    method: request.method,
    url: request.url,
    path: requestPath(request.url),
    status: request.status,
    errorKind: request.errorKind,
    durationMs: request.durationMs,
    startedAt: request.startedAt,
    resourceType: request.resourceType,
    redacted: request.redactedHeaderNames.length > 0,
    pending: request.pending,
  }));
}

export function toSnapshot(input: {
  tabId: number;
  url: string;
  supported: boolean;
  unsupportedReason: string | null;
  session: TabSession | null;
  captureBodies: boolean;
  domain: string;
}): PopupSnapshot {
  return {
    tabId: input.tabId,
    url: input.url,
    domain: input.domain,
    supported: input.supported,
    unsupportedReason: input.unsupportedReason,
    monitoring: input.session?.monitoring ?? false,
    stopReason: input.session?.stopReason ?? null,
    stopMessage: input.session?.stopMessage ?? null,
    stats: summarize(input.session?.requests ?? []),
    recent: recentRequests(input.session?.requests ?? []),
    captureBodies: input.captureBodies,
  };
}
