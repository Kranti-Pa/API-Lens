import { REDACTED, SENSITIVE_HEADER_NAMES } from '@/services/requestCapture/constants';
import type { HeaderPair } from '@/types/capture';

const SENSITIVE_KEY =
  /(?:^|[_-])(?:password|passwd|secret|api[_-]?key|token|authorization|cookie|cvv|cvc|card(?:number)?|pan|ssn)(?:$|[_-])/i;

export function isSensitiveHeader(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (SENSITIVE_HEADER_NAMES.has(normalized)) return true;
  if (normalized.includes('api-key') || normalized.includes('apikey')) return true;
  if (normalized.includes('secret')) return true;
  if (normalized.endsWith('-token') || normalized.endsWith('_token')) return true;
  return false;
}

export function redactHeader(name: string, value: string): { header: HeaderPair; redacted: boolean } {
  const cleanName = name.trim().slice(0, 80);
  if (isSensitiveHeader(cleanName)) {
    return { header: { name: cleanName, value: REDACTED }, redacted: true };
  }
  return { header: { name: cleanName, value: value.slice(0, 500) }, redacted: false };
}

export function redactHeaders(headers: HeaderPair[]): {
  headers: HeaderPair[];
  redactedHeaderNames: string[];
} {
  const redactedHeaderNames: string[] = [];
  const next = headers.slice(0, 40).map((header) => {
    const result = redactHeader(header.name, header.value);
    if (result.redacted) redactedHeaderNames.push(result.header.name);
    return result.header;
  });
  return { headers: next, redactedHeaderNames };
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key.trim());
}

export function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redactValue(item));
  if (!value || typeof value !== 'object') return value;
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    output[key] = isSensitiveKey(key) ? REDACTED : redactValue(nested);
  }
  return output;
}

export function redactJsonText(text: string): string {
  try {
    const parsed: unknown = JSON.parse(text);
    return JSON.stringify(redactValue(parsed), null, 2);
  } catch {
    return text;
  }
}

export function redactUrl(url: string): { url: string; redacted: boolean } {
  try {
    const parsed = new URL(url);
    if (!parsed.username && !parsed.password) return { url, redacted: false };
    parsed.username = '';
    parsed.password = '';
    return { url: parsed.toString(), redacted: true };
  } catch {
    return { url, redacted: false };
  }
}

export function redactFormText(text: string): string {
  return text.replace(
    /(^|&)([^=&]*(?:password|passwd|secret|cvv|cvc|cardnumber|ssn)[^=&]*)=([^&]*)/gi,
    '$1$2=[redacted]',
  );
}
