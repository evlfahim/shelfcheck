import { describe, expect, it } from 'vitest';
import { buildQueue, dedupeItems, rankItems, scoreItem } from '../src/core/queue';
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

describe('dedupeItems', () => {
  it('collapses items with the same dedupeKey, keeping higher priority', () => {
    const a = item({ id: 'a', dedupeKey: 'k', priority: 'low' });
    const b = item({ id: 'b', dedupeKey: 'k', priority: 'critical' });
    const out = dedupeItems([a, b]);
    expect(out).toHaveLength(1);
    expect(out[0]!.id).toBe('b');
  });

  it('keeps items without dedupeKey', () => {
    const out = dedupeItems([item({ id: 'a' }), item({ id: 'b' })]);
    expect(out).toHaveLength(2);
  });
});

describe('scoreItem', () => {
  it('scores overdue items higher than fresh low-priority items', () => {
    const overdue = item({ id: 'o', priority: 'low', due: '2026-11-29T12:00:00Z' });
    const fresh = item({ id: 'f', priority: 'low', due: '2026-12-05T12:00:00Z' });
    expect(scoreItem(overdue, NOW)).toBeGreaterThan(scoreItem(fresh, NOW));
  });

  it('returns -1 for done/stale items', () => {
    expect(scoreItem(item({ id: 'd', status: 'done' }), NOW)).toBe(-1);
    expect(scoreItem(item({ id: 's', status: 'stale' }), NOW)).toBe(-1);
  });
});

describe('rankItems', () => {
  it('orders by score descending', () => {
    const low = item({ id: 'low', priority: 'low' });
    const high = item({ id: 'high', priority: 'critical' });
    const ranked = rankItems([low, high], NOW);
    expect(ranked[0]!.id).toBe('high');
  });
});

describe('buildQueue', () => {
  it('picks the most urgent open item as nextAction', () => {
    const q = buildQueue(
      [
        item({ id: 'a', priority: 'low' }),
        item({ id: 'b', priority: 'critical', due: '2026-11-30T13:00:00Z' }),
        item({ id: 'c', status: 'done', priority: 'critical' }),
      ],
      NOW,
    );
    expect(q.nextAction?.item.id).toBe('b');
    expect(q.nextAction?.reason).toContain('critical');
    expect(q.generatedAt).toBe(NOW.toISOString());
  });

  it('returns null nextAction when queue is empty', () => {
    expect(buildQueue([], NOW).nextAction).toBeNull();
  });
});
