"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ShelfCheckPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// ../dist/core/types.js
var PRIORITY_ORDER = ["critical", "high", "medium", "low"];
function priorityRank(p) {
  return PRIORITY_ORDER.indexOf(p);
}

// ../dist/core/queue.js
var SCORE_WEIGHTS = {
  priority: 100,
  dueSoon: 60,
  overdue: 80,
  freshness: 20
};
var PRIORITY_SCORE = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1
};
function parseTime(iso) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? NaN : t;
}
function dedupeItems(items) {
  const byKey = /* @__PURE__ */ new Map();
  const noKey = [];
  for (const item of items) {
    if (!item.dedupeKey) {
      noKey.push(item);
      continue;
    }
    const existing = byKey.get(item.dedupeKey);
    if (!existing) {
      byKey.set(item.dedupeKey, item);
      continue;
    }
    const winner = pickBetter(existing, item);
    byKey.set(item.dedupeKey, winner);
  }
  return [...noKey, ...byKey.values()];
}
function pickBetter(a, b) {
  const ra = priorityRank(a.priority);
  const rb = priorityRank(b.priority);
  if (ra !== rb)
    return ra < rb ? a : b;
  const ta = parseTime(a.lastSeen);
  const tb = parseTime(b.lastSeen);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb)
    return ta > tb ? a : b;
  return a;
}
function scoreItem(item, now = /* @__PURE__ */ new Date()) {
  if (item.status === "done" || item.status === "stale")
    return -1;
  let score = PRIORITY_SCORE[item.priority] * SCORE_WEIGHTS.priority;
  const nowMs = now.getTime();
  if (item.due) {
    const dueMs = parseTime(item.due);
    if (!Number.isNaN(dueMs)) {
      const hoursUntil = (dueMs - nowMs) / 36e5;
      if (hoursUntil < 0) {
        score += SCORE_WEIGHTS.overdue;
      } else if (hoursUntil <= 24) {
        score += SCORE_WEIGHTS.dueSoon * (1 - hoursUntil / 24);
      }
    }
  }
  const seenMs = parseTime(item.lastSeen);
  if (!Number.isNaN(seenMs)) {
    const ageHours = (nowMs - seenMs) / 36e5;
    if (ageHours >= 0 && ageHours < 24) {
      score += SCORE_WEIGHTS.freshness * (1 - ageHours / 24);
    }
  }
  return score;
}
function rankItems(items, now = /* @__PURE__ */ new Date()) {
  return [...items].sort((a, b) => scoreItem(b, now) - scoreItem(a, now));
}
function buildQueue(items, now = /* @__PURE__ */ new Date()) {
  const deduped = dedupeItems(items);
  const ranked = rankItems(deduped, now);
  const open = ranked.filter((i) => i.status === "open" || i.status === "snoozed");
  const next = open[0] ?? null;
  const nextAction = next ? {
    item: next,
    reason: buildReason(next, now),
    score: scoreItem(next, now),
    computedAt: now.toISOString()
  } : null;
  return { items: ranked, nextAction, generatedAt: now.toISOString() };
}
function buildReason(item, now) {
  const parts = [];
  if (item.due) {
    const dueMs = parseTime(item.due);
    if (!Number.isNaN(dueMs)) {
      const hours = (dueMs - now.getTime()) / 36e5;
      if (hours < 0)
        parts.push(`overdue by ${Math.round(-hours)}h`);
      else if (hours <= 24)
        parts.push(`due in ${Math.round(hours)}h`);
    }
  }
  parts.push(`${item.priority} priority`);
  parts.push(`from ${item.source.label}`);
  return parts.join(", ");
}

