import { describe, it, expect } from 'vitest';
import { applyDetection, detectStatus } from '../src/core/stale';
import type { QueueItem } from '../src/core/types';

const NOW = new Date('2026-11-30T12:00:00Z');

function item(partial: Partial<QueueItem> & { id: string }): QueueItem {
  return {
    source: { kind: 'todos', label: 'Todos' },
    title: partial.id,
    priority: 'medium',
    status: 'open',
    lastSeen: '2026-11-30T10:00:00Z',
    ...partial,
  };
}

describe('detectStatus', () => {
  it('marks past-due calendar events done', () => {
    const it = item({ id: 'c', source: { kind: 'calendar', label: 'Calendar' }, due: '2026-11-29T10:00:00Z' });
    expect(detectStatus(it, NOW).status).toBe('done');
  });
  it('marks items not seen for >= staleAfterHours stale', () => {
    const it = item({ id: 's', lastSeen: '2026-11-20T12:00:00Z' });
    expect(detectStatus(it, NOW).status).toBe('stale');
  });
  it('leaves fresh open items unchanged', () => {
    const it = item({ id: 'f' });
    expect(detectStatus(it, NOW).status).toBe('open');
  });
  it('does not overwrite done/stale', () => {
    const it = item({ id: 'd', status: 'done', lastSeen: '2026-01-01T00:00:00Z' });
    expect(detectStatus(it, NOW).status).toBe('done');
  });
});

describe('applyDetection', () => {
  it('returns changes list', () => {
    const items = [
      item({ id: 'a', lastSeen: '2026-11-01T00:00:00Z' }),
      item({ id: 'b', lastSeen: '2026-11-30T11:00:00Z' }),
    ];
    const { items: out, changes } = applyDetection(items, NOW);
    expect(out[0]!.status).toBe('stale');
    expect(out[1]!.status).toBe('open');
    expect(changes).toEqual([{ id: 'a', from: 'open', to: 'stale' }]);
  });
});
