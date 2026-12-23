// Tiny static server for local development. Start: npm start, then http://localhost:4900
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const server = createServer(async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, 'http://localhost');
    const path = normalize(join(ROOT, decodeURIComponent(pathname)));
    if (req.method !== 'GET' || !path.startsWith(ROOT) || path.includes(`${sep}.`)) throw new Error('not allowed');
    const isFolder = (await stat(path)).isDirectory();
    if (isFolder && !pathname.endsWith('/')) {
      res.writeHead(301, { location: `${pathname.replace(/^\/+/, '/')}/${search}` }).end();
      return;
    }
    const file = isFolder ? join(path, 'index.html') : path;
    const type = TYPES[extname(file)];
    if (!type) throw new Error('not allowed');
    const body = await readFile(file);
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
