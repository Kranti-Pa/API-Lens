import { useCallback, useEffect, useState } from 'react';
import type {
  DashboardSnapshot,
  ExtensionCommand,
  ExtensionResponse,
  PopupSnapshot,
  Preferences,
  SessionBroadcast,
} from '@/types/capture';

async function sendCommand(command: ExtensionCommand): Promise<ExtensionResponse> {
  try {
    const response = (await chrome.runtime.sendMessage(command)) as ExtensionResponse | undefined;
    if (!response) return { ok: false, error: 'No response from background service worker.' };
    return response;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to communicate with API Lens background worker.',
    };
  }
}

async function resolveActiveTabId(): Promise<number | null> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs[0]?.id ?? null;
  } catch {
    return null;
  }
}

export function usePopupSession() {
  const [snapshot, setSnapshot] = useState<PopupSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (tabId?: number | null) => {
    const targetTabId = tabId ?? (await resolveActiveTabId());
    if (targetTabId === null) {
      setError('No active browser tab found.');
      setLoading(false);
      return;
    }
    const res = await sendCommand({ type: 'get-state', tabId: targetTabId });
    if (res.ok) {
      setSnapshot(res.state);
      setError(null);
    } else {
      setError(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();

    const listener = (message: unknown) => {
      if (!message || typeof message !== 'object') return;
      const msg = message as Partial<SessionBroadcast>;
      if (msg.type !== 'session-updated' || typeof msg.tabId !== 'number' || !msg.state) return;
      setSnapshot((prev) => {
        if (prev && prev.tabId !== msg.tabId) return prev;
        return msg.state as PopupSnapshot;
      });
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, [refresh]);

  const start = useCallback(async () => {
    if (!snapshot) return;
    setBusy(true);
    const res = await sendCommand({ type: 'start', tabId: snapshot.tabId });
    if (res.ok) {
      setSnapshot(res.state);
      setError(null);
    } else {
      setError(res.error);
    }
    setBusy(false);
  }, [snapshot]);

  const stop = useCallback(async () => {
    if (!snapshot) return;
    setBusy(true);
    const res = await sendCommand({ type: 'stop', tabId: snapshot.tabId });
    if (res.ok) {
      setSnapshot(res.state);
      setError(null);
    } else {
      setError(res.error);
    }
    setBusy(false);
  }, [snapshot]);

  const openDashboard = useCallback(async () => {
    const tabId = snapshot?.tabId ?? (await resolveActiveTabId());
    const query = tabId !== null ? `?tabId=${tabId}` : '';
    const url = chrome.runtime.getURL(`/dashboard.html${query}`);
    await chrome.tabs.create({ url });
  }, [snapshot?.tabId]);

  return { snapshot, loading, busy, error, start, stop, openDashboard, refresh };
}

function tabIdFromSearch(): number | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('tabId');
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function useDashboardSession() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (explicitTabId?: number | null) => {
    const targetTabId = explicitTabId ?? tabIdFromSearch() ?? (await resolveActiveTabId());
    if (targetTabId === null) {
      setError('No target tab found. Open the dashboard from a webpage tab.');
      setLoading(false);
      return;
    }
    const res = await sendCommand({ type: 'get-dashboard', tabId: targetTabId });
    if (res.ok) {
      setSnapshot(res.state as DashboardSnapshot);
      setError(null);
    } else {
      setError(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const initialTabId = tabIdFromSearch();
    void fetchDashboard(initialTabId);

    const listener = (message: unknown) => {
      if (!message || typeof message !== 'object') return;
      const msg = message as Partial<SessionBroadcast>;
      if (msg.type !== 'session-updated' || typeof msg.tabId !== 'number') return;
      setSnapshot((prev) => {
        const expectedTabId = prev?.tabId ?? initialTabId;
        if (expectedTabId !== null && msg.tabId !== expectedTabId) return prev;
        void fetchDashboard(msg.tabId);
        return prev;
      });
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, [fetchDashboard]);

  const start = useCallback(async () => {
    if (!snapshot) return;
    setBusy(true);
    const res = await sendCommand({ type: 'start', tabId: snapshot.tabId });
    if (res.ok) {
      setSnapshot(res.state as DashboardSnapshot);
      setError(null);
    } else {
      setError(res.error);
    }
    setBusy(false);
  }, [snapshot]);

  const stop = useCallback(async () => {
    if (!snapshot) return;
    setBusy(true);
    const res = await sendCommand({ type: 'stop', tabId: snapshot.tabId });
    if (res.ok) {
      setSnapshot(res.state as DashboardSnapshot);
      setError(null);
    } else {
      setError(res.error);
    }
    setBusy(false);
  }, [snapshot]);

  const clear = useCallback(async () => {
    if (!snapshot) return;
    setBusy(true);
    const res = await sendCommand({ type: 'clear', tabId: snapshot.tabId });
    if (res.ok) {
      setSnapshot(res.state as DashboardSnapshot);
      setError(null);
    } else {
      setError(res.error);
    }
    setBusy(false);
  }, [snapshot]);

  const updatePreferences = useCallback(
    async (preferences: Preferences) => {
      if (!snapshot) return;
      setBusy(true);
      const res = await sendCommand({
        type: 'set-preferences',
        tabId: snapshot.tabId,
        preferences,
      });
      if (res.ok) {
        setSnapshot(res.state as DashboardSnapshot);
        setError(null);
      } else {
        setError(res.error);
      }
      setBusy(false);
    },
    [snapshot],
  );

  return {
    snapshot,
    loading,
    busy,
    error,
    start,
    stop,
    clear,
    updatePreferences,
    refresh: fetchDashboard,
  };
}
