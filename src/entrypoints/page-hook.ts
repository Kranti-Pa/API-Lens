import { isTextualContentType, oversizeReason, textToBody } from '@/services/requestCapture/body';
import { DEFAULT_MAX_BODY_BYTES, PAGE_CHANNEL } from '@/services/requestCapture/constants';
import { redactHeaders, redactUrl } from '@/services/requestCapture/redact';
import { contentTypeFromPairs, pairsFromHeadersInit } from '@/utils/headers';
import type { BodyPreview, CapturedRequest, ErrorKind, HeaderPair, PageHookConfig } from '@/types/capture';

const CONTROLLER_KEY = Symbol.for('api-lens.controller');

interface HookController {
  configure: (config: PageHookConfig) => void;
}

interface XhrState {
  method: string;
  url: string;
  requestHeaders: HeaderPair[];
  startedAt: number;
  startPerf: number;
  id: string;
  requestBody: BodyPreview;
  errorKind: ErrorKind;
  detail: string | null;
  active: boolean;
}

function nextId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function resolveUrl(raw: string): string {
  try {
    return new URL(raw, window.location.href).href;
  } catch {
    return raw;
  }
}

function extractRequestBody(
  body: BodyInit | Document | null | undefined,
  contentType: string,
  captureBodies: boolean,
  maxBytes: number,
): BodyPreview {
  if (body === null || body === undefined) return { kind: 'empty' };
  if (!captureBodies) {
    return { kind: 'unavailable', reason: 'Body capture is disabled in Settings.' };
  }
  if (typeof body === 'string') {
    return textToBody(body, contentType, maxBytes);
  }
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
    return textToBody(body.toString(), 'application/x-www-form-urlencoded', maxBytes);
  }
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const entries: string[] = [];
    body.forEach((value, key) => {
      entries.push(`${key}=${typeof value === 'string' ? value : `[File: ${value.name}]`}`);
    });
    return textToBody(entries.join('&'), 'application/x-www-form-urlencoded', maxBytes);
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    if (body.size > maxBytes) return oversizeReason(body.size, maxBytes);
    if (!isTextualContentType(body.type)) {
      return { kind: 'unavailable', reason: `Binary Blob (${body.type || 'unknown'}, ${body.size} bytes).` };
    }
    return { kind: 'unavailable', reason: `Blob (${body.size} bytes) was not read synchronously.` };
  }
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
    return { kind: 'unavailable', reason: 'Binary buffer body was not captured.' };
  }
  if (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) {
    return { kind: 'unavailable', reason: 'Streaming request body cannot be read without consuming it.' };
  }
  return { kind: 'unavailable', reason: 'Unsupported request body type.' };
}

function parseRawResponseHeaders(raw: string): HeaderPair[] {
  if (!raw) return [];
  const pairs: HeaderPair[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    pairs.push({
      name: line.slice(0, idx).trim(),
      value: line.slice(idx + 1).trim(),
    });
  }
  return pairs;
}

