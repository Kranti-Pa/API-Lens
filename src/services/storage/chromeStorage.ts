import { PREFS_STORAGE_KEY, SESSION_STORAGE_KEY } from '@/services/requestCapture/constants';
import { sessionFromStorage } from '@/services/requestCapture/store';
import { DEFAULT_PREFERENCES, sanitizePreferences } from '@/services/storage/preferences';
import type { Preferences, TabSession } from '@/types/capture';

export async function loadPreferences(): Promise<Preferences> {
  try {
    const result = await chrome.storage.local.get(PREFS_STORAGE_KEY);
    return sanitizePreferences(result[PREFS_STORAGE_KEY] ?? DEFAULT_PREFERENCES);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function savePreferences(preferences: Preferences): Promise<Preferences> {
  const safe = sanitizePreferences(preferences);
  try {
    await chrome.storage.local.set({ [PREFS_STORAGE_KEY]: safe });
  } catch {
    // Ignore transient storage write errors; in-memory preferences remain active.
  }
  return safe;
}

export async function loadSessions(): Promise<TabSession[]> {
  try {
    const result = await chrome.storage.session.get(SESSION_STORAGE_KEY);
    const raw = result[SESSION_STORAGE_KEY];
    if (!Array.isArray(raw)) return [];
    const sessions: TabSession[] = [];
    for (const item of raw) {
      const parsed = sessionFromStorage(item);
      if (parsed) sessions.push(parsed);
    }
    return sessions;
  } catch {
    return [];
  }
}

export async function saveSessions(sessions: TabSession[]): Promise<void> {
  try {
    await chrome.storage.session.set({ [SESSION_STORAGE_KEY]: sessions });
  } catch {
    // If session storage quota is exceeded, trim oldest requests per session and retry once.
    try {
      const trimmed = sessions.map((session) => ({
        ...session,
        requests: session.requests.slice(-100),
      }));
      await chrome.storage.session.set({ [SESSION_STORAGE_KEY]: trimmed });
    } catch {
      // Ignore if still failing.
    }
  }
}
