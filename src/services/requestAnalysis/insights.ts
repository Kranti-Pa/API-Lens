import { formatSpokenDuration } from '@/utils/format';
import { endpointKey, isFailed } from '@/utils/request';
import type { CapturedRequest, Preferences } from '@/types/capture';

export type InsightSeverity = 'error' | 'warning' | 'info';

export interface Insight {
  id: string;
  severity: InsightSeverity;
  title: string;
  explanation: string;
  requestId: string | null;
  endpoint: string;
  startedAt: number;
}

const STATUS_EXPLANATIONS: Record<number, { title: string; explanation: string }> = {
  400: {
    title: '400 Bad Request',
    explanation: '400 Bad Request – The server rejected the request as invalid.',
  },
  401: {
    title: '401 Unauthorized',
    explanation: '401 Unauthorized – The request may require valid authentication credentials.',
  },
  403: {
    title: '403 Forbidden',
    explanation: '403 Forbidden – The server understood the request and refused it.',
  },
  404: {
    title: '404 Not Found',
    explanation: '404 Not Found – The endpoint does not exist or has moved.',
  },
  408: {
    title: '408 Request Timeout',
    explanation: '408 Request Timeout – The server timed out waiting for the request.',
  },
  409: {
    title: '409 Conflict',
    explanation: '409 Conflict – The request conflicts with the current state of the resource.',
  },
  422: {
    title: '422 Unprocessable Content',
    explanation: '422 Unprocessable Content – The server could not process the request body.',
  },
  429: {
    title: '429 Too Many Requests',
    explanation: '429 Too Many Requests – The client is sending requests faster than the server allows.',
  },
  500: {
    title: '500 Internal Server Error',
    explanation: '500 Internal Server Error – The server returned an unexpected error.',
  },
  502: {
    title: '502 Bad Gateway',
    explanation: '502 Bad Gateway – A server upstream returned an invalid response.',
  },
  503: {
    title: '503 Service Unavailable',
    explanation: '503 Service Unavailable – The server is temporarily unable to handle the request.',
  },
  504: {
    title: '504 Gateway Timeout',
    explanation: '504 Gateway Timeout – An upstream server did not respond in time.',
  },
};

function statusInsight(request: CapturedRequest): Insight | null {
  if (request.pending || request.status === null || request.status < 400) return null;
  const known = STATUS_EXPLANATIONS[request.status];
  const title = known?.title ?? `${request.status} Error`;
  const explanation =
    known?.explanation ??
    (request.status >= 500
      ? `${request.status} Server Error – The server failed while handling this request.`
      : `${request.status} Client Error – The server rejected this request.`);
  return {
    id: `status:${request.id}`,
    severity: request.status >= 500 ? 'error' : 'warning',
    title,
    explanation,
    requestId: request.id,
    endpoint: endpointKey(request),
    startedAt: request.startedAt,
  };
}

function transportInsight(request: CapturedRequest): Insight | null {
  if (request.pending) return null;
  if (request.errorKind === 'none' && request.status !== 0 && request.status !== null) return null;
  if (request.errorKind === 'none' && request.status !== 0) return null;

  if (request.errorKind === 'abort') {
    return {
      id: `abort:${request.id}`,
      severity: 'warning',
      title: 'Request aborted',
      explanation: 'The request was aborted before a response arrived.',
      requestId: request.id,
      endpoint: endpointKey(request),
      startedAt: request.startedAt,
    };
  }
  if (request.errorKind === 'timeout' || request.status === 408) {
    return {
      id: `timeout:${request.id}`,
      severity: 'warning',
      title: 'Request timed out',
      explanation: 'The request timed out before a response arrived.',
      requestId: request.id,
      endpoint: endpointKey(request),
      startedAt: request.startedAt,
    };
  }
  if (request.status === 0 && request.detail?.includes('Opaque')) {
    return {
      id: `opaque:${request.id}`,
      severity: 'info',
      title: 'Opaque response',
      explanation: 'The browser hid the status and body for this cross-origin request.',
      requestId: request.id,
      endpoint: endpointKey(request),
      startedAt: request.startedAt,
    };
  }
  if (request.errorKind === 'network' || request.status === 0 || request.status === null) {
    return {
      id: `network:${request.id}`,
      severity: 'error',
      title: 'Network error',
      explanation: request.detail ?? 'The request failed before a response arrived.',
      requestId: request.id,
      endpoint: endpointKey(request),
      startedAt: request.startedAt,
    };
  }
  return null;
}

function slowInsight(request: CapturedRequest, threshold: number): Insight | null {
  if (request.pending || request.durationMs < threshold) return null;
  return {
    id: `slow:${request.id}`,
    severity: 'warning',
    title: 'Slow API',
    explanation: `Slow API – This request took ${formatSpokenDuration(request.durationMs)}.`,
    requestId: request.id,
    endpoint: endpointKey(request),
    startedAt: request.startedAt,
  };
}

function repeatedInsights(requests: CapturedRequest[], preferences: Preferences): Insight[] {
  const groups = new Map<string, CapturedRequest[]>();
  for (const request of requests) {
    if (request.pending) continue;
    const key = endpointKey(request);
    const list = groups.get(key) ?? [];
    list.push(request);
    groups.set(key, list);
  }

  const insights: Insight[] = [];
  for (const [key, list] of groups) {
    const sorted = list.slice().sort((a, b) => a.startedAt - b.startedAt);
    let best: CapturedRequest[] = [];
    for (let start = 0; start < sorted.length; start += 1) {
      const cluster = [sorted[start]];
      for (let next = start + 1; next < sorted.length; next += 1) {
        if (sorted[next].startedAt - sorted[start].startedAt <= preferences.repeatWindowMs) cluster.push(sorted[next]);
        else break;
      }
      if (cluster.length > best.length) best = cluster;
    }
    if (best.length < preferences.repeatMinCount) continue;
    const latest = best[best.length - 1];
    const seconds = Math.max(1, Math.round(preferences.repeatWindowMs / 1000));
    insights.push({
      id: `repeat:${key}`,
      severity: 'info',
      title: 'Repeated API call',
      explanation: `Repeated API call – ${key} was requested ${best.length} times within ${seconds} seconds. This may be an optimization opportunity, not necessarily a bug.`,
      requestId: latest.id,
      endpoint: key,
      startedAt: latest.startedAt,
    });
  }
  return insights;
}

const SEVERITY_RANK: Record<InsightSeverity, number> = { error: 0, warning: 1, info: 2 };

export function detectInsights(requests: CapturedRequest[], preferences: Preferences): Insight[] {
  const insights: Insight[] = [];
  for (const request of requests) {
    const transport = transportInsight(request);
    if (transport) insights.push(transport);
    else {
      const status = statusInsight(request);
      if (status) insights.push(status);
    }
    const slow = slowInsight(request, preferences.slowThresholdMs);
    if (slow) insights.push(slow);
    if (isFailed(request) && request.status === 0 && request.detail?.includes('Opaque')) {
      // Opaque responses are informational and already recorded above.
    }
  }
  insights.push(...repeatedInsights(requests, preferences));
  return insights
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.startedAt - a.startedAt)
    .slice(0, 100);
}