function installPageHook(): void {
  const win = window as unknown as Record<symbol, HookController | undefined>;
  if (win[CONTROLLER_KEY]) return;

  let state: PageHookConfig = {
    nonce: '',
    enabled: false,
    captureBodies: false,
    maxBodyBytes: DEFAULT_MAX_BODY_BYTES,
  };

  function emit(request: CapturedRequest): void {
    if (!state.enabled || !state.nonce) return;
    try {
      window.postMessage(
        {
          channel: PAGE_CHANNEL,
          kind: 'captured',
          nonce: state.nonce,
          request,
        },
        '*',
      );
    } catch {
      // Ignore postMessage serialization failures.
    }
  }

  function buildBaseRequest(params: {
    id: string;
    url: string;
    method: string;
    resourceType: 'fetch' | 'xhr';
    startedAt: number;
    requestHeaders: HeaderPair[];
    requestBody: BodyPreview;
  }): CapturedRequest {
    const safeUrl = redactUrl(params.url);
    const safeReqHeaders = redactHeaders(params.requestHeaders);
    const redactedNames = Array.from(
      new Set([
        ...safeReqHeaders.redactedHeaderNames,
        ...(safeUrl.redacted ? ['url-credentials'] : []),
      ]),
    );
    return {
      id: params.id,
      url: safeUrl.url,
      method: params.method.toUpperCase(),
      status: null,
      ok: false,
      errorKind: 'none',
      detail: null,
      startedAt: params.startedAt,
      durationMs: 0,
      resourceType: params.resourceType,
      requestHeaders: safeReqHeaders.headers,
      responseHeaders: [],
      requestBody: params.requestBody,
      responseBody: state.captureBodies
        ? { kind: 'unavailable', reason: 'Waiting for body…' }
        : { kind: 'unavailable', reason: 'Body capture is disabled in Settings.' },
      redactedHeaderNames: redactedNames,
      pending: true,
    };
  }

  // --- fetch() instrumentation ---
  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function apiLensFetch(
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> {
      if (!state.enabled) {
        return originalFetch.call(this, input, init);
      }

      const id = nextId();
      const startedAt = Date.now();
      const startPerf = performance.now();

      let rawUrl = '';
      let method = 'GET';
      let headerPairs: HeaderPair[] = [];

      try {
        if (typeof input === 'string') {
          rawUrl = input;
        } else if (input instanceof URL) {
          rawUrl = input.href;
        } else if (input instanceof Request) {
          rawUrl = input.url;
          method = input.method || 'GET';
          headerPairs = pairsFromHeadersInit(input.headers);
        }
        if (init?.method) method = init.method;
        if (init?.headers) headerPairs = pairsFromHeadersInit(init.headers);
      } catch {
        rawUrl = String(input);
      }

      const url = resolveUrl(rawUrl);
      const reqContentType = contentTypeFromPairs(headerPairs);
      const requestBody = extractRequestBody(
        init?.body ?? null,
        reqContentType,
        state.captureBodies,
        state.maxBodyBytes,
      );

      const base = buildBaseRequest({
        id,
        url,
        method,
        resourceType: 'fetch',
        startedAt,
        requestHeaders: headerPairs,
        requestBody,
      });
      emit(base);

      const maxBytes = state.maxBodyBytes;
      const captureBodies = state.captureBodies;

      return originalFetch.call(this, input, init).then(
        (response) => {
          const durationMs = Math.max(0, Math.round(performance.now() - startPerf));
          const isOpaque = response.type === 'opaque' || response.type === 'opaqueredirect';
          const rawRespHeaders = pairsFromHeadersInit(response.headers);
          const safeRespHeaders = redactHeaders(rawRespHeaders);
          const redactedHeaderNames = Array.from(
            new Set([...base.redactedHeaderNames, ...safeRespHeaders.redactedHeaderNames]),
          );
          const respContentType = contentTypeFromPairs(rawRespHeaders);

          const finished: CapturedRequest = {
            ...base,
            status: response.status,
            ok: response.ok,
            errorKind: 'none',
            detail: isOpaque ? 'Opaque cross-origin response (no-cors)' : null,
            durationMs,
            responseHeaders: safeRespHeaders.headers,
            redactedHeaderNames,
            pending: false,
            responseBody: isOpaque
              ? { kind: 'unavailable', reason: 'Opaque cross-origin response body is hidden by the browser.' }
              : captureBodies
                ? { kind: 'unavailable', reason: 'Waiting for body…' }
                : { kind: 'unavailable', reason: 'Body capture is disabled in Settings.' },
          };

          if (!captureBodies || isOpaque || response.status === 204 || response.status === 304) {
            if (response.status === 204 || response.status === 304) {
              finished.responseBody = { kind: 'empty' };
            }
            emit(finished);
            return response;
          }

          if (!isTextualContentType(respContentType)) {
            finished.responseBody = {
              kind: 'unavailable',
              reason: `Binary or non-text content (${respContentType || 'unknown'}).`,
            };
            emit(finished);
            return response;
          }

          const contentLengthHeader = response.headers.get('content-length');
          const declaredSize = contentLengthHeader ? Number(contentLengthHeader) : NaN;
          if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
            finished.responseBody = oversizeReason(declaredSize, maxBytes);
            emit(finished);
            return response;
          }

          emit(finished);

          try {
            const cloned = response.clone();
            cloned
              .text()
              .then((text) => {
                emit({
                  ...finished,
                  responseBody: textToBody(text, respContentType, maxBytes),
                });
              })
              .catch(() => {
                emit({
                  ...finished,
                  responseBody: { kind: 'unavailable', reason: 'Could not read cloned response body.' },
                });
              });
          } catch {
            emit({
              ...finished,
              responseBody: { kind: 'unavailable', reason: 'Response body could not be cloned.' },
            });
          }

          return response;
        },
        (err: unknown) => {
          const durationMs = Math.max(0, Math.round(performance.now() - startPerf));
          const isAbort = err instanceof Error && err.name === 'AbortError';
          const detail = err instanceof Error ? err.message : 'Network request failed';
          emit({
            ...base,
            status: null,
            ok: false,
            errorKind: isAbort ? 'abort' : 'network',
            detail,
            durationMs,
            pending: false,
            responseBody: { kind: 'unavailable', reason: 'No response body because the request failed.' },
          });
          throw err;
        },
      );
    };
  }

  // --- XMLHttpRequest instrumentation ---
  const xhrStates = new WeakMap<XMLHttpRequest, XhrState>();
  const origOpen = XMLHttpRequest.prototype.open;
  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function apiLensOpen(
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null,
  ): void {
    xhrStates.set(this, {
      method: String(method || 'GET').toUpperCase(),
      url: resolveUrl(String(url)),
      requestHeaders: [],
      startedAt: 0,
      startPerf: 0,
      id: nextId(),
      requestBody: { kind: 'empty' },
      errorKind: 'none',
      detail: null,
      active: false,
    });
    if (async === undefined) {
      return origOpen.call(this, method, url, true);
    }
    return origOpen.call(this, method, url, async, username ?? null, password ?? null);
  };

  XMLHttpRequest.prototype.setRequestHeader = function apiLensSetHeader(
    name: string,
    value: string,
  ): void {
    const xhrState = xhrStates.get(this);
    if (xhrState) {
      xhrState.requestHeaders.push({ name: String(name), value: String(value) });
    }
    return origSetHeader.call(this, name, value);
  };

  XMLHttpRequest.prototype.send = function apiLensSend(
    body?: Document | XMLHttpRequestBodyInit | null,
  ): void {
    const xhrState = xhrStates.get(this);
    if (!state.enabled || !xhrState) {
      return origSend.call(this, body ?? null);
    }

    xhrState.id = nextId();
    xhrState.startedAt = Date.now();
    xhrState.startPerf = performance.now();
    xhrState.errorKind = 'none';
    xhrState.detail = null;
    xhrState.active = true;

    const reqContentType = contentTypeFromPairs(xhrState.requestHeaders);
    xhrState.requestBody = extractRequestBody(
      body ?? null,
      reqContentType,
      state.captureBodies,
      state.maxBodyBytes,
    );

    const base = buildBaseRequest({
      id: xhrState.id,
      url: xhrState.url,
      method: xhrState.method,
      resourceType: 'xhr',
      startedAt: xhrState.startedAt,
      requestHeaders: xhrState.requestHeaders,
      requestBody: xhrState.requestBody,
    });
    emit(base);

    const captureBodies = state.captureBodies;
    const maxBytes = state.maxBodyBytes;

    const onError = () => {
      xhrState.errorKind = 'network';
      xhrState.detail = 'Network error';
    };
    const onAbort = () => {
      xhrState.errorKind = 'abort';
      xhrState.detail = 'Request aborted';
    };
    const onTimeout = () => {
      xhrState.errorKind = 'timeout';
      xhrState.detail = 'Request timed out';
    };

    const onLoadEnd = () => {
      this.removeEventListener('error', onError);
      this.removeEventListener('abort', onAbort);
      this.removeEventListener('timeout', onTimeout);
      if (!xhrState.active) return;
      xhrState.active = false;

      const durationMs = Math.max(0, Math.round(performance.now() - xhrState.startPerf));
      const rawRespHeaders = parseRawResponseHeaders(this.getAllResponseHeaders());
      const safeRespHeaders = redactHeaders(rawRespHeaders);
      const redactedHeaderNames = Array.from(
        new Set([...base.redactedHeaderNames, ...safeRespHeaders.redactedHeaderNames]),
      );
      const respContentType = contentTypeFromPairs(rawRespHeaders);
      const status = this.status || 0;

      let errorKind = xhrState.errorKind;
      if (errorKind === 'none' && status === 0) {
        errorKind = 'network';
      }

      let responseBody: BodyPreview;
      if (errorKind !== 'none') {
        responseBody = { kind: 'unavailable', reason: 'No response body because the request failed.' };
      } else if (!captureBodies) {
        responseBody = { kind: 'unavailable', reason: 'Body capture is disabled in Settings.' };
      } else if (status === 204 || status === 304) {
        responseBody = { kind: 'empty' };
      } else if (!isTextualContentType(respContentType)) {
        responseBody = {
          kind: 'unavailable',
          reason: `Binary or non-text content (${respContentType || 'unknown'}).`,
        };
      } else if (this.responseType === '' || this.responseType === 'text') {
        responseBody = textToBody(this.responseText ?? '', respContentType, maxBytes);
      } else if (this.responseType === 'json') {
        try {
          const text = this.response === null || this.response === undefined ? '' : JSON.stringify(this.response);
          responseBody = textToBody(text, 'application/json', maxBytes);
        } catch {
          responseBody = { kind: 'unavailable', reason: 'Could not serialize JSON response.' };
        }
      } else {
        responseBody = {
          kind: 'unavailable',
          reason: `XHR responseType "${this.responseType}" is binary or non-text.`,
        };
      }

      emit({
        ...base,
        status: status === 0 && errorKind !== 'none' ? null : status,
        ok: errorKind === 'none' && status >= 200 && status < 300,
        errorKind,
        detail: xhrState.detail,
        durationMs,
        responseHeaders: safeRespHeaders.headers,
        redactedHeaderNames,
        responseBody,
        pending: false,
      });
    };

    this.addEventListener('error', onError, { once: true });
    this.addEventListener('abort', onAbort, { once: true });
    this.addEventListener('timeout', onTimeout, { once: true });
    this.addEventListener('loadend', onLoadEnd, { once: true });

    return origSend.call(this, body ?? null);
  };

  window.addEventListener('pagehide', (event: PageTransitionEvent) => {
    if (!event.persisted) {
      state = { ...state, enabled: false };
    }
  });

  win[CONTROLLER_KEY] = {
    configure(next: PageHookConfig) {
      state = {
        nonce: next.nonce,
        enabled: next.enabled,
        captureBodies: next.captureBodies,
        maxBodyBytes: next.maxBodyBytes,
      };
    },
  };
}

export default defineUnlistedScript(() => {
  installPageHook();
});
