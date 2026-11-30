import { describe, it, expect } from 'vitest';
import { exportSnapshot, importSnapshot, resolveDataDir } from '../src/core/index.js';
import type { QueueItem } from '../src/core/index.js';

const item: QueueItem = {
  id: 't1', source: { kind: 'todos', label: 'Todos' }, title: 'Task',
  priority: 'high', status: 'open', lastSeen: new Date().toISOString(),
};

describe('resolveDataDir', () => {
  it('flag wins over env and default', () => {
    expect(resolveDataDir('/x', { SHELFCHECK_DATA_DIR: '/y' }).dataDir).toBe('/x');
    expect(resolveDataDir(undefined, { SHELFCHECK_DATA_DIR: '/y' }).dataDir).toBe('/y');
    expect(resolveDataDir(undefined, {}).dataDir).toBe('data');
  });
});

describe('export/import snapshot', () => {
  it('round-trips items', () => {
    const snap = exportSnapshot([item], null, new Date('2026-01-01'));
    expect(snap.version).toBe(1);
    const res = importSnapshot(JSON.parse(JSON.stringify(snap)));
    expect(res.items).toHaveLength(1);
    expect(res.items[0]?.id).toBe('t1');
    expect(res.warnings).toHaveLength(0);
  });
  it('skips invalid items with warnings', () => {
    const res = importSnapshot({ version: 1, items: [item, { id: 1 }, null] });
    expect(res.items).toHaveLength(1);
    expect(res.warnings.length).toBeGreaterThan(0);
  });
  it('warns on wrong version', () => {
    const res = importSnapshot({ version: 99, items: [] });
    expect(res.warnings.some((w) => w.includes('version'))).toBe(true);
  });
});
