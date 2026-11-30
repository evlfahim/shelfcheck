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
import { buildQueue, loadItems, applyDetection, resolveDataDir, exportSnapshot, importSnapshot } from '../core/index.js';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { QueueItem, Queue } from '../core/index.js';

const KNOWN = ['queue','next','refresh','export','import','help'] as const;
type KnownCommand = typeof KNOWN[number];

interface CliOptions {
  command: KnownCommand | 'unknown';
  rawCommand?: string;
  dataDir: string;
  json: boolean;
  out?: string;
  file?: string;
}

function parseArgs(argv: string[]): CliOptions {
  const args = [...argv];
  let command: string | undefined;
  let flagDir: string | undefined;
  let json = false;
  let out: string | undefined;
  let file: string | undefined;
  while (args.length > 0) {
    const a = args.shift()!;
    if (a === '--json') json = true;
    else if (a === '--data-dir') { const v = args[0]; if (v !== undefined && !v.startsWith('--')) flagDir = args.shift(); }
    else if (a.startsWith('--data-dir=')) flagDir = a.slice('--data-dir='.length);
    else if (a === '--out') { const v = args[0]; if (v !== undefined && !v.startsWith('--')) out = args.shift(); }
    else if (a.startsWith('--out=')) out = a.slice('--out='.length);
    else if (a === '--file') { const v = args[0]; if (v !== undefined && !v.startsWith('--')) file = args.shift(); }
    else if (a.startsWith('--file=')) file = a.slice('--file='.length);
    else if (a === '--help' || a === '-h') return { command: 'help', dataDir: 'data', json };
    else if (!command) command = a;
    // extra positional args are ignored
  }
  const { dataDir } = resolveDataDir(flagDir);
  if (!command) return { command: 'queue', dataDir, json, out, file };
  if ((KNOWN as readonly string[]).includes(command)) return { command: command as KnownCommand, dataDir, json, out, file };
  return { command: 'unknown', rawCommand: command, dataDir, json, out, file };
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
  shelfcheck export [--data-dir DIR] [--out FILE] [--json]
                                               Export queue snapshot (default: <data-dir>/snapshot.json)
  shelfcheck import [--data-dir DIR] [--file FILE] [--json]
                                               Import a snapshot and print the restored queue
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
  if (opts.command === 'unknown') {
    console.error(`error: unknown command '${opts.rawCommand}'`);
    console.error('');
    console.error('Run "shelfcheck help" for usage.');
    process.exitCode = 1;
    return;
  }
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

  if (opts.command === 'export') {
    const out = opts.out ?? join(opts.dataDir, 'snapshot.json');
    const snapshot = exportSnapshot(items, queue, now);
    writeFileSync(out, JSON.stringify(snapshot, null, 2));
    if (opts.json) { console.log(JSON.stringify({ out, snapshot }, null, 2)); return; }
    console.log(`Exported ${items.length} item(s) to ${out}`);
    return;
  }

  if (opts.command === 'import') {
    const file = opts.file ?? join(opts.dataDir, 'snapshot.json');
    if (!existsSync(file)) { console.error(`snapshot not found: ${file}`); process.exitCode = 1; return; }
    const parsed = importSnapshot(JSON.parse(readFileSync(file, 'utf8')));
    for (const w of parsed.warnings) console.error(`warning: ${w}`);
    const importedQueue = buildQueue(parsed.items, now);
    if (opts.json) { console.log(JSON.stringify({ file, warnings: parsed.warnings, queue: importedQueue }, null, 2)); return; }
    console.log(`Imported ${parsed.items.length} item(s) from ${file}`);
    console.log(formatQueue(importedQueue));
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