// ../dist/core/adapters/todos.js
var PRIORITIES = ["critical", "high", "medium", "low"];
var STATUSES = ["open", "done", "stale", "snoozed"];
function normPriority(p) {
  return PRIORITIES.includes(p) ? p : "medium";
}
function normStatus(s) {
  return STATUSES.includes(s) ? s : "open";
}
function parseTodos(raw, now = /* @__PURE__ */ new Date()) {
  const arr = Array.isArray(raw) ? raw : [];
  const nowIso = now.toISOString();
  return arr.filter((t) => !!t && typeof t === "object" && typeof t.title === "string" && t.title.trim().length > 0).map((t, i) => {
    const title = t.title.trim();
    const id = t.id ?? `todo-${i}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
    return {
      id,
      source: { kind: "todos", label: "Todos" },
      title,
      detail: t.detail,
      due: t.due,
      priority: normPriority(t.priority),
      status: normStatus(t.status),
      link: t.link,
      tags: t.tags,
      lastSeen: t.lastSeen ?? nowIso,
      dedupeKey: `todo:${id}`
    };
  });
}
function parseTodosJson(json, now) {
  return parseTodos(JSON.parse(json), now);
}

// ../dist/core/adapters/calendar.js
function unfold(ics) {
  const raw = ics.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("	")) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}
function parseDateValue(value) {
  const v = value.trim();
  if (/^\d{8}$/.test(v))
    return `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;
  if (/^\d{8}T\d{6}Z?$/.test(v)) {
    const iso = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T${v.slice(9, 11)}:${v.slice(11, 13)}:${v.slice(13, 15)}Z`;
    return iso;
  }
  return void 0;
}
function getProp(lines, name) {
  for (const line of lines) {
    const m = line.match(/^([A-Za-z0-9-]+)(?:;([^:]+))?:(.*)$/);
    if (!m || !m[1] || !m[3])
      continue;
    if (m[1].toUpperCase() !== name.toUpperCase())
      continue;
    const params = {};
    if (m[2]) {
      for (const p of m[2].split(";")) {
        const [k, v] = p.split("=");
        if (k)
          params[k.toUpperCase()] = (v ?? "").replace(/^"|"$/g, "");
      }
    }
    return { value: m[3] ?? "", params };
  }
  return void 0;
}
function parseIcs(ics, now = /* @__PURE__ */ new Date()) {
  const lines = unfold(ics);
  const items = [];
  let inEvent = false;
  let eventLines = [];
  const flush = () => {
    if (!inEvent || eventLines.length === 0)
      return;
    const uid = getProp(eventLines, "UID")?.value ?? `event-${items.length}`;
    const summary = getProp(eventLines, "SUMMARY")?.value ?? "(no title)";
    const dtstart = getProp(eventLines, "DTSTART");
    const due = dtstart ? parseDateValue(dtstart.value) : void 0;
    const desc = getProp(eventLines, "DESCRIPTION")?.value;
    const url = getProp(eventLines, "URL")?.value;
    const status = getProp(eventLines, "STATUS")?.value?.toUpperCase();
    const isDone = status === "CANCELLED" || status === "COMPLETED";
    items.push({
      id: `cal-${uid}`,
      source: { kind: "calendar", label: "Calendar" },
      title: summary,
      detail: desc,
      due,
      priority: "medium",
      status: isDone ? "done" : "open",
      link: url,
      lastSeen: now.toISOString(),
      dedupeKey: `cal:${uid}`
    });
    eventLines = [];
  };
  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === "BEGIN:VEVENT") {
      inEvent = true;
      eventLines = [];
      continue;
    }
    if (upper === "END:VEVENT") {
      flush();
      inEvent = false;
      continue;
    }
    if (inEvent)
      eventLines.push(line);
  }
  flush();
  return items;
}

// ../dist/core/adapters/git.js
function parseBranches(output, now = /* @__PURE__ */ new Date()) {
  return output.split("\n").map((l) => l.trim()).filter((l) => l.length > 0).map((line) => {
    const [name = "", lastCommit = "", ...rest] = line.split("|");
    const subject = rest.join("|").trim();
    return { name: name.trim(), lastCommit: lastCommit.trim(), subject };
  }).filter((b) => b.name.length > 0).map((b) => {
    const isDefault = b.name === "main" || b.name === "master";
    const lastSeen = b.lastCommit || now.toISOString();
    return {
      id: `git-${b.name}`,
      source: { kind: "git", label: "Git branches" },
      title: `Branch: ${b.name}`,
      detail: b.subject || void 0,
      due: void 0,
      priority: isDefault ? "low" : "medium",
      status: "open",
      link: `git://${b.name}`,
      tags: ["branch"],
      lastSeen,
      dedupeKey: `git:${b.name}`
    };
  });
}

