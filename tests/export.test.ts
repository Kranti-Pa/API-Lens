import { describe, expect, it } from 'vitest';
import { toCurl } from '@/services/export/curl';
import { toCsvExport, toJsonExport } from '@/services/export/logs';
import { REDACTED } from '@/services/requestCapture/constants';
import type { CapturedRequest } from '@/types/capture';

const req: CapturedRequest = {
  id: '1',
  url: "https://example.com/api/items?q=a'b",
  method: 'POST',
  status: 201,
  ok: true,
  errorKind: 'none',
  detail: null,
  startedAt: 1_700_000_000_000,
  durationMs: 95,
  resourceType: 'fetch',
  requestHeaders: [
    { name: 'Content-Type', value: 'application/json' },
    { name: 'Authorization', value: REDACTED },
  ],
  responseHeaders: [],
  requestBody: { kind: 'json', text: '{"name":"API Lens"}', truncated: false },
  responseBody: { kind: 'empty' },
  redactedHeaderNames: ['Authorization'],
  pending: false,
};

describe('cURL and log exports', () => {
  it('generates shell-escaped cURL commands and warns about redacted headers', () => {
    const { command, warning } = toCurl(req);
    expect(command).toContain("curl -X POST 'https://example.com/api/items?q=a'\\''b'");
    expect(command).toContain("-H 'Content-Type: application/json'");
    expect(command).not.toContain('Authorization');
    expect(command).toContain('--data-raw');
    expect(warning).toContain('Authorization');
  });

  it('exports sanitized JSON without headers or bodies by default', () => {
    const parsed = JSON.parse(toJsonExport([req], true)) as {
      sanitized: boolean;
      requests: Record<string, unknown>[];
    };
    expect(parsed.sanitized).toBe(true);
    expect(parsed.requests).toHaveLength(1);
    expect(parsed.requests[0].requestHeaders).toBeUndefined();
    expect(parsed.requests[0].requestBody).toBeUndefined();
  });

  it('guards CSV cells against formula injection', () => {
    const dangerous: CapturedRequest = {
      ...req,
      detail: '=HYPERLINK("http://evil")',
    };
    const csv = toCsvExport([dangerous], true);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
  });
});
