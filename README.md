# API Lens

**API Lens** is a privacy-first Chrome Manifest V3 extension for monitoring, inspecting, debugging, and analyzing webpage `fetch()` and `XMLHttpRequest` API calls in real time.

## Features

- **Tab Persistent Monitoring:** Tracks API requests across page reloads, SPA navigation, and browser Back/Forward navigation, while respecting site permissions.
- **Live Dashboard:** Searchable and filterable request table, request inspector, live statistics, and monitoring controls.
- **Issues & Insights:** Detects HTTP errors, network failures, slow responses, and repeated API calls.
- **Analytics:** Visualizes request trends, status distributions, response times, and frequently accessed endpoints.
- **Request Inspection:** View headers, payloads, and responses; copy requests as cURL commands.
- **Data Export:** Export captured requests as JSON or CSV with sanitization.
- **Privacy First:** Local-only processing, automatic sensitive-data redaction, and optional, size-limited body capture (disabled by default).

## Tech Stack

Chrome Extension (Manifest V3) · WXT · React · TypeScript · Tailwind CSS · Recharts

## Architecture

- `page-hook.ts` – Instruments page-level `fetch` and XHR calls.
- `bridge.ts` – Validates and forwards captured events to the extension.
- `background.ts` – Handles request storage, script injection, and tab lifecycle.
- `popup/` & `dashboard/` – React-based user interfaces.
- `services/` – Capture, redaction, analysis, export, and storage logic.

## Known Limitations

- Captures page-initiated `fetch()` and XHR requests, not browser navigations, static resources, WebSockets, or independent service-worker requests.
- CORS restrictions may hide response details.
- Restricted Chrome pages cannot be monitored.
- Monitoring pauses when navigating to an origin without the required site permission.

## Development & Testing

```bash
npm install
npm run compile
npm test
npm run build
npm run demo
```

### Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions` and enable Developer mode.
3. Select **Load unpacked** and choose `.output/chrome-mv3`.
4. Optionally run `npm run demo` to launch the local Test Lab at `http://127.0.0.1:4321`.
