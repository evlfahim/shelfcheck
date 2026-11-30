import type { QueueItem } from '../types.js';

/** Unfold an iCalendar content line (continuation lines start with a space). */
function unfold(ics: string): string[] {
  const raw = ics.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function parseDateValue(value: string): string | undefined {
  const v = value.trim();
  if (/^\d{8}$/.test(v)) return `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;
  if (/^\d{8}T\d{6}Z?$/.test(v)) {
    const iso = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T${v.slice(9, 11)}:${v.slice(11, 13)}:${v.slice(13, 15)}Z`;
    return iso;
  }
  return undefined;
}

function getProp(lines: string[], name: string): { value: string; params: Record<string, string> } | undefined {
  for (const line of lines) {
    const m = line.match(/^([A-Za-z0-9-]+)(?:;([^:]+))?:(.*)$/);
    if (!m || !m[1] || !m[3]) continue;
    if (m[1].toUpperCase() !== name.toUpperCase()) continue;
    const params: Record<string, string> = {};
    if (m[2]) {
      for (const p of m[2].split(';')) {
        const [k, v] = p.split('=');
        if (k) params[k.toUpperCase()] = (v ?? '').replace(/^"|"$/g, '');
      }
    }
    return { value: m[3] ?? '', params };
  }
  return undefined;
}

/** Parse an .ics string into calendar queue items (one per VEVENT). */
export function parseIcs(ics: string, now: Date = new Date()): QueueItem[] {
  const lines = unfold(ics);
  const items: QueueItem[] = [];
  let inEvent = false;
  let eventLines: string[] = [];
  const flush = () => {
    if (!inEvent || eventLines.length === 0) return;
    const uid = getProp(eventLines, 'UID')?.value ?? `event-${items.length}`;
    const summary = getProp(eventLines, 'SUMMARY')?.value ?? '(no title)';
    const dtstart = getProp(eventLines, 'DTSTART');
    const due = dtstart ? parseDateValue(dtstart.value) : undefined;
    const desc = getProp(eventLines, 'DESCRIPTION')?.value;
    const url = getProp(eventLines, 'URL')?.value;
    const status = getProp(eventLines, 'STATUS')?.value?.toUpperCase();
    const isDone = status === 'CANCELLED' || status === 'COMPLETED';
    items.push({
      id: `cal-${uid}`,
      source: { kind: 'calendar', label: 'Calendar' },
      title: summary,
      detail: desc,
      due,
      priority: 'medium',
      status: isDone ? 'done' : 'open',
      link: url,
      lastSeen: now.toISOString(),
      dedupeKey: `cal:${uid}`,
    });
    eventLines = [];
  };
  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === 'BEGIN:VEVENT') { inEvent = true; eventLines = []; continue; }
    if (upper === 'END:VEVENT') { flush(); inEvent = false; continue; }
    if (inEvent) eventLines.push(line);
  }
  flush();
  return items;
}
