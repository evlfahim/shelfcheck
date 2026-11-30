import type { QueueItem } from '../types.js';

export interface TabInput {
  title: string;
  url?: string;
  pinned?: boolean;
  lastAccessed?: string;
  id?: string;
}

/** Parse an exported list of browser tabs into queue items. */
export function parseTabs(raw: unknown, now: Date = new Date()): QueueItem[] {
  const arr = Array.isArray(raw) ? raw : [];
  const nowIso = now.toISOString();
  return arr
    .filter((t): t is TabInput => !!t && typeof t === 'object' && typeof (t as TabInput).title === 'string' && (t as TabInput).title.trim().length > 0)
    .map((t, i) => {
      const title = t.title.trim();
      const id = t.id ?? `tab-${i}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
      return {
        id,
        source: { kind: 'tabs', label: 'Tabs' },
        title,
        link: t.url,
        priority: t.pinned ? 'low' : 'medium',
        status: 'open',
        tags: t.pinned ? ['pinned'] : ['tab'],
        lastSeen: t.lastAccessed ?? nowIso,
        dedupeKey: `tab:${t.url ?? id}`,
      } as QueueItem;
    });
}

export function parseTabsJson(json: string, now?: Date): QueueItem[] {
  return parseTabs(JSON.parse(json), now);
}
