import type { QueueItem } from './types.js';

export interface StaleOptions {
  /** Hours after which an open item is considered stale (default 168 = 7 days). */
  staleAfterHours?: number;
  /** Days after which a past-due calendar event is considered done (default 0 = any past event). */
  calendarDoneAfterDays?: number;
}

const DEFAULT_STALE_HOURS = 168;

function parseTime(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? NaN : t;
}

/** Decide the detected status for a single item. Returns the item unchanged if no change. */
export function detectStatus(item: QueueItem, now: Date = new Date(), opts: StaleOptions = {}): QueueItem {
  if (item.status === 'done' || item.status === 'stale') return item;
  const staleHours = opts.staleAfterHours ?? DEFAULT_STALE_HOURS;
  const nowMs = now.getTime();

  // Calendar events whose due date has passed are done.
  if (item.source.kind === 'calendar' && item.due) {
    const dueMs = parseTime(item.due);
    if (!Number.isNaN(dueMs) && dueMs < nowMs) {
      return { ...item, status: 'done' };
    }
  }

  // Open items not seen recently are stale.
  const seenMs = parseTime(item.lastSeen);
  if (!Number.isNaN(seenMs) && (nowMs - seenMs) / 3_600_000 >= staleHours) {
    return { ...item, status: 'stale' };
  }

  return item;
}

/** Apply stale/done detection to a list of items. Returns { items, changes }. */
export function applyDetection(
  items: QueueItem[],
  now: Date = new Date(),
  opts: StaleOptions = {},
): { items: QueueItem[]; changes: Array<{ id: string; from: string; to: string }> } {
  const changes: Array<{ id: string; from: string; to: string }> = [];
  const out = items.map((item) => {
    const next = detectStatus(item, now, opts);
    if (next.status !== item.status) {
      changes.push({ id: item.id, from: item.status, to: next.status });
    }
    return next;
  });
  return { items: out, changes };
}
