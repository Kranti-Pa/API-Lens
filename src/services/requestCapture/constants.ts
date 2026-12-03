export const PAGE_CHANNEL = 'api-lens';
export const BRIDGE_PORT = 'api-lens-bridge';
export const MAX_REQUESTS_PER_TAB = 500;
export const DEFAULT_MAX_BODY_BYTES = 32 * 1024;
export const RECENT_LIMIT = 8;
export const DISCONNECT_GRACE_MS = 1500;
export const SESSION_STORAGE_KEY = 'sessions';
export const PREFS_STORAGE_KEY = 'preferences';

export const SENSITIVE_HEADER_NAMES = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'x-api-token',
  'x-auth-token',
  'x-access-token',
  'x-csrf-token',
  'x-xsrf-token',
]);

export const REDACTED = '[redacted]';
