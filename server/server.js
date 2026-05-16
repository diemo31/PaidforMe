const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3456;
const DATA_DIR = path.join(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const sanitize = (key) => key.replace(/[^a-zA-Z0-9_]/g, '_');

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.writeHead(200).end();

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;
  if (pathname !== '/' && pathname !== '/api/data') {
    res.writeHead(404).end(JSON.stringify({ error: 'not_found' }));
    return;
  }
  const key = url.searchParams.get('key');

  if (req.method === 'GET' && key) {
    const filePath = path.join(DATA_DIR, sanitize(key) + '.json');
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ value: data }));
    } else {
      res.writeHead(404).end(JSON.stringify({ error: 'not_found' }));
    }
    return;
  }

  if (req.method === 'DELETE' && key) {
    const filePath = path.join(DATA_DIR, sanitize(key) + '.json');
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.writeHead(200).end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { key, value } = JSON.parse(body);
        if (!key) { res.writeHead(400).end(JSON.stringify({ error: 'key required' })); return; }
        const filePath = path.join(DATA_DIR, sanitize(key) + '.json');
        fs.writeFileSync(filePath, value, 'utf8');
        res.writeHead(200).end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400).end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  res.writeHead(404).end(JSON.stringify({ error: 'not_found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[LocalServer] Corriendo en http://0.0.0.0:${PORT}`);
});
