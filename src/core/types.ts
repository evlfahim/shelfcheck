/**
 * Core domain types for ShelfCheck.
 * Pure type definitions — no runtime dependencies.
 */

/** Source of a queue item. */
export type SourceKind = 'tabs' | 'todos' | 'calendar' | 'git';

export interface Source {
  kind: SourceKind;
  /** Human-readable label, e.g. "Todos", "Calendar". */
  label: string;
  /** Optional identifier for the specific source instance (e.g. repo path). */
  id?: string;
}

/** Priority levels, ordered from highest to lowest urgency. */
export type Priority = 'critical' | 'high' | 'medium' | 'low';

export const PRIORITY_ORDER: readonly Priority[] = ['critical', 'high', 'medium', 'low'];

export function priorityRank(p: Priority): number {
  return PRIORITY_ORDER.indexOf(p);
}

export type ItemStatus = 'open' | 'done' | 'stale' | 'snoozed';

/** A single actionable item in the unified queue. */
export interface QueueItem {
  /** Stable unique id (source-scoped). */
  id: string;
  source: Source;
  title: string;
  /** Optional longer detail / notes. */
  detail?: string;
  /** ISO 8601 date or datetime string. */
  due?: string;
  priority: Priority;
  status: ItemStatus;
  /** URL or path to the originating item (tab URL, issue, event, branch). */
  link?: string;
  /** Free-form context tags (project, repo, label). */
  tags?: string[];
  /** ISO 8601 timestamp when the item was last seen. */
  lastSeen: string;
  /** Optional dedupe key — items with the same key collapse into one. */
  dedupeKey?: string;
}

export interface NextAction {
  item: QueueItem;
  /** Human-readable reason this item was chosen. */
  reason: string;
  /** Score used for ranking (higher = more urgent). */
  score: number;
  /** ISO 8601 timestamp when the next action was computed. */
  computedAt: string;
}

export interface Queue {
  items: QueueItem[];
  nextAction: NextAction | null;
  generatedAt: string;
}
