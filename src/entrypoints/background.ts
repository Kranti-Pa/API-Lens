import { BRIDGE_PORT } from '@/services/requestCapture/constants';
import { toSnapshot } from '@/services/requestCapture/session';
import { CaptureStore } from '@/services/requestCapture/store';
import {
  loadPreferences,
  loadSessions,
  savePreferences,
  saveSessions,
} from '@/services/storage/chromeStorage';
import { inspectUrl, pageDomain } from '@/utils/url';
import type {
  DashboardSnapshot,
  ExtensionCommand,
  ExtensionResponse,
  PageHookConfig,
  PopupSnapshot,
  SessionBroadcast,
} from '@/types/capture';

const HOOK_SYMBOL_NAME = 'api-lens.controller';

const store = new CaptureStore();
const pendingReinject = new Set<number>();
const reinjectInFlight = new Map<number, Promise<void>>();
let readyPromise: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const [preferences, sessions] = await Promise.all([loadPreferences(), loadSessions()]);
      store.preferences = preferences;
      store.restore(sessions);
    })();
  }
  return readyPromise;
}

function scheduleSaveSessions(): void {
  if (saveTimer !== null) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void saveSessions(Array.from(store.sessions.values()));
  }, 250);
}

async function flushSaveSessions(): Promise<void> {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  await saveSessions(Array.from(store.sessions.values()));
}

async function buildPopupSnapshot(tabId: number): Promise<PopupSnapshot> {
  let url = '';
  try {
    const tab = await chrome.tabs.get(tabId);
    url = tab.url ?? '';
  } catch {
    url = '';
  }
  const check = inspectUrl(url);
  const session = store.sessions.get(tabId) ?? null;
  return toSnapshot({
    tabId,
    url,
    domain: pageDomain(url),
    supported: check.supported,
    unsupportedReason: check.reason,
    session,
    captureBodies: store.preferences.captureBodies,
  });
}

async function buildDashboardSnapshot(tabId: number): Promise<DashboardSnapshot> {
  const popup = await buildPopupSnapshot(tabId);
  const session = store.sessions.get(tabId);
  return {
    ...popup,
    requests: session?.requests ?? [],
    preferences: store.preferences,
  };
}

async function broadcastSession(tabId: number): Promise<void> {
  try {
    const state = await buildPopupSnapshot(tabId);
    const message: SessionBroadcast = {
      type: 'session-updated',
      tabId,
      state,
    };
    await chrome.runtime.sendMessage(message).catch(() => {
      // No open popup/dashboard listeners; ignore.
    });
  } catch {
    // Ignore if tab no longer exists.
  }
}

async function configurePageHook(tabId: number, config: PageHookConfig): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: (symbolName: string, nextConfig: PageHookConfig) => {
      const controller = (window as unknown as Record<symbol, { configure?: (c: PageHookConfig) => void }>)[
        Symbol.for(symbolName)
      ];
      controller?.configure?.(nextConfig);
    },
    args: [HOOK_SYMBOL_NAME, config],
  });
}

async function injectAndConfigure(tabId: number, nonce: string): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'ISOLATED',
    files: ['bridge.js'],
  });
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    files: ['page-hook.js'],
  });
  await configurePageHook(tabId, {
    nonce,
    enabled: true,
    captureBodies: store.preferences.captureBodies,
    maxBodyBytes: store.preferences.maxBodyBytes,
  });
}

async function isHookInstalled(tabId: number): Promise<boolean> {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: (symbolName: string) =>
        Boolean((window as unknown as Record<symbol, unknown>)[Symbol.for(symbolName)]),
      args: [HOOK_SYMBOL_NAME],
    });
    return Boolean(results[0]?.result);
  } catch {
    return false;
  }
}

function classifyInjectionError(
  err: unknown,
  url: string,
): { reason: 'permission' | 'error'; message: string } {
  const raw = err instanceof Error ? err.message : 'Could not attach monitoring scripts to this tab.';
  if (/cannot access|permission|host permission|missing host/i.test(raw)) {
    return {
      reason: 'permission',
      message: `Monitoring paused on ${pageDomain(url)}: API Lens lacks permission for this origin. Click Start Monitoring on this tab to grant access.`,
    };
  }
  return {
    reason: 'error',
    message: `Monitoring paused: ${raw}`,
  };
}

async function reinjectMonitoring(tabId: number, url: string): Promise<void> {
  const existing = reinjectInFlight.get(tabId);
  if (existing) return existing;

  const task = (async () => {
    const session = store.sessions.get(tabId);
    if (!session?.monitoring) return;

    const check = inspectUrl(url);
    if (!check.supported) {
      pendingReinject.delete(tabId);
      store.stop(tabId, 'error', check.reason ?? 'This page cannot be monitored.');
      await flushSaveSessions();
      void broadcastSession(tabId);
      return;
    }

    try {
      await injectAndConfigure(tabId, session.nonce);
      pendingReinject.delete(tabId);
      store.updateUrl(tabId, url);
      await flushSaveSessions();
      void broadcastSession(tabId);
    } catch (err) {
      pendingReinject.delete(tabId);
      const classified = classifyInjectionError(err, url);
      store.stop(tabId, classified.reason, classified.message);
      await flushSaveSessions();
      void broadcastSession(tabId);
    }
  })();

  reinjectInFlight.set(tabId, task);
  try {
    await task;
  } finally {
    if (reinjectInFlight.get(tabId) === task) {
      reinjectInFlight.delete(tabId);
    }
  }
}

