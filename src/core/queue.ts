import type { NextAction, Queue, QueueItem, Priority } from './types.js';
import { priorityRank } from './types.js';

/** Weights for the urgency score. */
export const SCORE_WEIGHTS = {
  priority: 100,
  dueSoon: 60,
  overdue: 80,
  freshness: 20,
} as const;

const PRIORITY_SCORE: Record<Priority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function parseTime(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? NaN : t;
}

/** Deduplicate items: same dedupeKey collapses into the higher-priority (or newer) item. */
export function dedupeItems(items: QueueItem[]): QueueItem[] {
  const byKey = new Map<string, QueueItem>();
  const noKey: QueueItem[] = [];
  for (const item of items) {
    if (!item.dedupeKey) {
      noKey.push(item);
      continue;
    }
    const existing = byKey.get(item.dedupeKey);
    if (!existing) {
      byKey.set(item.dedupeKey, item);
      continue;
    }
    const winner = pickBetter(existing, item);
    byKey.set(item.dedupeKey, winner);
  }
  return [...noKey, ...byKey.values()];
}

function pickBetter(a: QueueItem, b: QueueItem): QueueItem {
  const ra = priorityRank(a.priority);
  const rb = priorityRank(b.priority);
  if (ra !== rb) return ra < rb ? a : b;
  const ta = parseTime(a.lastSeen);
  const tb = parseTime(b.lastSeen);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return ta > tb ? a : b;
  return a;
}

/** Score an item: higher = more urgent. */
export function scoreItem(item: QueueItem, now: Date = new Date()): number {
  if (item.status === 'done' || item.status === 'stale') return -1;
  let score = PRIORITY_SCORE[item.priority] * SCORE_WEIGHTS.priority;

  const nowMs = now.getTime();
  if (item.due) {
    const dueMs = parseTime(item.due);
    if (!Number.isNaN(dueMs)) {
      const hoursUntil = (dueMs - nowMs) / 3_600_000;
      if (hoursUntil < 0) {
        score += SCORE_WEIGHTS.overdue;
      } else if (hoursUntil <= 24) {
        score += SCORE_WEIGHTS.dueSoon * (1 - hoursUntil / 24);
      }
    }
  }

  const seenMs = parseTime(item.lastSeen);
  if (!Number.isNaN(seenMs)) {
    const ageHours = (nowMs - seenMs) / 3_600_000;
    if (ageHours >= 0 && ageHours < 24) {
      score += SCORE_WEIGHTS.freshness * (1 - ageHours / 24);
    }
  }
  return score;
}

/** Sort items by urgency (highest score first). Done/stale items sink to the bottom. */
export function rankItems(items: QueueItem[], now: Date = new Date()): QueueItem[] {
  return [...items].sort((a, b) => scoreItem(b, now) - scoreItem(a, now));
}

/** Merge raw items from all sources into a ranked queue. */
export function buildQueue(items: QueueItem[], now: Date = new Date()): Queue {
  const deduped = dedupeItems(items);
  const ranked = rankItems(deduped, now);
  const open = ranked.filter((i) => i.status === 'open' || i.status === 'snoozed');
  const next = open[0] ?? null;
  const nextAction: NextAction | null = next
    ? {
        item: next,
        reason: buildReason(next, now),
        score: scoreItem(next, now),
        computedAt: now.toISOString(),
      }
    : null;
  return { items: ranked, nextAction, generatedAt: now.toISOString() };
}

function buildReason(item: QueueItem, now: Date): string {
  const parts: string[] = [];
  if (item.due) {
    const dueMs = parseTime(item.due);
    if (!Number.isNaN(dueMs)) {
      const hours = (dueMs - now.getTime()) / 3_600_000;
      if (hours < 0) parts.push(`overdue by ${Math.round(-hours)}h`);
      else if (hours <= 24) parts.push(`due in ${Math.round(hours)}h`);
    }
  }
  parts.push(`${item.priority} priority`);
  parts.push(`from ${item.source.label}`);
  return parts.join(', ');
}
