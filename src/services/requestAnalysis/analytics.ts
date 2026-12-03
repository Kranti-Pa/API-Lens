import { endpointLabel, isFailed, isSuccess } from '@/utils/request';
import { formatClock } from '@/utils/format';
import type { CapturedRequest } from '@/types/capture';

export interface TimeBucket {
  label: string;
  success: number;
  failed: number;
  other: number;
}

export interface NamedCount {
  name: string;
  count: number;
}

export interface AnalyticsReport {
  overTime: TimeBucket[];
  outcome: NamedCount[];
  statusDistribution: NamedCount[];
  slowest: { endpoint: string; durationMs: number }[];
  frequent: NamedCount[];
  averageMs: number | null;
}

function bucketSize(span: number): number {
  if (span <= 60_000) return 5_000;
  if (span <= 10 * 60_000) return 30_000;
  return 60_000;
}

export function buildAnalytics(requests: CapturedRequest[]): AnalyticsReport {
  const completed = requests.filter((request) => !request.pending);
  if (completed.length === 0) {
    return {
      overTime: [],
      outcome: [],
      statusDistribution: [],
      slowest: [],
      frequent: [],
      averageMs: null,
    };
  }

  const times = completed.map((request) => request.startedAt);
  const min = Math.min(...times);
  const max = Math.max(...times);
  const size = bucketSize(max - min);
  const buckets = new Map<number, TimeBucket>();
  for (const request of completed) {
    const bucket = Math.floor(request.startedAt / size) * size;
    const current = buckets.get(bucket) ?? { label: formatClock(bucket), success: 0, failed: 0, other: 0 };
    if (isSuccess(request)) current.success += 1;
    else if (isFailed(request)) current.failed += 1;
    else current.other += 1;
    buckets.set(bucket, current);
  }

  const statusCounts = new Map<string, number>();
  const endpointCounts = new Map<string, number>();
  const slowestByEndpoint = new Map<string, number>();
  let duration = 0;
  let success = 0;
  let failed = 0;
  for (const request of completed) {
    duration += request.durationMs;
    if (isSuccess(request)) success += 1;
    else if (isFailed(request)) failed += 1;
    const statusName =
      request.errorKind !== 'none' ? 'Network' : request.status === null ? 'Unknown' : String(request.status);
    statusCounts.set(statusName, (statusCounts.get(statusName) ?? 0) + 1);
    const label = endpointLabel(request.url, request.method);
    endpointCounts.set(label, (endpointCounts.get(label) ?? 0) + 1);
    slowestByEndpoint.set(label, Math.max(slowestByEndpoint.get(label) ?? 0, request.durationMs));
  }

  return {
    overTime: Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, bucket]) => bucket),
    outcome: [
      { name: 'Success', count: success },
      { name: 'Failed', count: failed },
    ],
    statusDistribution: Array.from(statusCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    slowest: Array.from(slowestByEndpoint.entries())
      .map(([endpoint, durationMs]) => ({ endpoint, durationMs }))
      .sort((a, b) => b.durationMs - a.durationMs)
      .slice(0, 5),
    frequent: Array.from(endpointCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    averageMs: Math.round(duration / completed.length),
  };
}
