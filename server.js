// ===================================================
//  PARIWAR BAKERY – Local Node.js Server
//  Saves all data, orders & challans to project folder
// ===================================================

const express = require('express');
const fs      = require('fs');
const path    = require('path');

const app  = express();
const PORT = 3000;

// ── Folder Paths ──────────────────────────────────
const ROOT_DIR     = __dirname;
const DATA_DIR     = path.join(ROOT_DIR, 'data');
const CHALLANS_DIR = path.join(ROOT_DIR, 'challans');
const HISTORY_DIR  = path.join(ROOT_DIR, 'history');

// Ensure folders exist on startup
[DATA_DIR, CHALLANS_DIR, HISTORY_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`  📁 Created folder: ${dir}`);
  }
});

// ── Middleware ────────────────────────────────────
app.use(express.json({ limit: '20mb' }));
app.use(express.static(ROOT_DIR)); // Serve the web app files

// ── CORS (allow all local requests) ──────────────
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ── Request Logger ────────────────────────────────
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    console.log(`  [${new Date().toLocaleTimeString('en-IN')}] ${req.method} ${req.path}`);
  }
  next();
});

// =====================================================
//  API ROUTES
// =====================================================

// ── Status Check ──────────────────────────────────
app.get('/api/status', (req, res) => {
  res.json({
    ok: true,
    mode: 'server',
    version: '1.0',
    paths: {
      data:     DATA_DIR,
      challans: CHALLANS_DIR,
      history:  HISTORY_DIR,
    },
    timestamp: new Date().toISOString(),
  });
});

// ── Read Data File ────────────────────────────────
app.get('/api/data/:key', (req, res) => {
  const key  = sanitizeKey(req.params.key);
  const file = path.join(DATA_DIR, `${key}.json`);
  if (!fs.existsSync(file)) return res.json(null);
  try {
    const content = fs.readFileSync(file, 'utf8');
    res.json(JSON.parse(content));
  } catch (e) {
    console.error('  ❌ Read error:', e.message);
    res.status(500).json({ error: 'Read failed' });
  }
});

// ── Save Data File ────────────────────────────────
app.post('/api/data/:key', (req, res) => {
  const key  = sanitizeKey(req.params.key);
  const file = path.join(DATA_DIR, `${key}.json`);
  try {
    fs.writeFileSync(file, JSON.stringify(req.body, null, 2), 'utf8');
    // Also write a timestamped backup to history/ for orders
    if (key === 'orders') {
      const stamp   = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const bakFile = path.join(HISTORY_DIR, `orders_${stamp}.json`);
      fs.writeFileSync(bakFile, JSON.stringify(req.body, null, 2), 'utf8');
    }
    res.json({ ok: true, path: file });
  } catch (e) {
    console.error('  ❌ Write error:', e.message);
    res.status(500).json({ error: 'Write failed' });
  }
});

// ── Save Challan HTML ─────────────────────────────
app.post('/api/challan', (req, res) => {
  const { challanNumber, html, orderId } = req.body;
  if (!challanNumber || !html) return res.status(400).json({ error: 'Missing data' });
  const filename = `${challanNumber}.html`;
  const file     = path.join(CHALLANS_DIR, filename);
  try {
    fs.writeFileSync(file, html, 'utf8');
    console.log(`  🖨  Challan saved: ${filename}`);
    res.json({ ok: true, filename, path: file });
  } catch (e) {
    console.error('  ❌ Challan save error:', e.message);
    res.status(500).json({ error: 'Challan save failed' });
  }
});

// ── List Saved Challans ───────────────────────────
app.get('/api/challans', (req, res) => {
  try {
    if (!fs.existsSync(CHALLANS_DIR)) return res.json([]);
    const files = fs.readdirSync(CHALLANS_DIR)
      .filter(f => f.endsWith('.html'))
      .map(f => {
        const stat = fs.statSync(path.join(CHALLANS_DIR, f));
        return {
          filename:      f,
          challanNumber: f.replace('.html', ''),
          sizeBytes:     stat.size,
          createdAt:     stat.birthtime.toISOString(),
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(files);
  } catch (e) {
    res.json([]);
  }
});

// ── Open Challan File in Browser ──────────────────
app.get('/api/challan/:filename', (req, res) => {
  const file = path.join(CHALLANS_DIR, path.basename(req.params.filename));
  if (!fs.existsSync(file)) return res.status(404).send('Challan not found');
  res.sendFile(file);
});

// ── List History Snapshots ────────────────────────
app.get('/api/history', (req, res) => {
  try {
    if (!fs.existsSync(HISTORY_DIR)) return res.json([]);
    const files = fs.readdirSync(HISTORY_DIR)
      .filter(f => f.endsWith('.json'))
      .map(f => {
        const stat = fs.statSync(path.join(HISTORY_DIR, f));
        return { filename: f, sizeBytes: stat.size, createdAt: stat.birthtime.toISOString() };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 30); // Keep latest 30
    res.json(files);
  } catch (e) {
    res.json([]);
  }
});

// ── 404 fallback → serve index.html ──────────────
app.use((req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

// =====================================================
//  HELPERS
// =====================================================
function sanitizeKey (key) {
  return key.replace(/[^a-zA-Z0-9_-]/g, '');
}

// =====================================================
//  START
// =====================================================
app.listen(PORT, () => {
  console.log('\n');
  console.log('  ╔══════════════════════════════════════════════╗');
  console.log('  ║    🍞  PARIWAR BAKERY ORDER SYSTEM  🍞       ║');
  console.log('  ╚══════════════════════════════════════════════╝');
  console.log(`\n  ✅ Server running at: http://localhost:${PORT}`);
  console.log(`  📁 Data folder    : ${DATA_DIR}`);
  console.log(`  🖨  Challans folder: ${CHALLANS_DIR}`);
  console.log(`  📋 History folder : ${HISTORY_DIR}`);
  console.log('\n  Press Ctrl+C to stop the server\n');
});
