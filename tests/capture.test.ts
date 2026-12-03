import { describe, expect, it } from 'vitest';
import { textToBody } from '@/services/requestCapture/body';
import { PAGE_CHANNEL } from '@/services/requestCapture/constants';
import { parseCapturedMessage } from '@/services/requestCapture/protocol';
import { CaptureStore, sessionFromStorage } from '@/services/requestCapture/store';
import type { CapturedRequest } from '@/types/capture';

function makeRequest(overrides: Partial<CapturedRequest> = {}): CapturedRequest {
  return {
    id: 'req-1',
    url: 'https://example.com/api/users',
    method: 'GET',
    status: 200,
    ok: true,
    errorKind: 'none',
    detail: null,
    startedAt: 1_700_000_000_000,
    durationMs: 120,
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

describe('request capture protocol and store', () => {
  it('validates and normalizes incoming capture messages', () => {
    const valid = parseCapturedMessage({
      channel: PAGE_CHANNEL,
      kind: 'captured',
      nonce: 'nonce-123',
      request: makeRequest({ method: 'post' }),
    });
    expect(valid).not.toBeNull();
    expect(valid?.request.method).toBe('POST');

    expect(parseCapturedMessage({ channel: 'other', kind: 'captured' })).toBeNull();
  });

  it('enforces nonce and monitoring state in CaptureStore and merges pending updates', () => {
    const store = new CaptureStore();
    store.start(10, 'https://example.com', 'nonce-a');

    expect(store.capture(10, 'wrong-nonce', makeRequest())).toBe(false);
    expect(
      store.capture(10, 'nonce-a', makeRequest({ id: 'req-1', pending: true, status: null, ok: false, durationMs: 0 })),
    ).toBe(true);
    expect(
      store.capture(10, 'nonce-a', makeRequest({ id: 'req-1', pending: false, status: 200, durationMs: 85 })),
    ).toBe(true);

    const session = store.sessions.get(10);
    expect(session?.requests).toHaveLength(1);
    expect(session?.requests[0].pending).toBe(false);
    expect(session?.requests[0].durationMs).toBe(85);

    store.stop(10, 'manual');
    expect(store.capture(10, 'nonce-a', makeRequest({ id: 'req-2' }))).toBe(false);
  });

  it('preserves requests across reload/re-start, updates SPA URL, and restores stopReason/stopMessage', () => {
    const store = new CaptureStore();
    store.start(42, 'https://example.com/page-1', 'nonce-tab');
    expect(store.capture(42, 'nonce-tab', makeRequest({ id: 'r1' }))).toBe(true);

    // SPA navigation updates URL without clearing requests
    store.updateUrl(42, 'https://example.com/spa/profile');
    expect(store.sessions.get(42)?.pageUrl).toBe('https://example.com/spa/profile');

    // Re-starting on the same tab preserves existing requests
    store.start(42, 'https://example.com/page-1', 'nonce-tab');
    expect(store.sessions.get(42)?.requests).toHaveLength(1);

    // Cross-origin permission pause stores reason and message
    store.stop(42, 'permission', 'API Lens lacks permission for other.example.');
    const raw = store.sessions.get(42);
    const restored = sessionFromStorage(raw);
    expect(restored?.monitoring).toBe(false);
    expect(restored?.stopReason).toBe('permission');
    expect(restored?.stopMessage).toBe('API Lens lacks permission for other.example.');
    expect(restored?.requests).toHaveLength(1);

    // Tab closure cleans up session
    store.forget(42);
    expect(store.sessions.has(42)).toBe(false);
  });

  it('handles binary and oversized bodies safely in textToBody', () => {
    const binary = textToBody('abc\u0000def', 'application/octet-stream', 1024);
    expect(binary.kind).toBe('unavailable');

    const longText = 'x'.repeat(200);
    const truncated = textToBody(longText, 'text/plain', 50);
    expect(truncated.kind).toBe('text');
    if (truncated.kind === 'text') {
      expect(truncated.truncated).toBe(true);
      expect(truncated.text.length).toBe(50);
    }
  });
});
