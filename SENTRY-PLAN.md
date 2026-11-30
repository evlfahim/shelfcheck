# ShelfCheck

> A local-first daily queue that merges open tabs, todos, calendar events and git branches into one ranked “next action” instead of a dashboard of separate lists.

Task: ShelfCheck: local-first “what’s on my desk” app that merges open tabs, todos, calendar and git branches into one daily queue; better than dashboards by ending in the next action and later an Obsidian plugin #productivity #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Browser tab managers that show tabs but not what to do next
- Todo apps that ignore calendar and repo state
- Calendar apps that do not connect to work items
- Dashboards that summarize without ending in a single action
- Obsidian inbox-style notes that are not wired to live sources

## Features
- Unified daily queue ranked by urgency, deadline and context
- One-click “next action” with reason and source link
- Local-first storage with no accounts or paid services
- Source adapters for tabs, todos, calendar and git branches
- Deduplication and stale-item detection
- CLI plus local web UI
- Obsidian plugin wrapper that reuses the same core
- Export/import of queue state for backup and sync

## Stack
TypeScript/Node core library, plain web UI served locally, JSON/SQLite-free local storage, Vitest for tests

## Becoming a plugin
Keep all logic in src/core (pure functions + adapters); the web UI and Obsidian plugin are thin shells. Obsidian plugin imports the built core via ESM/CommonJS bundle, reads the same local data directory, and exposes a command/sidebar that renders the queue and opens the next action.

## Steps
- [x] 1. Initialize npm TypeScript project with Vitest and a src/core, src/ui, src/cli layout
- [x] 2. Add core types for QueueItem, Source, Priority and NextAction
- [x] 3. Implement queue merge/dedupe/rank logic with unit tests
- [x] 4. Add adapters for todos, calendar/.ics, git branches and exported tabs
- [x] 5. Add CLI command to print today's queue and next action
- [x] 6. Add local web server serving the UI and JSON API
- [x] 7. Build the web dashboard showing queue, reasons and source links
- [x] 8. Add stale/done detection and refresh command
- [x] 9. Add export/import and data-directory configuration
- [x] 10. Package core as a reusable library with a build script
- [x] 11. Create Obsidian plugin shell that imports the core and renders the queue
- [x] 12. Write README with run instructions and plugin packaging steps
- [x] 13. Parse CLI flags before and after the command (or normalize argv) so `--data-dir` works in any position
- [x] 14. Print usage/error and exit non-zero on unknown commands instead of silently running queue
- [x] 15. Handle EADDRINUSE in the web server with a clean error message and non-zero exit
- [ ] 16. Make `--help`/`help` print usage regardless of flag position
