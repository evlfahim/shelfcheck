import { describe, it, expect } from 'vitest';
import { parseTodos, parseIcs, parseBranches, branchesFromInput, parseTabs } from '../src/core/adapters';

const NOW = new Date('2026-11-30T12:00:00Z');

describe('todos adapter', () => {
  it('parses valid todos and skips invalid', () => {
    const items = parseTodos([
      { title: 'Write report', priority: 'high', due: '2026-12-01T00:00:00Z' },
      { title: '' },
      { nope: true },
      { title: 'Call mom', status: 'done' },
    ], NOW);
    expect(items).toHaveLength(2);
    expect(items[0]!.source.kind).toBe('todos');
    expect(items[0]!.priority).toBe('high');
    expect(items[1]!.status).toBe('done');
  });

  it('defaults priority/status for unknown values', () => {
    const [item] = parseTodos([{ title: 'x', priority: 'urgent', status: 'weird' }], NOW);
    expect(item!.priority).toBe('medium');
    expect(item!.status).toBe('open');
  });
});

describe('calendar adapter', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:abc-123',
    'SUMMARY:Team standup',
    'DTSTART:20261130T100000Z',
    'DESCRIPTION:Daily sync',
    'URL:https://example.com/standup',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:def-456',
    'SUMMARY:Dentist',
    'DTSTART;VALUE=DATE:20261201',
    'STATUS:CANCELLED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  it('parses VEVENTs into items', () => {
    const items = parseIcs(ics, NOW);
    expect(items).toHaveLength(2);
    expect(items[0]!.title).toBe('Team standup');
    expect(items[0]!.due).toBe('2026-11-30T10:00:00Z');
    expect(items[0]!.link).toBe('https://example.com/standup');
    expect(items[1]!.status).toBe('done');
    expect(items[1]!.due).toBe('2026-12-01');
  });

  it('handles folded lines', () => {
    const folded = 'BEGIN:VEVENT\nUID:x\nSUMMARY:A very long\n title here\nDTSTART:20261130T100000Z\nEND:VEVENT';
    const [item] = parseIcs(folded, NOW);
    expect(item!.title).toBe('A very longtitle here');
  });
});

describe('git adapter', () => {
  it('parses pipe-delimited branch lines', () => {
    const items = parseBranches('main|2026-11-29T10:00:00Z|initial\nfeature-x|2026-11-30T09:00:00Z|add thing', NOW);
    expect(items).toHaveLength(2);
    expect(items[0]!.priority).toBe('low');
    expect(items[1]!.priority).toBe('medium');
    expect(items[1]!.detail).toBe('add thing');
  });

  it('builds from structured input', () => {
    const items = branchesFromInput([{ name: 'main' }, { name: 'dev', subject: 'wip' }], NOW);
    expect(items[0]!.priority).toBe('low');
    expect(items[1]!.detail).toBe('wip');
  });
});

describe('tabs adapter', () => {
  it('parses exported tabs and dedupes by url', () => {
    const items = parseTabs([
      { title: 'Docs', url: 'https://a.com' },
      { title: 'Docs pinned', url: 'https://a.com', pinned: true },
      { title: 'News' },
    ], NOW);
    expect(items).toHaveLength(3);
    expect(items[0]!.dedupeKey).toBe('tab:https://a.com');
    expect(items[1]!.priority).toBe('low');
    expect(items[2]!.dedupeKey).toMatch(/^tab:tab-/);
  });
});
