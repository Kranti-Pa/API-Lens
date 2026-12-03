# API Lens

**API Lens** is a Chrome Manifest V3 developer extension for monitoring, inspecting, debugging, and analyzing `fetch` and `XMLHttpRequest` API calls made by webpages in real time.

## Features

- **Live Request Monitoring**: User-initiated per-tab capture of page `fetch()` and `XMLHttpRequest` traffic without modifying original promises, responses, callbacks, or event listeners.
- **Compact Popup & Full Dashboard**:
  - **Popup**: Quick monitoring toggle, live/idle/unsupported status, request & failure counts, recent calls, and one-click dashboard launch.
  - **Dashboard**: Overview cards, searchable/filterable/sortable request table, split-pane Request Inspector, Issues & Insights, Recharts Analytics, and Privacy Settings.
- **Smart Error & Pattern Detection**: Flags HTTP 4xx/5xx errors, network/abort/timeout failures, slow responses, and repeated calls to the same endpoint.
- **Copy as cURL**: Generates shell-escaped `curl` commands and warns when sensitive headers were redacted.
- **JSON & CSV Export**: Sanitized export by default (omitting headers and bodies unless explicitly unchecked), with CSV formula-injection guarding.
- **Privacy First**:
  - 100% local processing (no external servers or telemetry).
  - Automatic redaction of `Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, URL credentials, and common secret keys in JSON/form payloads.
  - Request and response body capture is **opt-in** (disabled by default) and strictly size-limited.

## Architecture

- `src/entrypoints/page-hook.ts`: MAIN-world instrumentation for `fetch` and `XMLHttpRequest` (no Chrome APIs exposed to the page).
- `src/entrypoints/bridge.ts`: ISOLATED-world content bridge validating `window.postMessage` events and forwarding them over `chrome.runtime.connect`.
- `src/entrypoints/background.ts`: MV3 service worker managing per-tab `CaptureStore`, `chrome.scripting.executeScript` injection, `chrome.storage.session` / `chrome.storage.local` persistence, and tab lifecycle cleanup.
- `src/entrypoints/popup/` & `src/entrypoints/dashboard/`: React + Tailwind CSS + Recharts UIs.
- `src/services/`: Modular capture, redaction, analysis, export, and storage logic.

## Known Limitations

- API Lens observes `fetch` and `XMLHttpRequest` calls initiated by page JavaScript. It does **not** capture browser navigations, images, scripts, stylesheets, WebSockets, or requests initiated by a service worker.
- Cross-origin responses without CORS (`opaque` responses) hide status codes, headers, and bodies per browser security rules.
- Because monitoring uses `activeTab` + `scripting` on user initiation, reloading or navigating the monitored tab stops capture until you click **Start Monitoring** again.

## Development & Testing

```bash
npm install
npm run compile   # TypeScript typecheck
npm test          # Vitest unit tests
npm run build     # Production MV3 build in .output/chrome-mv3
npm run demo      # Local Test Lab server at http://127.0.0.1:4321
```

To load in Chrome: open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `.output/chrome-mv3`.
