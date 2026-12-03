import { PAGE_CHANNEL } from '@/services/requestCapture/constants';
import { hardenRequest } from '@/services/requestCapture/harden';
import { parseCapturedMessage } from '@/services/requestCapture/protocol';
import { createSession, upsertRequest } from '@/services/requestCapture/session';
import { DEFAULT_PREFERENCES } from '@/services/storage/preferences';
import type { CapturedRequest, Preferences, StopReason, TabSession } from '@/types/capture';

export class CaptureStore {
  readonly sessions = new Map<number, TabSession>();
  preferences: Preferences = { ...DEFAULT_PREFERENCES };

  start(tabId: number, pageUrl: string, nonce: string): TabSession {
    const existing = this.sessions.get(tabId);
    const session = createSession(tabId, pageUrl, nonce);
    session.requests = existing?.requests ?? [];
    this.sessions.set(tabId, session);
    return session;
  }

  stop(tabId: number, reason: Exclude<StopReason, null>, message: string | null = null): void {
    const session = this.sessions.get(tabId);
    if (!session) return;
    session.monitoring = false;
    session.stopReason = reason;
    session.stopMessage = message;
  }

  updateUrl(tabId: number, pageUrl: string): void {
    const session = this.sessions.get(tabId);
    if (session && pageUrl) session.pageUrl = pageUrl;
  }

  clear(tabId: number): void {
    const session = this.sessions.get(tabId);
    if (session) session.requests = [];
  }

  forget(tabId: number): void {
    this.sessions.delete(tabId);
  }

  capture(tabId: number, nonce: string, request: CapturedRequest): boolean {
    const session = this.sessions.get(tabId);
    if (!session?.monitoring || session.nonce !== nonce) return false;
    const safe = hardenRequest(request);
    session.requests = upsertRequest(session.requests, safe, this.preferences.maxRequests);
    return true;
  }

  restore(sessions: TabSession[]): void {
    this.sessions.clear();
    for (const session of sessions) this.sessions.set(session.tabId, session);
  }
}

export function sessionFromStorage(value: unknown): TabSession | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<TabSession>;
  if (typeof record.tabId !== 'number' || typeof record.nonce !== 'string') return null;
  return {
    tabId: record.tabId,
    pageUrl: typeof record.pageUrl === 'string' ? record.pageUrl : '',
    monitoring: record.monitoring === true,
    stopReason:
      record.stopReason === 'manual' ||
      record.stopReason === 'disconnected' ||
      record.stopReason === 'permission' ||
      record.stopReason === 'error'
        ? record.stopReason
        : null,
    stopMessage: typeof record.stopMessage === 'string' ? record.stopMessage : null,
    nonce: record.nonce.slice(0, 80),
    requests: restoreRequests(record.requests),
  };
}

function restoreRequests(value: unknown): CapturedRequest[] {
  if (!Array.isArray(value)) return [];
  const requests: CapturedRequest[] = [];
  for (const item of value) {
    const parsed = parseCapturedMessage({
      channel: PAGE_CHANNEL,
      kind: 'captured',
      nonce: 'restore',
      request: item,
    });
    if (parsed) requests.push(parsed.request);
  }
  return requests;
}
