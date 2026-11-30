import type { QueueItem } from '../types.js';

export interface BranchInput {
  name: string;
  lastCommit?: string;
  subject?: string;
  isDefault?: boolean;
}

/** Parse `git for-each-ref`-style lines: "name|lastCommitIso|subject". */
export function parseBranches(output: string, now: Date = new Date()): QueueItem[] {
  return output
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((line) => {
      const [name = '', lastCommit = '', ...rest] = line.split('|');
      const subject = rest.join('|').trim();
      return { name: name.trim(), lastCommit: lastCommit.trim(), subject };
    })
    .filter((b) => b.name.length > 0)
    .map((b) => {
      const isDefault = b.name === 'main' || b.name === 'master';
      const lastSeen = b.lastCommit || now.toISOString();
      return {
        id: `git-${b.name}`,
        source: { kind: 'git', label: 'Git branches' },
        title: `Branch: ${b.name}`,
        detail: b.subject || undefined,
        due: undefined,
        priority: isDefault ? 'low' : 'medium',
        status: 'open',
        link: `git://${b.name}`,
        tags: ['branch'],
        lastSeen,
        dedupeKey: `git:${b.name}`,
      } as QueueItem;
    });
}

/** Build branch items from structured input (e.g. from a git runner). */
export function branchesFromInput(branches: BranchInput[], now: Date = new Date()): QueueItem[] {
  return branches.map((b) => {
    const isDefault = b.isDefault ?? (b.name === 'main' || b.name === 'master');
    return {
      id: `git-${b.name}`,
      source: { kind: 'git', label: 'Git branches' },
      title: `Branch: ${b.name}`,
      detail: b.subject,
      priority: isDefault ? 'low' : 'medium',
      status: 'open',
      link: `git://${b.name}`,
      tags: ['branch'],
      lastSeen: b.lastCommit ?? now.toISOString(),
      dedupeKey: `git:${b.name}`,
    } as QueueItem;
  });
}
