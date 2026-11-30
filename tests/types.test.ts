import { describe, it, expect } from 'vitest';
import { PRIORITY_ORDER, priorityRank, type QueueItem, type NextAction } from '../src/core/index';

describe('core types', () => {
  it('orders priorities critical > high > medium > low', () => {
    expect(PRIORITY_ORDER).toEqual(['critical', 'high', 'medium', 'low']);
    expect(priorityRank('critical')).toBeLessThan(priorityRank('low'));
  });

  it('constructs a valid QueueItem and NextAction', () => {
    const item: QueueItem = {
      id: 'todo-1', source: { kind: 'todos', label: 'Todos' }, title: 'Ship it',
      priority: 'high', status: 'open', lastSeen: new Date().toISOString(),
    };
    const next: NextAction = { item, reason: 'due today', score: 10, computedAt: new Date().toISOString() };
    expect(next.item.id).toBe('todo-1');
  });
});
