#!/usr/bin/env node
/**
 * ShelfCheck CLI — prints today's unified queue and the next action.
 *
 * Usage:
 *   shelfcheck queue [--data-dir DIR] [--json]
 *   shelfcheck next  [--data-dir DIR] [--json]
 *
 * Data directory (default: ./data or $SHELFCHECK_DATA_DIR):
 *   todos.json    — JSON array of todos
 *   calendar.ics  — iCalendar feed
 *   tabs.json     — JSON array of exported tabs
 *   branches.txt  — pipe-delimited "name|lastCommit|subject" lines
 */
import { buildQueue, loadItems, applyDetection } from '../core/index.js';
import type { QueueItem, Queue } from '../core/index.js';

interface CliOptions {
  command: 'queue' | 'next' | 'refresh' | 'help';
  dataDir: string;
  json: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const args = [...argv];
  const command = (args.shift() as CliOptions['command']) ?? 'queue';
  let dataDir = process.env.SHELFCHECK_DATA_DIR ?? 'data';
  let json = false;
  while (args.length > 0) {
    const a = args.shift()!;
    if (a === '--json') json = true;
    else if (a === '--data-dir') dataDir = args.shift() ?? dataDir;
    else if (a.startsWith('--data-dir=')) dataDir = a.slice('--data-dir='.length);
    else if (a === '--help' || a === '-h') return { command: 'help', dataDir, json };
  }
  return { command, dataDir, json };
}

function loadItemsCli(dataDir: string, now: Date) {
  const { items, warnings } = loadItems(dataDir, now);
  for (const w of warnings) console.error(`warning: ${w}`);
  return items;
}

function formatQueue(queue: Queue): string {
  const lines: string[] = [];
  lines.push(`ShelfCheck — ${queue.items.length} item(s), generated ${queue.generatedAt}`);
  lines.push('');
  if (queue.nextAction) {
    const n = queue.nextAction;
    lines.push(`NEXT ACTION: ${n.item.title}`);
    lines.push(`  reason: ${n.reason}`);
    lines.push(`  source: ${n.item.source.label}${n.item.link ? ` — ${n.item.link}` : ''}`);
    lines.push('');
  } else {
    lines.push('NEXT ACTION: (nothing open)');
    lines.push('');
  }
  const open = queue.items.filter((i) => i.status === 'open' || i.status === 'snoozed');
  if (open.length === 0) {
    lines.push('Queue is empty.');
    return lines.join('\n');
  }
  lines.push('Queue:');
  open.forEach((item, idx) => {
    const due = item.due ? `  due ${item.due}` : '';
    lines.push(`  ${idx + 1}. [${item.priority}] ${item.title}${due}  (${item.source.label})`);
  });
  return lines.join('\n');
}

function printHelp(): void {
  console.log(`ShelfCheck CLI

Usage:
  shelfcheck queue [--data-dir DIR] [--json]   Print today's queue and next action
  shelfcheck next  [--data-dir DIR] [--json]   Print only the next action
  shelfcheck refresh [--data-dir DIR] [--json] Re-scan sources, mark stale/done items
  shelfcheck help                              Show this help

Data directory (default: ./data or \$SHELFCHECK_DATA_DIR):
  todos.json    JSON array of todos
  calendar.ics  iCalendar feed
  tabs.json     JSON array of exported tabs
  branches.txt  pipe-delimited "name|lastCommit|subject" lines`);
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.command === 'help') { printHelp(); return; }
  const now = new Date();
  const rawItems = loadItemsCli(opts.dataDir, now);
  const { items, changes } = applyDetection(rawItems, now);
  const queue = buildQueue(items, now);

  if (opts.command === 'refresh') {
    if (opts.json) {
      console.log(JSON.stringify({ changes, queue }, null, 2));
      return;
    }
    if (changes.length === 0) {
      console.log('No stale/done changes detected.');
    } else {
      console.log(`Detected ${changes.length} change(s):`);
      for (const c of changes) console.log(`  ${c.id}: ${c.from} -> ${c.to}`);
    }
    console.log('');
    console.log(formatQueue(queue));
    return;
  }

  if (opts.command === 'next') {
    if (opts.json) {
      console.log(JSON.stringify(queue.nextAction, null, 2));
      return;
    }
    if (!queue.nextAction) { console.log('No next action.'); return; }
    const n = queue.nextAction;
    console.log(n.item.title);
    console.log(`  reason: ${n.reason}`);
    console.log(`  source: ${n.item.source.label}${n.item.link ? ` — ${n.item.link}` : ''}`);
    return;
  }

  if (opts.json) { console.log(JSON.stringify(queue, null, 2)); return; }
  console.log(formatQueue(queue));
}

main();
