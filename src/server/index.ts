#!/usr/bin/env node
/**
 * ShelfCheck local web server.
 *
 * Serves the UI (src/ui/index.html) and a JSON API:
 *   GET /api/health  -> { ok: true }
 *   GET /api/queue   -> Queue JSON
 *   GET /api/next    -> NextAction JSON (or null)
 *
 * Usage: tsx src/server/index.ts [--port PORT] [--data-dir DIR]
 * Env: PORT, SHELFCHECK_DATA_DIR
 */
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildQueue, loadItems, scoreItem, applyDetection, resolveDataDir } from '../core/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UI_FILE = join(__dirname, '..', 'ui', 'index.html');

export interface ServerOptions {
  port: number;
  dataDir: string;
}

export function createApp(opts: ServerOptions): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const send = (status: number, body: string, type = 'application/json') => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      res.end(body);
    };

    if (req.method !== 'GET') return send(405, JSON.stringify({ error: 'method not allowed' }));

    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!existsSync(UI_FILE)) return send(404, 'UI not found', 'text/plain');
      return send(200, readFileSync(UI_FILE, 'utf8'), 'text/html; charset=utf-8');
    }
    if (url.pathname === '/api/health') return send(200, JSON.stringify({ ok: true }));
    if (url.pathname === '/api/queue' || url.pathname === '/api/next') {
      const now = new Date();
      const { items: raw, warnings } = loadItems(opts.dataDir, now);
      const { items, changes } = applyDetection(raw, now);
      const queue = buildQueue(items, now);
      if (url.pathname === '/api/next') return send(200, JSON.stringify(queue.nextAction));
      const itemsWithScore = queue.items.map((i) => ({ ...i, score: scoreItem(i, now) }));
      return send(200, JSON.stringify({ ...queue, items: itemsWithScore, warnings, changes }));
    }
    return send(404, JSON.stringify({ error: 'not found' }));
  });
}

function parseArgs(argv: string[]): ServerOptions {
  let port = Number(process.env.PORT ?? 4173);
  let flagDir: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--port') port = Number(argv[++i]);
    else if (a.startsWith('--port=')) port = Number(a.slice(7));
    else if (a === '--data-dir') flagDir = argv[++i];
    else if (a.startsWith('--data-dir=')) flagDir = a.slice('--data-dir='.length);
  }
  const { dataDir } = resolveDataDir(flagDir);
  return { port, dataDir };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const opts = parseArgs(process.argv.slice(2));
  const server = createApp(opts);
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`error: port ${opts.port} is already in use`);
      console.error(`Try another port: --port <port> or PORT=<port>`);
      process.exit(1);
    }
    console.error(`error: ${err.message}`);
    process.exit(1);
  });
  server.listen(opts.port, () => {
    console.log(`ShelfCheck UI: http://localhost:${opts.port}/`);
    console.log(`Data dir: ${opts.dataDir}`);
  });
}