async function startMonitoring(tabId: number): Promise<ExtensionResponse> {
  let tab: chrome.tabs.Tab;
  try {
    tab = await chrome.tabs.get(tabId);
  } catch {
    return { ok: false, error: 'Tab could not be found.' };
  }

  const url = tab.url ?? '';
  const check = inspectUrl(url);
  if (!check.supported) {
    return { ok: false, error: check.reason ?? 'This page cannot be monitored.' };
  }

  const nonce = store.sessions.get(tabId)?.nonce || crypto.randomUUID();
  pendingReinject.delete(tabId);

  try {
    await injectAndConfigure(tabId, nonce);
  } catch (err) {
    const classified = classifyInjectionError(err, url);
    return { ok: false, error: classified.message };
  }

  store.start(tabId, url, nonce);
  await flushSaveSessions();
  void broadcastSession(tabId);
  return { ok: true, state: await buildDashboardSnapshot(tabId) };
}

async function stopMonitoring(tabId: number, reason: 'manual' | 'disconnected'): Promise<ExtensionResponse> {
  pendingReinject.delete(tabId);
  const session = store.sessions.get(tabId);
  store.stop(tabId, reason);
  if (session) {
    try {
      await configurePageHook(tabId, {
        nonce: session.nonce,
        enabled: false,
        captureBodies: false,
        maxBodyBytes: store.preferences.maxBodyBytes,
      });
    } catch {
      // Tab may have navigated or closed.
    }
  }
  await flushSaveSessions();
  void broadcastSession(tabId);
  return { ok: true, state: await buildDashboardSnapshot(tabId) };
}

async function handleCommand(command: ExtensionCommand): Promise<ExtensionResponse> {
  await ensureReady();

  switch (command.type) {
    case 'get-state':
      return { ok: true, state: await buildPopupSnapshot(command.tabId) };
    case 'get-dashboard':
      return { ok: true, state: await buildDashboardSnapshot(command.tabId) };
    case 'start':
      return startMonitoring(command.tabId);
    case 'stop':
      return stopMonitoring(command.tabId, 'manual');
    case 'clear': {
      store.clear(command.tabId);
      await flushSaveSessions();
      void broadcastSession(command.tabId);
      return { ok: true, state: await buildDashboardSnapshot(command.tabId) };
    }
    case 'set-preferences': {
      store.preferences = await savePreferences(command.preferences);
      const session = store.sessions.get(command.tabId);
      if (session?.monitoring) {
        try {
          await configurePageHook(command.tabId, {
            nonce: session.nonce,
            enabled: true,
            captureBodies: store.preferences.captureBodies,
            maxBodyBytes: store.preferences.maxBodyBytes,
          });
        } catch {
          // Ignore if tab is no longer scriptable.
        }
      }
      void broadcastSession(command.tabId);
      return { ok: true, state: await buildDashboardSnapshot(command.tabId) };
    }
  }
}

export default defineBackground(() => {
  void ensureReady();

  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!message || typeof message !== 'object' || !('type' in message)) return false;
    const cmd = message as ExtensionCommand;
    if (
      cmd.type !== 'get-state' &&
      cmd.type !== 'get-dashboard' &&
      cmd.type !== 'start' &&
      cmd.type !== 'stop' &&
      cmd.type !== 'clear' &&
      cmd.type !== 'set-preferences'
    ) {
      return false;
    }

    void handleCommand(cmd).then(sendResponse, (err: unknown) => {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected background error.',
      } satisfies ExtensionResponse);
    });
    return true;
  });

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== BRIDGE_PORT) return;
    const tabId = port.sender?.tab?.id;
    if (typeof tabId !== 'number') return;

    port.onMessage.addListener((msg: unknown) => {
      if (!msg || typeof msg !== 'object') return;
      const record = msg as { kind?: unknown; nonce?: unknown; request?: unknown };
      if (record.kind !== 'captured' || typeof record.nonce !== 'string' || !record.request) return;

      void ensureReady().then(() => {
        const accepted = store.capture(
          tabId,
          record.nonce as string,
          record.request as Parameters<typeof store.capture>[2],
        );
        if (accepted) {
          scheduleSaveSessions();
          void broadcastSession(tabId);
        }
      });
    });
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    pendingReinject.delete(tabId);
    reinjectInFlight.delete(tabId);
    void ensureReady().then(() => {
      if (!store.sessions.has(tabId)) return;
      store.forget(tabId);
      void flushSaveSessions();
    });
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (!changeInfo.status && !changeInfo.url) return;

    void ensureReady().then(async () => {
      const session = store.sessions.get(tabId);
      if (!session?.monitoring) return;

      if (changeInfo.status === 'loading') {
        pendingReinject.add(tabId);
        if (changeInfo.url) {
          const check = inspectUrl(changeInfo.url);
          if (!check.supported) {
            pendingReinject.delete(tabId);
            store.stop(tabId, 'error', check.reason ?? 'This page cannot be monitored.');
            await flushSaveSessions();
            void broadcastSession(tabId);
            return;
          }
          store.updateUrl(tabId, changeInfo.url);
        }
        return;
      }

      if (changeInfo.status === 'complete') {
        const targetUrl = tab.url ?? session.pageUrl;
        if (pendingReinject.has(tabId) || !(await isHookInstalled(tabId))) {
          await reinjectMonitoring(tabId, targetUrl);
        } else {
          store.updateUrl(tabId, targetUrl);
          scheduleSaveSessions();
          void broadcastSession(tabId);
        }
        return;
      }

      // SPA navigation (history.pushState / replaceState / popstate) updates URL without reloading.
      if (changeInfo.url) {
        store.updateUrl(tabId, changeInfo.url);
        scheduleSaveSessions();
        void broadcastSession(tabId);
      }
    });
  });
});
