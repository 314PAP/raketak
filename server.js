import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function computeBuildVersion() {
  const hash = crypto.createHash('sha256');
  const roots = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js'];
  for (const rel of roots) {
    const fp = path.join(__dirname, rel);
    if (fs.existsSync(fp)) hash.update(fs.readFileSync(fp));
  }
  const dirs = ['src', path.join('src', 'engine')];
  for (const d of dirs) {
    const fullDir = path.join(__dirname, d);
    if (!fs.existsSync(fullDir)) continue;
    for (const f of fs.readdirSync(fullDir).sort()) {
      if (f.endsWith('.js')) hash.update(fs.readFileSync(path.join(fullDir, f)));
    }
  }
  return hash.digest('hex').slice(0, 12);
}

const BUILD_VERSION = computeBuildVersion();
const SW_TEMPLATE = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
const SW_BODY = SW_TEMPLATE.replaceAll('__BUILD_VERSION__', BUILD_VERSION);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.send(SW_BODY);
});

app.get('/manifest.webmanifest', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'manifest.webmanifest'));
});

app.get('/api/version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json({ version: BUILD_VERSION });
});

app.get('/firebase-applet-config.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  const localCfg = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(localCfg)) return res.sendFile(localCfg);
  if (process.env.FIREBASE_CONFIG_JSON) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.send(process.env.FIREBASE_CONFIG_JSON);
  }
  return res.status(404).json({ error: 'Firebase config not configured' });
});

app.use(express.static(__dirname, {
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT} (build ${BUILD_VERSION})`);
});
