# ShelfCheck

**One ranked "next action" for everything on your desk — open tabs, todos, calendar events and git branches — instead of a dashboard of separate lists.**

Local-first: no accounts, no paid services, no network. Everything lives in a plain local data directory.

![ShelfCheck dashboard — desktop](docs/screenshots/desktop.png)

![ShelfCheck dashboard — mobile](docs/screenshots/mobile.png)

## Why ShelfCheck?

| Tool | Shows | Misses |
| --- | --- | --- |
| Browser tab managers | Open tabs | What to do next |
| Todo apps | Todos | Calendar and repo state |
| Calendar apps | Events | Work items |
| Dashboards | Summaries | A single next action |
| Obsidian inbox notes | Notes | Live sources |

ShelfCheck merges all four sources into one ranked queue and ends in a single, actionable "next action" with a reason and a source link — so you stop browsing lists and start doing.

## Features

- Unified daily queue ranked by urgency, deadline and context
- One-click "next action" with a reason and source link
- Local-first storage (plain JSON / iCalendar / text files)
- Source adapters for todos, calendar (.ics), exported tabs and git branches
- Deduplication and stale/done detection
- CLI plus local web UI
- Obsidian plugin shell reusing the same core
- Export/import of queue state for backup and sync

## Requirements

- Node.js 20+
- npm

## Install

```sh
npm install
```

## Quick start

Create a data directory (default `./data`) with any of these files:

```
data/
  todos.json      # JSON array of todos
  calendar.ics    # iCalendar feed
  tabs.json       # JSON array of exported tabs
  branches.txt    # pipe-delimited "name|lastCommitIso|subject" lines
```

Example `todos.json`:

```json
[
  { "title": "Reply to Alice", "due": "2026-12-01", "priority": "high", "link": "mailto:alice@example.com" }
]
```

Example `branches.txt`:

```
feature/login|2026-11-30T10:00:00Z|Add login form
main|2026-11-29T09:00:00Z|Initial commit
```

Then run the CLI:

```sh
npm run cli -- queue          # full ranked queue + next action
npm run cli -- next           # just the next action
npm run cli -- refresh        # re-scan, mark stale/done, print queue
npm run cli -- export         # write <data-dir>/snapshot.json
npm run cli -- import         # restore a snapshot
```

Useful flags: `--data-dir DIR`, `--json`, `--out FILE` (export), `--file FILE` (import).

## Web UI

```sh
npm run server                # serves on http://localhost:4173
```

Environment / flags: `PORT`, `--port PORT`, `--data-dir DIR`, `SHELFCHECK_DATA_DIR`.

API endpoints:

- `GET /` — dashboard UI
- `GET /api/health` — `{ "ok": true }`
- `GET /api/queue` — ranked queue JSON (with per-item scores, warnings, detection changes)
- `GET /api/next` — next action JSON (or `null`)

## Data directory resolution

Highest wins:

1. `--data-dir DIR` flag
2. `SHELFCHECK_DATA_DIR` environment variable
3. `./data` (default)

## Export / import

```sh
npm run cli -- export --out backup.json
npm run cli -- import --file backup.json
```

Snapshots are versioned JSON with validation and warnings; import never overwrites your source files — it prints the restored queue.

## Tests

```sh
npm test              # vitest run
npm run typecheck     # tsc --noEmit
npm run build         # build core library to dist/core (ESM + .d.ts)
```

## Development

Layout:

- `src/core` — pure logic: types, queue merge/dedupe/rank, adapters, stale detection, config, snapshot
- `src/cli` — CLI shell
- `src/server` — local web server
- `src/ui` — dashboard HTML
- `obsidian/` — Obsidian plugin shell
- `tests/` — Vitest suite

## Obsidian plugin

The plugin lives in `obsidian/` and imports the built core (`dist/core`).

Build:

```sh
npm run build:obsidian        # builds core, then bundles the plugin with esbuild
```

This produces `obsidian/main.js` (CJS bundle) alongside `manifest.json` and `styles.css`.

Install into a vault:

1. Build the plugin (`npm run build:obsidian`).
2. Copy `obsidian/main.js`, `obsidian/manifest.json` and `obsidian/styles.css` into `<vault>/.obsidian/plugins/shelfcheck/`.
3. Enable "ShelfCheck" in Settings → Community plugins.
4. In the plugin settings, set the data directory (absolute path, or vault-relative path; env var `SHELFCHECK_DATA_DIR` is also honored).

The plugin adds a ribbon icon, an "Open ShelfCheck queue" command, a "Show next action" command (Notice) and a sidebar view rendering the hero next-action card plus the full ranked queue.

## Packaging the core library

```sh
npm run clean && npm run build
npm pack --dry-run
```

The package ships `dist/core` (ESM + type declarations) and `README.md`. Import it as:

```ts
import { loadItems, buildQueue, applyDetection } from 'shelfcheck';
```

## License

MIT
