import type { CapturedRequest } from '@/types/capture';

export function isSuccess(request: CapturedRequest): boolean {
  return (
    !request.pending &&
    request.errorKind === 'none' &&
    request.status !== null &&
    request.status >= 200 &&
    request.status < 300
  );
}

export function isFailed(request: CapturedRequest): boolean {
  if (request.pending) return false;
  if (request.errorKind !== 'none') return true;
  if (request.status === null || request.status === 0 || request.status >= 400) return true;
  return false;
}

export type StatusTone = 'pending' | 'network' | '2xx' | '3xx' | '4xx' | '5xx';

export function statusTone(request: CapturedRequest): StatusTone {
  if (request.pending) return 'pending';
  if (request.errorKind !== 'none' || request.status === null || request.status === 0) return 'network';
  if (request.status < 300) return '2xx';
  if (request.status < 400) return '3xx';
  if (request.status < 500) return '4xx';
  return '5xx';
}

export function requestPath(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}` || '/';
  } catch {
    return url;
  }
}

export function endpointKey(request: Pick<CapturedRequest, 'method' | 'url'>): string {
  return `${request.method} ${requestPath(request.url)}`;
}

export function endpointLabel(url: string, method: string): string {
  return `${method} ${requestPath(url)}`;
}

export function errorSummary(request: CapturedRequest): string | null {
  if (request.pending) return null;
  if (request.errorKind === 'abort') return 'Request was aborted';
  if (request.errorKind === 'timeout') return 'Request timed out';
  if (request.errorKind === 'network') return request.detail ?? 'Network error';
  if (request.status !== null && request.status >= 400) return `HTTP ${request.status}`;
  if (request.status === 0) return 'Network error';
  return null;
}
