# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-11-30

First public release.

### Added

- Unified daily queue merging open tabs, todos, calendar events and git branches
- Ranking by urgency, deadline and context, with per-item scores
- One-click "next action" with a reason and source link
- Deduplication and stale/done detection
- Source adapters: todos (JSON), calendar (.ics), exported tabs (JSON), git branches (pipe-delimited text)
- CLI: `queue`, `next`, `refresh`, `export`, `import` (flags work in any position; unknown commands exit non-zero)
- Local web UI with JSON API (`/api/health`, `/api/queue`, `/api/next`)
- Local-first storage in a plain data directory (no accounts, no network)
- Export/import of queue state as versioned JSON snapshots
- Obsidian plugin shell reusing the built core (ribbon icon, commands, sidebar view)
- Core library build (ESM + type declarations) for reuse
