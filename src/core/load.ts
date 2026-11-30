/**
 * Shared data-directory loading for CLI and web server.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseTodosJson, parseIcs, parseTabsJson, parseBranches } from './adapters/index.js';
import type { QueueItem } from './types.js';

export interface LoadResult {
  items: QueueItem[];
  warnings: string[];
}

export function loadItems(dataDir: string, now: Date = new Date()): LoadResult {
  const items: QueueItem[] = [];
  const warnings: string[] = [];
  const files: Array<{ name: string; parse: (s: string, n: Date) => QueueItem[] }> = [
    { name: 'todos.json', parse: parseTodosJson },
    { name: 'calendar.ics', parse: parseIcs },
    { name: 'tabs.json', parse: parseTabsJson },
    { name: 'branches.txt', parse: parseBranches },
  ];
  for (const f of files) {
    const p = join(dataDir, f.name);
    if (!existsSync(p)) continue;
    try {
      items.push(...f.parse(readFileSync(p, 'utf8'), now));
    } catch (e) {
      warnings.push(`could not parse ${f.name}: ${(e as Error).message}`);
    }
  }
  return { items, warnings };
}
