/**
 * Export/import of queue state for backup and sync.
 *
 * Snapshot format (JSON):
 *   { version: 1, exportedAt: ISO, items: QueueItem[], queue: Queue }
 */
import type { Queue, QueueItem } from './types.js';

export const SNAPSHOT_VERSION = 1;

export interface Snapshot {
  version: number;
  exportedAt: string;
  items: QueueItem[];
  queue: Queue | null;
}

export function exportSnapshot(items: QueueItem[], queue: Queue | null, now: Date = new Date()): Snapshot {
  return {
    version: SNAPSHOT_VERSION,
    exportedAt: now.toISOString(),
    items,
    queue,
  };
}

export interface ImportResult {
  items: QueueItem[];
  warnings: string[];
}

function isQueueItem(x: unknown): x is QueueItem {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.title === 'string' &&
    !!o.source &&
    typeof (o.source as Record<string, unknown>).kind === 'string' &&
    typeof o.priority === 'string' &&
    typeof o.status === 'string' &&
    typeof o.lastSeen === 'string'
  );
}

/** Parse and validate a snapshot. Invalid items are skipped with warnings. */
export function importSnapshot(raw: unknown): ImportResult {
  const warnings: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { items: [], warnings: ['snapshot is not an object'] };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== SNAPSHOT_VERSION) {
    warnings.push(`unsupported snapshot version: ${String(obj.version)}`);
  }
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  if (!Array.isArray(obj.items)) warnings.push('snapshot has no items array');
  const items: QueueItem[] = [];
  rawItems.forEach((it, i) => {
    if (isQueueItem(it)) items.push(it);
    else warnings.push(`item ${i} skipped: missing required fields`);
  });
  return { items, warnings };
}
