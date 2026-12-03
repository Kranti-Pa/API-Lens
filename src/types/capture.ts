export type ErrorKind = 'none' | 'network' | 'abort' | 'timeout';

export type ResourceType = 'fetch' | 'xhr';

export type StopReason = 'manual' | 'disconnected' | 'permission' | 'error' | null;

export interface HeaderPair {
  name: string;
  value: string;
}

export type BodyPreview =
  | { kind: 'empty' }
  | { kind: 'text'; text: string; truncated: boolean }
  | { kind: 'json'; text: string; truncated: boolean }
  | { kind: 'unavailable'; reason: string };

export interface CapturedRequest {
  id: string;
  url: string;
  method: string;
  status: number | null;
  ok: boolean;
  errorKind: ErrorKind;
  detail: string | null;
  startedAt: number;
  durationMs: number;
  resourceType: ResourceType;
  requestHeaders: HeaderPair[];
  responseHeaders: HeaderPair[];
  requestBody: BodyPreview;
  responseBody: BodyPreview;
  redactedHeaderNames: string[];
  pending: boolean;
}

export interface HookConfig {
  enabled: boolean;
  captureBodies: boolean;
  maxBodyBytes: number;
}

export interface PageHookConfig {
  nonce: string;
  enabled: boolean;
  captureBodies: boolean;
  maxBodyBytes: number;
}

export interface RequestStats {
  total: number;
  success: number;
  failed: number;
  averageMs: number | null;
}

export interface RecentRequest {
  id: string;
  method: string;
  url: string;
  path: string;
  status: number | null;
  errorKind: ErrorKind;
  durationMs: number;
  startedAt: number;
  resourceType: ResourceType;
  redacted: boolean;
  pending: boolean;
}

export interface Preferences {
  captureBodies: boolean;
  maxBodyBytes: number;
  slowThresholdMs: number;
  repeatWindowMs: number;
  repeatMinCount: number;
  maxRequests: number;
}

export interface TabSession {
  tabId: number;
  pageUrl: string;
  monitoring: boolean;
  stopReason: StopReason;
  stopMessage: string | null;
  requests: CapturedRequest[];
  nonce: string;
}

export interface PopupSnapshot {
  tabId: number;
  url: string;
  domain: string;
  supported: boolean;
  unsupportedReason: string | null;
  monitoring: boolean;
  stopReason: StopReason;
  stopMessage: string | null;
  stats: RequestStats;
  recent: RecentRequest[];
  captureBodies: boolean;
}

export interface DashboardSnapshot extends PopupSnapshot {
  requests: CapturedRequest[];
  preferences: Preferences;
}

export interface CaptureMessage {
  channel: typeof import('@/services/requestCapture/constants').PAGE_CHANNEL;
  kind: 'captured';
  request: CapturedRequest;
}

export type ExtensionCommand =
  | { type: 'get-state'; tabId: number }
  | { type: 'get-dashboard'; tabId: number }
  | { type: 'start'; tabId: number }
  | { type: 'stop'; tabId: number }
  | { type: 'clear'; tabId: number }
  | { type: 'set-preferences'; tabId: number; preferences: Preferences };

export type ExtensionResponse =
  | { ok: true; state: PopupSnapshot | DashboardSnapshot }
  | { ok: false; error: string };

export interface SessionBroadcast {
  type: 'session-updated';
  tabId: number;
  state: PopupSnapshot;
}
