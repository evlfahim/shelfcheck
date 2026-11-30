import type { QueueItem, Priority, ItemStatus } from '../types.js';

export interface TodoInput {
  id?: string;
  title: string;
  detail?: string;
  due?: string;
  priority?: Priority;
  status?: ItemStatus;
  link?: string;
  tags?: string[];
  lastSeen?: string;
}

const PRIORITIES: Priority[] = ['critical', 'high', 'medium', 'low'];
const STATUSES: ItemStatus[] = ['open', 'done', 'stale', 'snoozed'];

function normPriority(p: unknown): Priority {
  return PRIORITIES.includes(p as Priority) ? (p as Priority) : 'medium';
}
function normStatus(s: unknown): ItemStatus {
  return STATUSES.includes(s as ItemStatus) ? (s as ItemStatus) : 'open';
}

/** Parse a JSON array of todos into queue items. */
export function parseTodos(raw: unknown, now: Date = new Date()): QueueItem[] {
  const arr = Array.isArray(raw) ? raw : [];
  const nowIso = now.toISOString();
  return arr
    .filter((t): t is TodoInput => !!t && typeof t === 'object' && typeof (t as TodoInput).title === 'string' && (t as TodoInput).title.trim().length > 0)
    .map((t, i) => {
      const title = t.title.trim();
      const id = t.id ?? `todo-${i}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
      return {
        id,
        source: { kind: 'todos', label: 'Todos' },
        title,
        detail: t.detail,
        due: t.due,
        priority: normPriority(t.priority),
        status: normStatus(t.status),
        link: t.link,
        tags: t.tags,
        lastSeen: t.lastSeen ?? nowIso,
        dedupeKey: `todo:${id}`,
      };
    });
}

export function parseTodosJson(json: string, now?: Date): QueueItem[] {
  return parseTodos(JSON.parse(json), now);
}
