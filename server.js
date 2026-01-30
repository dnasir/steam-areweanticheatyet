import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 8787;

// Read HTML template once
const indexHtml = fs.readFileSync(path.join('.', 'index.html'), 'utf-8');

// Generate nonce for inline scripts
app.use((req, res, next) => {
  res.locals.nonce = crypto.randomBytes(16).toString('hex');
  next();
});

// Security headers
app.use((req, res, next) => {
  const nonce = res.locals.nonce;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains'
  );
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'self'; script-src 'self' 'nonce-${nonce}' https://esm.run https://cdn.jsdelivr.net; style-src 'self' https: 'unsafe-inline'; font-src https:; img-src 'self' data: https:; connect-src 'self' https:`
  );
  next();
});

app.get('/', (req, res) => {
  const nonce = res.locals.nonce;
  const html = indexHtml.replace(/{{NONCE}}/g, nonce);
  res.type('text/html').send(html);
});

// Serve static assets (e.g., styles.css)
app.use(express.static('.'));

// CORS for local SPA usage
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/owned-games', async (req, res) => {
  try {
    const steamid = String(req.query.steamid || '').trim();
    const key = String(req.query.key || '').trim();

    if (!steamid || !key) {
      return res.status(400).json({ error: 'steamid and key are required' });
    }

    // Validate steamid (numeric, 17 digits)
    if (!/^\d{17}$/.test(steamid)) {
      return res.status(400).json({ error: 'Invalid steamid format' });
    }

    // Validate key (alphanumeric, 32 chars)
    if (!/^[A-F0-9]{32}$/i.test(key)) {
      return res.status(400).json({ error: 'Invalid API key format' });
    }

    const url = new URL(
      'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/'
    );
    url.searchParams.set('steamid', steamid);
    url.searchParams.set('key', key);
    url.searchParams.set('include_appinfo', '1');
    url.searchParams.set('include_played_free_games', '1');

    const r = await fetch(url.toString());
    const text = await r.text();

    // Pass through status + body (Steam returns JSON)
    res.status(r.status);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.send(text);
  } catch (err) {
    return res.status(500).json({
      error: 'Proxy error',
      message: err?.message ? String(err.message) : String(err)
    });
  }
});

app.listen(PORT, () => {
  console.log(`Steam proxy running: http://localhost:${PORT}`);
});
