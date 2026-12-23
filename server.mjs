// Tiny static server for local development. Start: npm start, then http://localhost:4900
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE } from './assets/counter.js';
import { findFile, isLocalHost } from './tools/files.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT ?? 4900);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.vrm': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
};

/** The published pages may only talk to the real counter; here they may also reach one started with wrangler. */
const allowLocalCounter = (html) => String(html).replace(SERVICE, `${SERVICE} http://localhost:8787`);

const server = createServer(async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET' || !isLocalHost(req.headers.host)) throw new Error('not allowed');
    const { file, redirect } = await findFile(ROOT, pathname);
    if (redirect) {
      res.writeHead(301, { location: redirect + search }).end();
      return;
    }
    const type = TYPES[extname(file)];
    if (!type) throw new Error('not allowed');
    const raw = await readFile(file),
      body = type.startsWith('text/html') ? allowLocalCounter(raw) : raw;
    res
      .writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
      .end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
  }
});

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.log(`Port ${PORT} is taken. Many Skies may already be running: http://localhost:${PORT}`);
});
server.listen(PORT, '127.0.0.1', () => console.log(`Many Skies: http://localhost:${PORT}`));
