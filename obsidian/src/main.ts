import { App, ItemView, Notice, Plugin, PluginSettingTab, Setting, WorkspaceLeaf } from 'obsidian';
import { loadItems, buildQueue, applyDetection, resolveDataDir } from '../../dist/core/index.js';
import type { QueueItem, NextAction } from '../../dist/core/index.js';
import { join, isAbsolute } from 'node:path';

const VIEW_TYPE = 'shelfcheck-queue';

export interface ShelfCheckSettings {
  dataDir: string;
}

const DEFAULT_SETTINGS: ShelfCheckSettings = { dataDir: 'data' };

export default class ShelfCheckPlugin extends Plugin {
  settings: ShelfCheckSettings = DEFAULT_SETTINGS;

  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE, (leaf) => new ShelfCheckView(leaf, this));
    this.addRibbonIcon('list-checks', 'ShelfCheck queue', () => this.activateView());
    this.addCommand({ id: 'open-queue', name: 'Open ShelfCheck queue', callback: () => this.activateView() });
    this.addCommand({ id: 'next-action', name: 'Show next action', callback: () => this.showNextAction() });
    this.addSettingTab(new ShelfCheckSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  private async activateView() {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0] ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  private dataDir(): string {
    const resolved = resolveDataDir(this.settings.dataDir, process.env).dataDir;
    const base = (this.app.vault.adapter as { basePath?: string }).basePath;
    return isAbsolute(resolved) ? resolved : (base ? join(base, resolved) : resolved);
  }

  computeForView(): { items: QueueItem[]; next: NextAction | null; warnings: string[] } {
    const { items, warnings } = loadItems(this.dataDir());
    const { items: detected } = applyDetection(items);
    const queue = buildQueue(detected);
    return { items: queue.items, next: queue.nextAction, warnings };
  }

  private showNextAction() {
    const { next } = this.computeForView();
    if (next) {
      new Notice(`ShelfCheck next: ${next.item.title}`);
    } else {
      new Notice('ShelfCheck: queue is empty');
    }
  }

  async refreshView() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view as ShelfCheckView;
      if (view && typeof view.render === 'function') await view.render();
    }
  }
}

class ShelfCheckView extends ItemView {
  plugin: ShelfCheckPlugin;

  constructor(leaf: WorkspaceLeaf, plugin: ShelfCheckPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'ShelfCheck'; }
  getIcon() { return 'list-checks'; }

  async onOpen() { await this.render(); }

  async render() {
    const container = this.contentEl;
    container.empty();
    const { items, next, warnings } = this.plugin.computeForView();

    const header = container.createDiv({ cls: 'shelfcheck-header' });
    header.createEl('h2', { text: 'ShelfCheck' });
    const refresh = header.createEl('button', { text: 'Refresh' });
    refresh.addEventListener('click', () => this.render());

    for (const w of warnings) container.createEl('p', { cls: 'shelfcheck-meta', text: `⚠ ${w}` });

    if (next) {
      const card = container.createDiv({ cls: 'shelfcheck-next' });
      card.createEl('h3', { text: next.item.title });
      card.createDiv({ cls: 'shelfcheck-reason', text: next.reason });
      const meta = card.createDiv({ cls: 'shelfcheck-meta' });
      meta.createSpan({ cls: 'shelfcheck-badge', text: next.item.priority });
      meta.createSpan({ cls: 'shelfcheck-badge', text: next.item.source.label });
      if (next.item.due) meta.createSpan({ text: ` due ${next.item.due}` });
      if (next.item.link) {
        const a = card.createEl('a', { text: 'Open source', href: next.item.link });
        a.setAttr('target', '_blank');
      }
    } else {
      container.createEl('p', { cls: 'shelfcheck-meta', text: 'Queue is empty.' });
    }

    for (const item of items) {
      const row = container.createDiv({ cls: 'shelfcheck-item' });
      row.createEl('div', { text: item.title });
      const meta = row.createDiv({ cls: 'shelfcheck-meta' });
      meta.createSpan({ cls: 'shelfcheck-badge', text: item.priority });
      meta.createSpan({ cls: 'shelfcheck-badge', text: item.source.label });
      meta.createSpan({ text: ` ${item.status}` });
      if (item.due) meta.createSpan({ text: ` · due ${item.due}` });
      if (item.link) {
        const a = row.createEl('a', { text: 'open', href: item.link });
        a.setAttr('target', '_blank');
      }
    }
  }
}

class ShelfCheckSettingTab extends PluginSettingTab {
  plugin: ShelfCheckPlugin;
  constructor(app: App, plugin: ShelfCheckPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName('Data directory')
      .setDesc('Folder containing todos.json, calendar.ics, tabs.json and branches.txt (relative to vault or absolute).')
      .addText((text) => text
        .setPlaceholder('data')
        .setValue(this.plugin.settings.dataDir)
        .onChange(async (value) => {
          this.plugin.settings.dataDir = value.trim() || 'data';
          await this.plugin.saveSettings();
          await this.plugin.refreshView();
        }));
  }
}
