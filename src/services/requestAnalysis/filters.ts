import { requestPath, statusTone } from '@/utils/request';
import { isFailed, isSuccess } from '@/utils/request';
import type { CapturedRequest } from '@/types/capture';

export type RequestSort = 'newest' | 'oldest' | 'slowest' | 'fastest' | 'status-desc' | 'status-asc';

export interface RequestQuery {
  search: string;
  method: string;
  status: 'all' | '2xx' | '3xx' | '4xx' | '5xx' | 'network';
  resourceType: 'all' | 'fetch' | 'xhr';
  outcome: 'all' | 'success' | 'failed' | 'slow';
  sort: RequestSort;
}

export const DEFAULT_QUERY: RequestQuery = {
  search: '',
  method: '',
  status: 'all',
  resourceType: 'all',
  outcome: 'all',
  sort: 'newest',
};

export function filterRequests(
  requests: CapturedRequest[],
  query: RequestQuery,
  slowThresholdMs: number,
): CapturedRequest[] {
  const search = query.search.trim().toLowerCase();
  const matched = requests.filter((request) => {
    if (query.method && request.method !== query.method) return false;
    if (query.resourceType !== 'all' && request.resourceType !== query.resourceType) return false;
    const tone = statusTone(request);
    if (query.status !== 'all' && tone !== query.status) return false;
    if (query.outcome === 'success' && !isSuccess(request)) return false;
    if (query.outcome === 'failed' && !isFailed(request)) return false;
    if (query.outcome === 'slow' && (request.pending || request.durationMs < slowThresholdMs)) return false;
    if (!search) return true;
    const haystack = `${request.method} ${request.url} ${requestPath(request.url)}`.toLowerCase();
    return haystack.includes(search);
  });

  return matched.slice().sort((a, b) => {
    if (query.sort === 'oldest') return a.startedAt - b.startedAt;
    if (query.sort === 'slowest') return b.durationMs - a.durationMs || b.startedAt - a.startedAt;
    if (query.sort === 'fastest') return a.durationMs - b.durationMs || b.startedAt - a.startedAt;
    const aStatus = a.status ?? -1;
    const bStatus = b.status ?? -1;
    if (query.sort === 'status-desc') return bStatus - aStatus || b.startedAt - a.startedAt;
    if (query.sort === 'status-asc') return aStatus - bStatus || b.startedAt - a.startedAt;
    return b.startedAt - a.startedAt;
  });
}
