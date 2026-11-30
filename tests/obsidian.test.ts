import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(__dirname, '..');

describe('obsidian plugin shell', () => {
  beforeAll(() => {
    execSync('npm run build', { cwd: root, stdio: 'ignore' });
    execSync('node build.mjs', { cwd: join(root, 'obsidian'), stdio: 'ignore' });
  });

  it('ships manifest.json and styles.css', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'obsidian', 'manifest.json'), 'utf8'));
    expect(manifest.id).toBe('shelfcheck');
    expect(existsSync(join(root, 'obsidian', 'styles.css'))).toBe(true);
  });

  it('bundles main.js that includes the core queue logic', () => {
    const js = readFileSync(join(root, 'obsidian', 'main.js'), 'utf8');
    expect(js).toContain('ShelfCheck');
    expect(js).toContain('buildQueue');
  });

  it('main.js is loadable as CJS with obsidian stubbed', async () => {
    const { createRequire } = await import('node:module');
    const require = createRequire(join(root, 'obsidian', 'main.js'));
    const Module = await import('node:module');
    const M = Module.default as unknown as { _resolveFilename: Function; _load: Function };
    // stub obsidian module
    const stub = { Notice: class {}, Plugin: class {}, ItemView: class {}, PluginSettingTab: class {}, Setting: class {}, App: class {}, WorkspaceLeaf: class {} };
    const origResolve = M._resolveFilename;
    M._resolveFilename = function (request: string, ...args: unknown[]) {
      if (request === 'obsidian') return 'obsidian-stub';
      return origResolve.call(this, request, ...args);
    };
    const origLoad = M._load;
    M._load = function (request: string, ...args: unknown[]) {
      if (request === 'obsidian') return stub;
      return origLoad.call(this, request, ...args);
    };
    try {
      const mod = require(join(root, 'obsidian', 'main.js'));
      expect(mod.default).toBeDefined();
    } finally {
      M._resolveFilename = origResolve;
      M._load = origLoad;
    }
  });
});
