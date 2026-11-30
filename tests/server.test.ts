import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { createApp } from '../src/server/index.js';

let dir: string;
let server: Server;
let base: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'shelfcheck-server-'));
  writeFileSync(join(dir, 'todos.json'), JSON.stringify([{ title: 'Ship it', priority: 'high' }]));
  server = createApp({ port: 0, dataDir: dir });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  base = `http://127.0.0.1:${port}`;
});
afterAll(async () => {
  await new Promise((r) => server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

describe('web server', () => {
  it('serves health', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
  });
  it('serves queue JSON with next action', async () => {
    const res = await fetch(`${base}/api/queue`);
    const body = await res.json();
    expect(body.nextAction.item.title).toBe('Ship it');
    expect(Array.isArray(body.items)).toBe(true);
  });
  it('serves next action', async () => {
    const res = await fetch(`${base}/api/next`);
    const body = await res.json();
    expect(body.item.title).toBe('Ship it');
  });
  it('serves the UI', async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('ShelfCheck');
  });
  it('404s unknown paths', async () => {
    const res = await fetch(`${base}/nope`);
    expect(res.status).toBe(404);
  });
});

describe('server startup errors', () => {
  it('reports EADDRINUSE cleanly', async () => {
    const { createApp } = await import('../src/server/index.js');
    const a = createApp({ port: 0, dataDir: '/tmp' });
    await new Promise<void>((r) => a.listen(0, '127.0.0.1', r));
    const port = (a.address() as any).port;
    const b = createApp({ port, dataDir: '/tmp' });
    const err = await new Promise<Error>((resolve) => {
      b.on('error', resolve);
      b.listen(port, '127.0.0.1');
    });
    expect((err as NodeJS.ErrnoException).code).toBe('EADDRINUSE');
    a.close();
  });
});
