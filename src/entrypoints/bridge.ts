import { BRIDGE_PORT } from '@/services/requestCapture/constants';
import { parseCapturedMessage } from '@/services/requestCapture/protocol';

const BRIDGE_KEY = Symbol.for('api-lens.bridge');

function installBridge(): void {
  const win = window as unknown as Record<symbol, boolean | undefined>;
  if (win[BRIDGE_KEY]) return;
  win[BRIDGE_KEY] = true;

  let port: chrome.runtime.Port | null = null;

  function getPort(): chrome.runtime.Port | null {
    if (port) return port;
    try {
      const next = chrome.runtime.connect({ name: BRIDGE_PORT });
      next.onDisconnect.addListener(() => {
        if (port === next) port = null;
      });
      port = next;
      return port;
    } catch {
      return null;
    }
  }

  // Establish initial connection so the background worker can track this tab.
  getPort();

  window.addEventListener('pagehide', (event: PageTransitionEvent) => {
    if (!event.persisted && port) {
      try {
        port.disconnect();
      } catch {
        // Ignore already disconnected port.
      }
      port = null;
    }
  });

  window.addEventListener('pageshow', (event: PageTransitionEvent) => {
    if (event.persisted) {
      getPort();
    }
  });

  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.source !== window) return;
    const parsed = parseCapturedMessage(event.data);
    if (!parsed) return;

    const activePort = getPort();
    if (!activePort) return;
    try {
      activePort.postMessage({
        kind: 'captured',
        nonce: parsed.nonce,
        request: parsed.request,
      });
    } catch {
      port = null;
      const retried = getPort();
      try {
        retried?.postMessage({
          kind: 'captured',
          nonce: parsed.nonce,
          request: parsed.request,
        });
      } catch {
        // Ignore if extension context was invalidated.
      }
    }
  });
}

export default defineUnlistedScript(() => {
  installBridge();
});
