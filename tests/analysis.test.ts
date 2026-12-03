import { describe, expect, it } from 'vitest';
import { buildAnalytics } from '@/services/requestAnalysis/analytics';
import { DEFAULT_QUERY, filterRequests } from '@/services/requestAnalysis/filters';
import { detectInsights } from '@/services/requestAnalysis/insights';
import { DEFAULT_PREFERENCES } from '@/services/storage/preferences';
import type { CapturedRequest } from '@/types/capture';

function makeReq(overrides: Partial<CapturedRequest>): CapturedRequest {
  return {
    id: Math.random().toString(36).slice(2),
    url: 'https://example.com/api/items',
    method: 'GET',
    status: 200,
    ok: true,
    errorKind: 'none',
    detail: null,
    startedAt: 1_700_000_000_000,
    durationMs: 100,
    resourceType: 'fetch',
    requestHeaders: [],
    responseHeaders: [],
    requestBody: { kind: 'empty' },
    responseBody: { kind: 'empty' },
    redactedHeaderNames: [],
    pending: false,
    ...overrides,
  };
}

describe('request analysis: filters, insights, and analytics', () => {
  const sample: CapturedRequest[] = [
    makeReq({ id: '1', method: 'GET', url: 'https://example.com/api/users', status: 200, durationMs: 120, startedAt: 1000 }),
    makeReq({ id: '2', method: 'POST', url: 'https://example.com/api/login', status: 401, ok: false, durationMs: 340, startedAt: 2000, resourceType: 'xhr' }),
    makeReq({ id: '3', method: 'GET', url: 'https://example.com/api/slow', status: 200, durationMs: 1800, startedAt: 3000 }),
    makeReq({ id: '4', method: 'GET', url: 'https://example.com/api/fail', status: null, ok: false, errorKind: 'network', durationMs: 50, startedAt: 4000 }),
  ];

  it('filters by method, status group, resourceType, outcome, and search query', () => {
    expect(filterRequests(sample, { ...DEFAULT_QUERY, method: 'POST' }, 1000)).toHaveLength(1);
    expect(filterRequests(sample, { ...DEFAULT_QUERY, status: '4xx' }, 1000)).toHaveLength(1);
    expect(filterRequests(sample, { ...DEFAULT_QUERY, resourceType: 'xhr' }, 1000)).toHaveLength(1);
    expect(filterRequests(sample, { ...DEFAULT_QUERY, outcome: 'slow' }, 1000).map((r) => r.id)).toEqual(['3']);
    expect(filterRequests(sample, { ...DEFAULT_QUERY, search: '/api/users' }, 1000).map((r) => r.id)).toEqual(['1']);
  });

  it('detects HTTP errors, network failures, slow calls, and repeated calls', () => {
    const repeated = [
      ...sample,
      makeReq({ id: 'r1', url: 'https://example.com/api/ping', startedAt: 5000 }),
      makeReq({ id: 'r2', url: 'https://example.com/api/ping', startedAt: 5500 }),
      makeReq({ id: 'r3', url: 'https://example.com/api/ping', startedAt: 6000 }),
    ];

    const insights = detectInsights(repeated, DEFAULT_PREFERENCES);
    const titles = insights.map((i) => i.title);
    expect(titles).toContain('401 Unauthorized');
    expect(titles).toContain('Network error');
    expect(titles).toContain('Slow API');
    expect(titles).toContain('Repeated API call');
  });

  it('computes real analytics from captured requests', () => {
    const report = buildAnalytics(sample);
    expect(report.outcome).toEqual([
      { name: 'Success', count: 2 },
      { name: 'Failed', count: 2 },
    ]);
    expect(report.slowest[0].endpoint).toBe('GET /api/slow');
    expect(report.slowest[0].durationMs).toBe(1800);
    expect(report.averageMs).toBe(Math.round((120 + 340 + 1800 + 50) / 4));
  });
});
