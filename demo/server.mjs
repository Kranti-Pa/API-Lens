import http from 'node:http';

const PORT = 4321;

const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>API Lens Test Lab</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f1117; color: #e5e7eb; max-width: 820px; margin: 40px auto; padding: 0 20px; }
    h1 { font-size: 20px; margin-bottom: 6px; }
    p { color: #9ca3af; font-size: 14px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; margin-top: 20px; }
    button { background: #1c212b; color: #e5e7eb; border: 1px solid #2d3544; border-radius: 6px; padding: 10px 12px; cursor: pointer; text-align: left; font-size: 13px; }
    button:hover { background: #262d3a; border-color: #4b5563; }
    pre { margin-top: 20px; background: #141820; border: 1px solid #262c38; border-radius: 6px; padding: 12px; font-size: 12px; max-height: 280px; overflow: auto; }
  </style>
</head>
<body>
  <h1>API Lens Test Lab</h1>
  <p>Start API Lens monitoring on this tab, then trigger any scenario below.</p>
  <div class="grid">
    <button onclick="run('GET /api/users', () => fetch('/api/users'))">1. GET 200 JSON (fetch)</button>
    <button onclick="run('POST /api/login', () => fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer demo-secret' }, body: JSON.stringify({ email: 'dev@example.com', password: 'secret' }) }))">2. POST 200 JSON + Redact</button>
    <button onclick="run('GET /api/bad', () => fetch('/api/bad'))">3. 400 Bad Request</button>
    <button onclick="run('GET /api/auth', () => fetch('/api/auth'))">4. 401 Unauthorized</button>
    <button onclick="run('GET /api/missing', () => fetch('/api/missing'))">5. 404 Not Found</button>
    <button onclick="run('GET /api/crash', () => fetch('/api/crash'))">6. 500 Server Error</button>
    <button onclick="run('GET /api/slow', () => fetch('/api/slow'))">7. Slow Response (1.6s)</button>
    <button onclick="run('GET network-fail', () => fetch('http://127.0.0.1:59999/unreachable'))">8. Network Failure</button>
    <button onclick="runBurst()">9. Simultaneous Requests (x5)</button>
    <button onclick="runXhr('/api/users')">10. XHR GET JSON</button>
    <button onclick="run('GET /api/text', () => fetch('/api/text'))">11. Plain-Text Response</button>
    <button onclick="run('GET /api/large', () => fetch('/api/large'))">12. Large Body (80 KB)</button>
    <button onclick="run('DELETE /api/item', () => fetch('/api/item', { method: 'DELETE' }))">13. Empty 204 Response</button>
    <button onclick="runRepeated()">14. Repeated Calls (x4)</button>
    <button onclick="spaPush('/spa/profile')">15. SPA pushState + Fetch</button>
    <button onclick="spaReplace('/spa/settings')">16. SPA replaceState + Fetch</button>
    <button onclick="history.back()">17. History Back</button>
    <button onclick="location.reload()">18. Full Page Reload</button>
    <button onclick="location.href='http://localhost:4321/'">19. Cross-Origin Nav (localhost)</button>
  </div>
  <pre id="log">Ready.</pre>
  <script>
    const logEl = document.getElementById('log');
    function log(msg) { logEl.textContent = msg + '\\n' + logEl.textContent; }
    async function run(label, fn) {
      try {
        const res = await fn();
        const text = await res.text();
        log(label + ' -> ' + res.status + ' (' + text.length + ' chars)');
      } catch (err) {
        log(label + ' -> ERROR: ' + err.message);
      }
    }
    function runXhr(url) {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.setRequestHeader('X-Api-Key', 'demo-xhr-key');
      xhr.onload = () => log('XHR ' + url + ' -> ' + xhr.status);
      xhr.onerror = () => log('XHR ' + url + ' -> ERROR');
      xhr.send();
    }
    function runBurst() {
      Promise.all([1, 2, 3, 4, 5].map((n) => fetch('/api/users?batch=' + n)))
        .then((res) => log('Burst complete: ' + res.map((r) => r.status).join(', ')));
    }
    function runRepeated() {
      for (let i = 0; i < 4; i++) {
        setTimeout(() => run('Repeat #' + (i + 1), () => fetch('/api/users')), i * 150);
      }
    }
    function spaPush(path) {
      history.pushState({ path }, '', path);
      log('SPA pushState -> ' + path);
      run('SPA GET /api/users', () => fetch('/api/users'));
    }
    function spaReplace(path) {
      history.replaceState({ path }, '', path);
      log('SPA replaceState -> ' + path);
      run('SPA GET /api/text', () => fetch('/api/text'));
    }
    window.addEventListener('popstate', () => {
      log('popstate -> ' + location.pathname);
    });
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  if (url.pathname === '/' || url.pathname.startsWith('/spa/')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML);
    return;
  }
  if (url.pathname === '/api/users') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ users: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Linus' }] }));
    return;
  }
  if (url.pathname === '/api/login' && req.method === 'POST') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'session=demo' });
    res.end(JSON.stringify({ ok: true, token: 'hidden-in-redactor' }));
    return;
  }
  if (url.pathname === '/api/bad') {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Missing required parameter' }));
    return;
  }
  if (url.pathname === '/api/auth') {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized' }));
    return;
  }
  if (url.pathname === '/api/missing') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  if (url.pathname === '/api/crash') {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Internal server error' }));
    return;
  }
  if (url.pathname === '/api/slow') {
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ delayed: true, ms: 1600 }));
    }, 1600);
    return;
  }
  if (url.pathname === '/api/text') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Plain text response from API Lens Test Lab.');
    return;
  }
  if (url.pathname === '/api/large') {
    const payload = JSON.stringify({ items: Array.from({ length: 2000 }, (_, i) => ({ id: i, value: 'api-lens-payload' })) });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) });
    res.end(payload);
    return;
  }
  if (url.pathname === '/api/item' && req.method === 'DELETE') {
    res.writeHead(204);
    res.end();
    return;
  }
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Unknown route' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`API Lens Test Lab listening on http://127.0.0.1:${PORT}`);
});
