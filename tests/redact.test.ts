import { describe, expect, it } from 'vitest';
import { REDACTED } from '@/services/requestCapture/constants';
import { hardenRequest } from '@/services/requestCapture/harden';
import {
  redactFormText,
  redactHeaders,
  redactJsonText,
  redactUrl,
} from '@/services/requestCapture/redact';
import type { CapturedRequest } from '@/types/capture';

describe('privacy redaction', () => {
  it('redacts sensitive headers and preserves safe headers', () => {
    const result = redactHeaders([
      { name: 'Authorization', value: 'Bearer secret-token' },
      { name: 'Cookie', value: 'sid=abc' },
      { name: 'X-API-Key', value: 'key-123' },
      { name: 'Content-Type', value: 'application/json' },
    ]);

    expect(result.redactedHeaderNames).toEqual(['Authorization', 'Cookie', 'X-API-Key']);
    expect(result.headers).toEqual([
      { name: 'Authorization', value: REDACTED },
      { name: 'Cookie', value: REDACTED },
      { name: 'X-API-Key', value: REDACTED },
      { name: 'Content-Type', value: 'application/json' },
    ]);
  });

  it('strips embedded credentials from URLs', () => {
    const result = redactUrl('https://alice:hunter2@api.example.com/v1/users?active=1');
    expect(result.redacted).toBe(true);
    expect(result.url).toBe('https://api.example.com/v1/users?active=1');
  });

  it('redacts sensitive keys recursively in JSON text', () => {
    const raw = JSON.stringify({
      email: 'dev@example.com',
      password: 'my-password',
      nested: { access_token: 'tok_123', role: 'admin' },
    });
    const parsed = JSON.parse(redactJsonText(raw)) as Record<string, unknown>;
    expect(parsed.email).toBe('dev@example.com');
    expect(parsed.password).toBe(REDACTED);
    expect((parsed.nested as Record<string, unknown>).access_token).toBe(REDACTED);
    expect((parsed.nested as Record<string, unknown>).role).toBe('admin');
  });

  it('redacts sensitive fields in form-urlencoded payloads', () => {
    const redacted = redactFormText('username=dev&password=secret&cvv=999');
    expect(redacted).toBe('username=dev&password=[redacted]&cvv=[redacted]');
  });

  it('hardens an entire CapturedRequest', () => {
    const req: CapturedRequest = {
      id: '1',
      url: 'https://user:pass@example.com/login',
      method: 'POST',
      status: 200,
      ok: true,
      errorKind: 'none',
      detail: null,
      startedAt: 1000,
      durationMs: 42,
      resourceType: 'fetch',
      requestHeaders: [{ name: 'Authorization', value: 'Bearer abc' }],
      responseHeaders: [{ name: 'Set-Cookie', value: 'a=b' }],
      requestBody: { kind: 'json', text: '{"password":"123"}', truncated: false },
      responseBody: { kind: 'json', text: '{"token":"xyz"}', truncated: false },
      redactedHeaderNames: [],
      pending: false,
    };

    const safe = hardenRequest(req);
    expect(safe.url).toBe('https://example.com/login');
    expect(safe.redactedHeaderNames).toContain('Authorization');
    expect(safe.redactedHeaderNames).toContain('Set-Cookie');
    expect(safe.redactedHeaderNames).toContain('url-credentials');
    expect(safe.requestBody.kind === 'json' && safe.requestBody.text).toContain(REDACTED);
    expect(safe.responseBody.kind === 'json' && safe.responseBody.text).toContain(REDACTED);
  });
});
