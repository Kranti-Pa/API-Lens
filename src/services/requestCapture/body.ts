import { DEFAULT_MAX_BODY_BYTES } from '@/services/requestCapture/constants';
import { redactFormText, redactJsonText } from '@/services/requestCapture/redact';
import type { BodyPreview } from '@/types/capture';

const TEXTUAL_TYPE =
  /json|text|xml|javascript|x-www-form-urlencoded|graphql|\+json|\+xml|svg/i;

export function clampBodyBytes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAX_BODY_BYTES;
  return Math.min(65_536, Math.max(1024, Math.floor(value)));
}

export function isTextualContentType(contentType: string): boolean {
  if (!contentType) return true;
  return TEXTUAL_TYPE.test(contentType);
}

export function textToBody(text: string, contentType: string, maxBytes: number): BodyPreview {
  if (!text) return { kind: 'empty' };
  if (text.includes('\u0000')) {
    return { kind: 'unavailable', reason: 'Binary body was not captured.' };
  }

  const encoded = new TextEncoder().encode(text);
  const truncated = encoded.byteLength > maxBytes;
  const clipped = truncated ? new TextDecoder().decode(encoded.slice(0, maxBytes)) : text;
  const looksJson =
    /json/i.test(contentType) || /^\s*[{[]/.test(clipped);
  if (looksJson) {
    const redacted = redactJsonText(clipped);
    return { kind: 'json', text: redacted, truncated };
  }
  const form = /x-www-form-urlencoded/i.test(contentType) ? redactFormText(clipped) : clipped;
  return { kind: 'text', text: form, truncated };
}

export function bodyScore(body: BodyPreview): number {
  if (body.kind === 'json' || body.kind === 'text') return 3;
  if (body.kind === 'empty') return 2;
  if (body.reason === 'Waiting for body…') return 1;
  return 2;
}

export function betterBody(current: BodyPreview, incoming: BodyPreview): BodyPreview {
  return bodyScore(incoming) >= bodyScore(current) ? incoming : current;
}

export function oversizeReason(size: number, maxBytes: number): BodyPreview {
  return {
    kind: 'unavailable',
    reason: `Body is ${size} bytes, over the ${maxBytes} byte capture limit.`,
  };
}
