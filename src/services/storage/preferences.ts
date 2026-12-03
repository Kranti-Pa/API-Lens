import { DEFAULT_MAX_BODY_BYTES, MAX_REQUESTS_PER_TAB } from '@/services/requestCapture/constants';
import { clampBodyBytes } from '@/services/requestCapture/body';
import type { Preferences } from '@/types/capture';

export const DEFAULT_PREFERENCES: Preferences = {
  captureBodies: false,
  maxBodyBytes: DEFAULT_MAX_BODY_BYTES,
  slowThresholdMs: 1000,
  repeatWindowMs: 10_000,
  repeatMinCount: 3,
  maxRequests: MAX_REQUESTS_PER_TAB,
};

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}

export function sanitizePreferences(value: unknown): Preferences {
  const record = value && typeof value === 'object' ? (value as Partial<Preferences>) : {};
  return {
    captureBodies: record.captureBodies === true,
    maxBodyBytes: clampBodyBytes(
      typeof record.maxBodyBytes === 'number' ? record.maxBodyBytes : DEFAULT_PREFERENCES.maxBodyBytes,
    ),
    slowThresholdMs: clamp(record.slowThresholdMs, DEFAULT_PREFERENCES.slowThresholdMs, 100, 60_000),
    repeatWindowMs: clamp(record.repeatWindowMs, DEFAULT_PREFERENCES.repeatWindowMs, 1000, 120_000),
    repeatMinCount: clamp(record.repeatMinCount, DEFAULT_PREFERENCES.repeatMinCount, 2, 20),
    maxRequests: clamp(record.maxRequests, DEFAULT_PREFERENCES.maxRequests, 50, 1000),
  };
}
