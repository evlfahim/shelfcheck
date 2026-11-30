import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'shelfcheck-cli-'));
  writeFileSync(join(dir, 'todos.json'), JSON.stringify([{ title: 'Do the thing', priority: 'high' }]));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('CLI', () => {
  it('prints queue and next action', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', 'queue', '--data-dir', dir], { encoding: 'utf8' });
    expect(out).toContain('NEXT ACTION: Do the thing');
    expect(out).toContain('Queue:');
  });
  it('prints next action as JSON', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', 'next', '--data-dir', dir, '--json'], { encoding: 'utf8' });
    const parsed = JSON.parse(out);
    expect(parsed.item.title).toBe('Do the thing');
    expect(parsed.reason).toBeTruthy();
  });
});

describe('CLI refresh', () => {
  it('reports stale changes', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', 'refresh', '--data-dir', dir, '--json'], { encoding: 'utf8' });
    const parsed = JSON.parse(out);
    expect(parsed).toHaveProperty('changes');
    expect(parsed).toHaveProperty('queue');
  });
});

describe('CLI flag position', () => {
  it('accepts --data-dir before the command', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', '--data-dir', dir, 'queue'], { encoding: 'utf8' });
    expect(out).toContain('NEXT ACTION: Do the thing');
  });
  it('accepts --data-dir=DIR before the command', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', `--data-dir=${dir}`, 'next'], { encoding: 'utf8' });
    expect(out).toContain('Do the thing');
  });
  it('accepts --json before the command', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', '--json', 'queue', '--data-dir', dir], { encoding: 'utf8' });
    expect(JSON.parse(out)).toHaveProperty('items');
  });
});

describe('CLI unknown command', () => {
  it('prints error and exits non-zero', () => {
    let code = 0; let err = '';
    try {
      execFileSync('npx', ['tsx', 'src/cli/index.ts', 'bogus', '--data-dir', dir], { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] });
    } catch (e: any) {
      code = e.status; err = e.stderr?.toString() ?? '';
    }
    expect(code).not.toBe(0);
    expect(err).toContain("unknown command 'bogus'");
  });
});

describe('CLI help flag position', () => {
  it('prints usage for --help before the command', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', '--help', 'queue'], { encoding: 'utf8' });
    expect(out).toContain('Usage:');
  });
  it('prints usage for --help after the command', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', 'queue', '--help'], { encoding: 'utf8' });
    expect(out).toContain('Usage:');
  });
  it('prints usage for help with flags in any position', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', 'help', '--data-dir', dir, '--json'], { encoding: 'utf8' });
    expect(out).toContain('Usage:');
  });
  it('prints usage for --help with unknown command', () => {
    const out = execFileSync('npx', ['tsx', 'src/cli/index.ts', 'bogus', '--help'], { encoding: 'utf8' });
    expect(out).toContain('Usage:');
  });
});
