import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_ADMIN_PIN_HASH =
  'f8107295ddee5420643338a4944235999f056e5fe4b95711457cfe89ca5c55d6';

function verifyAdminPin(pin: string): boolean {
  const expectedHex = (process.env.ADMIN_PIN_HASH || DEFAULT_ADMIN_PIN_HASH).trim().toLowerCase();
  const actualHex = crypto.createHash('sha256').update(pin).digest('hex');
  if (expectedHex.length !== actualHex.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actualHex, 'hex'), Buffer.from(expectedHex, 'hex'));
}

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function buildCandidateCsvUrls(
  rawInput: string,
  overrideGid?: string,
  overrideSheetName?: string,
): {urls: string[]; sheetId: string | null} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  if (isPrivateOrDisallowedHost(parsed.hostname)) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const cleanGid = (overrideGid || '').trim();
  const cleanSheetName = (overrideSheetName || '').trim();
  const urls: string[] = [];

  const pushUnique = (u: string) => {
    if (!urls.includes(u)) urls.push(u);
  };

  // Published-to-web URL: /spreadsheets/d/e/{PUB_ID}/pub?...
  if (host === 'docs.google.com' && parsed.pathname.includes('/spreadsheets/d/e/')) {
    const pubUrl = new URL(parsed.toString());
    pubUrl.pathname = pubUrl.pathname.replace(/\/pubhtml\/?$/, '/pub');
    pubUrl.searchParams.set('output', 'csv');
    if (cleanGid) {
      pubUrl.searchParams.set('gid', cleanGid);
      pubUrl.searchParams.set('single', 'true');
    }
    pushUnique(pubUrl.toString());
    return {urls, sheetId: null};
  }

  // Standard Google Sheets URL: /spreadsheets/d/{SHEET_ID}/...
  if (host === 'docs.google.com') {
    const idMatch = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (idMatch && idMatch[1]) {
      const sheetId = idMatch[1];
      let urlGid = parsed.searchParams.get('gid') || '';
      if (!urlGid && parsed.hash) {
        const hashGid = parsed.hash.match(/gid=(\d+)/);
        if (hashGid && hashGid[1]) {
          urlGid = hashGid[1];
        }
      }
      const effectiveGid = cleanGid || urlGid;

      // 1. Numeric GID is the most exact Google Sheets tab identifier
      if (effectiveGid && /^\d+$/.test(effectiveGid)) {
        const exportUrl = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/export`);
        exportUrl.searchParams.set('format', 'csv');
        exportUrl.searchParams.set('gid', effectiveGid);
        pushUnique(exportUrl.toString());

        const gvizGidUrl = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`);
        gvizGidUrl.searchParams.set('tqx', 'out:csv');
        gvizGidUrl.searchParams.set('gid', effectiveGid);
        pushUnique(gvizGidUrl.toString());
      }

      // 2. Worksheet tab name (case-sensitive in Google Sheets gviz)
      if (cleanSheetName) {
        const gvizSheetUrl = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`);
        gvizSheetUrl.searchParams.set('tqx', 'out:csv');
        gvizSheetUrl.searchParams.set('sheet', cleanSheetName);
        pushUnique(gvizSheetUrl.toString());
      }

      // 3. Fallback to default first tab only when neither GID nor worksheet name was specified
      if (!effectiveGid && !cleanSheetName) {
        pushUnique(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`);
        pushUnique(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`);
      }

      return {urls, sheetId};
    }
  }

  // Direct HTTPS CSV endpoint
  if (
    parsed.protocol === 'https:' &&
    (host === 'docs.google.com' ||
      host.endsWith('.googleusercontent.com') ||
      parsed.pathname.toLowerCase().endsWith('.csv') ||
      parsed.searchParams.get('output') === 'csv' ||
      parsed.searchParams.get('format') === 'csv')
  ) {
    pushUnique(parsed.toString());
    return {urls, sheetId: null};
  }

  return null;
}

async function fetchTextWithTimeout(url: string, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; VideotronKonstruksi/1.0; +https://docs.google.com)',
        Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.8',
      },
    });
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      text,
      finalUrl: res.url || url,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '16kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.post('/api/verify-pin', (req, res) => {
    const rawPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!rawPin) {
      res.status(400).json({ok: false, error: 'PIN wajib diisi.'});
      return;
    }
    res.json({ok: verifyAdminPin(rawPin)});
  });

  app.get('/api/sheet', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const rawGid = typeof req.query.gid === 'string' ? req.query.gid : '';
    const rawSheet = typeof req.query.sheet === 'string' ? req.query.sheet : '';
    const candidate = buildCandidateCsvUrls(rawUrl, rawGid, rawSheet);

    if (!candidate || candidate.urls.length === 0) {
      res.status(400).json({
        ok: false,
        error:
          'Link URL tidak valid. Gunakan link Google Sheets publik (https://docs.google.com/spreadsheets/d/...) atau URL CSV.',
      });
      return;
    }

    let lastError = 'Gagal mengambil data dari Google Sheets.';
    let lastStatus = 502;

    for (const targetUrl of candidate.urls) {
      try {
        const result = await fetchTextWithTimeout(targetUrl, 12000);

        if (!result.ok) {
          lastStatus = result.status === 401 || result.status === 403 ? 403 : 502;
          if (result.status === 401 || result.status === 403) {
            lastError =
              'Akses ditolak oleh Google Sheets (kode 403). Ubah izin berbagi menjadi "Siapa saja yang memiliki link (Pelihat)" atau gunakan File → Bagikan → Publikasikan ke web (CSV).';
          } else if (result.status === 404) {
            lastError =
              'Spreadsheet atau GID Tab tidak ditemukan (kode 404). Periksa kembali link dan angka GID Tab.';
          } else {
            lastError = `Google Sheets mengembalikan kode error ${result.status}.`;
          }
          continue;
        }

        if (result.text.length > 2 * 1024 * 1024) {
          res.status(413).json({
            ok: false,
            error: 'Ukuran file CSV melebihi batas maksimum 2 MB.',
          });
          return;
        }

        const trimmed = result.text.replace(/^\uFEFF/, '').trim();
        const lowerStart = trimmed.slice(0, 200).toLowerCase();

        if (
          lowerStart.startsWith('<!doctype html') ||
          lowerStart.startsWith('<html') ||
          result.finalUrl.includes('accounts.google.com')
        ) {
          lastStatus = 403;
          lastError =
            'Google Sheets meminta login HTML, bukan data CSV. Pastikan akses berbagi sudah disetel ke "Siapa saja yang memiliki link (Pelihat)" atau gunakan Publikasikan ke web (CSV).';
          continue;
        }

        if (!trimmed) {
          lastStatus = 422;
          lastError =
            'Worksheet ditemukan tetapi isinya kosong (0 baris). Pastikan GID Tab / Nama Worksheet mengarah ke tab yang berisi data.';
          continue;
        }

        res.json({
          ok: true,
          csv: trimmed,
          resolvedUrl: targetUrl,
          fetchedAt: new Date().toISOString(),
        });
        return;
      } catch (err) {
        lastStatus = 502;
        lastError =
          err instanceof Error && err.name === 'AbortError'
            ? 'Permintaan ke Google Sheets melebihi batas waktu (12 detik).'
            : 'Tidak dapat menghubungi Google Sheets saat ini. Periksa koneksi jaringan.';
      }
    }

    res.status(lastStatus).json({ok: false, error: lastError});
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
