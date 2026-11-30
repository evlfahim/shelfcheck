import { build } from 'esbuild';
await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2020',
  external: ['obsidian', 'electron', 'node:fs', 'node:path', 'fs', 'path'],
  outfile: 'main.js',
  sourcemap: false,
});
console.log('built obsidian/main.js');