// ../dist/core/adapters/tabs.js
function parseTabs(raw, now = /* @__PURE__ */ new Date()) {
  const arr = Array.isArray(raw) ? raw : [];
  const nowIso = now.toISOString();
  return arr.filter((t) => !!t && typeof t === "object" && typeof t.title === "string" && t.title.trim().length > 0).map((t, i) => {
    const title = t.title.trim();
    const id = t.id ?? `tab-${i}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
    return {
      id,
      source: { kind: "tabs", label: "Tabs" },
      title,
      link: t.url,
      priority: t.pinned ? "low" : "medium",
      status: "open",
      tags: t.pinned ? ["pinned"] : ["tab"],
      lastSeen: t.lastAccessed ?? nowIso,
      dedupeKey: `tab:${t.url ?? id}`
    };
  });
}
function parseTabsJson(json, now) {
  return parseTabs(JSON.parse(json), now);
}

// ../dist/core/load.js
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
function loadItems(dataDir, now = /* @__PURE__ */ new Date()) {
  const items = [];
  const warnings = [];
  const files = [
    { name: "todos.json", parse: parseTodosJson },
    { name: "calendar.ics", parse: parseIcs },
    { name: "tabs.json", parse: parseTabsJson },
    { name: "branches.txt", parse: parseBranches }
  ];
  for (const f of files) {
    const p = (0, import_node_path.join)(dataDir, f.name);
    if (!(0, import_node_fs.existsSync)(p))
      continue;
    try {
      items.push(...f.parse((0, import_node_fs.readFileSync)(p, "utf8"), now));
    } catch (e) {
      warnings.push(`could not parse ${f.name}: ${e.message}`);
    }
  }
  return { items, warnings };
}

// ../dist/core/stale.js
var DEFAULT_STALE_HOURS = 168;
function parseTime2(iso) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? NaN : t;
}
function detectStatus(item, now = /* @__PURE__ */ new Date(), opts = {}) {
  if (item.status === "done" || item.status === "stale")
    return item;
  const staleHours = opts.staleAfterHours ?? DEFAULT_STALE_HOURS;
  const nowMs = now.getTime();
  if (item.source.kind === "calendar" && item.due) {
    const dueMs = parseTime2(item.due);
    if (!Number.isNaN(dueMs) && dueMs < nowMs) {
      return { ...item, status: "done" };
    }
  }
  const seenMs = parseTime2(item.lastSeen);
  if (!Number.isNaN(seenMs) && (nowMs - seenMs) / 36e5 >= staleHours) {
    return { ...item, status: "stale" };
  }
  return item;
}
function applyDetection(items, now = /* @__PURE__ */ new Date(), opts = {}) {
  const changes = [];
  const out = items.map((item) => {
    const next = detectStatus(item, now, opts);
    if (next.status !== item.status) {
      changes.push({ id: item.id, from: item.status, to: next.status });
    }
    return next;
  });
  return { items: out, changes };
}

// ../dist/core/config.js
function resolveDataDir(flag, env = process.env) {
  if (flag && flag.trim().length > 0)
    return { dataDir: flag, source: "flag" };
  const fromEnv = env.SHELFCHECK_DATA_DIR;
  if (fromEnv && fromEnv.trim().length > 0)
    return { dataDir: fromEnv, source: "env" };
  return { dataDir: "data", source: "default" };
}

// src/main.ts
var import_node_path2 = require("node:path");
var VIEW_TYPE = "shelfcheck-queue";
var DEFAULT_SETTINGS = { dataDir: "data" };
var ShelfCheckPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = DEFAULT_SETTINGS;
  }
  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE, (leaf) => new ShelfCheckView(leaf, this));
    this.addRibbonIcon("list-checks", "ShelfCheck queue", () => this.activateView());
    this.addCommand({ id: "open-queue", name: "Open ShelfCheck queue", callback: () => this.activateView() });
    this.addCommand({ id: "next-action", name: "Show next action", callback: () => this.showNextAction() });
    this.addSettingTab(new ShelfCheckSettingTab(this.app, this));
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  async activateView() {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0] ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
  dataDir() {
    const resolved = resolveDataDir(this.settings.dataDir, process.env).dataDir;
    const base = this.app.vault.adapter.basePath;
    return (0, import_node_path2.isAbsolute)(resolved) ? resolved : base ? (0, import_node_path2.join)(base, resolved) : resolved;
  }
  computeForView() {
    const { items, warnings } = loadItems(this.dataDir());
    const { items: detected } = applyDetection(items);
    const queue = buildQueue(detected);
    return { items: queue.items, next: queue.nextAction, warnings };
  }
  showNextAction() {
    const { next } = this.computeForView();
    if (next) {
      new import_obsidian.Notice(`ShelfCheck next: ${next.item.title}`);
    } else {
      new import_obsidian.Notice("ShelfCheck: queue is empty");
    }
  }
  async refreshView() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view && typeof view.render === "function") await view.render();
    }
  }
};
var ShelfCheckView = class extends import_obsidian.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "ShelfCheck";
  }
  getIcon() {
    return "list-checks";
  }
  async onOpen() {
    await this.render();
  }
  async render() {
    const container = this.contentEl;
    container.empty();
    const { items, next, warnings } = this.plugin.computeForView();
    const header = container.createDiv({ cls: "shelfcheck-header" });
    header.createEl("h2", { text: "ShelfCheck" });
    const refresh = header.createEl("button", { text: "Refresh" });
    refresh.addEventListener("click", () => this.render());
    for (const w of warnings) container.createEl("p", { cls: "shelfcheck-meta", text: `\u26A0 ${w}` });
    if (next) {
      const card = container.createDiv({ cls: "shelfcheck-next" });
      card.createEl("h3", { text: next.item.title });
      card.createDiv({ cls: "shelfcheck-reason", text: next.reason });
      const meta = card.createDiv({ cls: "shelfcheck-meta" });
      meta.createSpan({ cls: "shelfcheck-badge", text: next.item.priority });
      meta.createSpan({ cls: "shelfcheck-badge", text: next.item.source.label });
      if (next.item.due) meta.createSpan({ text: ` due ${next.item.due}` });
      if (next.item.link) {
        const a = card.createEl("a", { text: "Open source", href: next.item.link });
        a.setAttr("target", "_blank");
      }
    } else {
      container.createEl("p", { cls: "shelfcheck-meta", text: "Queue is empty." });
    }
    for (const item of items) {
      const row = container.createDiv({ cls: "shelfcheck-item" });
      row.createEl("div", { text: item.title });
      const meta = row.createDiv({ cls: "shelfcheck-meta" });
      meta.createSpan({ cls: "shelfcheck-badge", text: item.priority });
      meta.createSpan({ cls: "shelfcheck-badge", text: item.source.label });
      meta.createSpan({ text: ` ${item.status}` });
      if (item.due) meta.createSpan({ text: ` \xB7 due ${item.due}` });
      if (item.link) {
        const a = row.createEl("a", { text: "open", href: item.link });
        a.setAttr("target", "_blank");
      }
    }
  }
};
var ShelfCheckSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName("Data directory").setDesc("Folder containing todos.json, calendar.ics, tabs.json and branches.txt (relative to vault or absolute).").addText((text) => text.setPlaceholder("data").setValue(this.plugin.settings.dataDir).onChange(async (value) => {
      this.plugin.settings.dataDir = value.trim() || "data";
      await this.plugin.saveSettings();
      await this.plugin.refreshView();
    }));
  }
};
