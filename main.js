/* Plain JS, no build step. Reads the public shelf pages of a NeoDB user, no token.
 *
 * ```neodb
 * user: rexarski
 * shelf: progress                      (wishlist | progress | complete | dropped)
 * 在读: book                           (any "Heading: categories" line is a group)
 * 在看: tv, movie
 * ```
 * If NeoDB changes its HTML, parseShelf() is the only thing to fix.
 */
const { Plugin, PluginSettingTab, Setting, MarkdownRenderChild, requestUrl, setIcon } = require("obsidian");

const HOST = "https://neodb.social";
const TTL = 30 * 60 * 1000;
const MAX_PAGES = 5;
const CATEGORIES = ["book", "movie", "tv", "music", "podcast", "game", "performance"];
const SHELVES = ["wishlist", "progress", "complete", "dropped"];
const DEFAULT_GROUPS = [
  ["在读", ["book"]],
  ["在看", ["tv", "movie"]],
  ["在玩", ["game"]],
];

function parseConfig(source) {
  const cfg = { user: "rexarski", shelf: "progress", groups: [] };
  for (const line of source.split("\n")) {
    const m = line.match(/^\s*([^:：]+)[:：]\s*(.+?)\s*$/);
    if (!m) continue;
    const key = m[1].trim();
    if (key === "user" || key === "shelf") {
      cfg[key] = m[2];
      continue;
    }
    const cats = m[2].split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    const bad = cats.find((c) => !CATEGORIES.includes(c));
    if (bad) throw new Error(`Unknown category "${bad}". Use: ${CATEGORIES.join(", ")}`);
    cfg.groups.push([key, cats]);
  }
  if (!SHELVES.includes(cfg.shelf)) throw new Error(`Unknown shelf "${cfg.shelf}". Use: ${SHELVES.join(", ")}`);
  if (!cfg.groups.length) cfg.groups = DEFAULT_GROUPS;
  return cfg;
}

function parseShelf(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const main = doc.querySelector(".grid__main");
  if (!main) throw new Error("NeoDB page layout not recognised");
  const items = [];
  for (const card of main.querySelectorAll("article.item-card")) {
    const link = card.querySelector("h5 a[href]");
    if (!link) continue;
    const path = link.getAttribute("href");
    const cover = card.querySelector(".cover img")?.getAttribute("src");
    items.push({
      title: link.textContent.trim().replace(/\s+/g, " "),
      url: new URL(path, HOST).href,
      uuid: path.split("/").filter(Boolean).pop(),
      cover: cover ? new URL(cover, HOST).href : null,
      date: card.querySelector(".mark-date")?.textContent.trim() ?? "",
    });
  }
  // Cards present but none parsed means the markup moved: fail, don't show an empty shelf.
  if (!items.length && main.querySelector("article")) throw new Error("NeoDB item layout not recognised");
  return { items, hasNext: !!main.querySelector('nav.pagination a[rel="next"]') };
}

class ShelfView extends MarkdownRenderChild {
  constructor(el, plugin, cfg) {
    super(el);
    this.plugin = plugin;
    this.cfg = cfg;
  }

  onload() {
    this.load_(false);
  }

  async load_(force) {
    const el = this.containerEl;
    if (!el.childElementCount) el.createDiv({ cls: "neodb-note", text: "Loading NeoDB…" });
    el.addClass("is-loading");
    const cats = [...new Set(this.cfg.groups.flatMap(([, c]) => c))];
    const results = {};
    await Promise.all(
      cats.map(async (c) => (results[c] = await this.plugin.getShelf(this.cfg.user, this.cfg.shelf, c, force)))
    );
    el.removeClass("is-loading");
    this.render(results);
  }

  render(results) {
    const el = this.containerEl;
    const notes = this.plugin.notesByUuid();
    el.empty();
    for (const [heading, cats] of this.cfg.groups) {
      const items = cats.flatMap((c) => results[c].items);
      const head = el.createDiv({ cls: "neodb-head" });
      head.createSpan({ text: heading });
      head.createSpan({ cls: "neodb-count", text: String(items.length) });
      const row = el.createDiv({ cls: "neodb-row" });
      for (const item of items) this.renderCard(row, item, notes.get(item.uuid));
      if (!items.length) row.createDiv({ cls: "neodb-note", text: "Nothing here." });
    }
    const all = Object.values(results);
    const errors = [...new Set(all.map((r) => r.error).filter(Boolean))];
    const oldest = Math.min(...all.map((r) => r.at || Infinity));
    const foot = el.createDiv({ cls: "neodb-foot" });
    foot.createEl("a", {
      text: `@${this.cfg.user}`,
      href: `${HOST}/users/${encodeURIComponent(this.cfg.user)}/`,
    });
    if (oldest !== Infinity) foot.createSpan({ text: `Updated ${new Date(oldest).toLocaleString()}` });
    if (errors.length) foot.createSpan({ cls: "neodb-error", text: `Refresh failed: ${errors.join("; ")}` });
    const btn = foot.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "Refresh" } });
    setIcon(btn, "refresh-cw");
    btn.addEventListener("click", () => this.load_(true));
  }

  renderCard(row, item, note) {
    const tip = [item.title, item.date].filter(Boolean).join(" · ");
    const card = row.createEl("a", {
      cls: note ? "neodb-card has-note" : "neodb-card",
      href: note ? note.path : item.url,
      attr: { "aria-label": tip },
    });
    if (note) {
      card.addClass("internal-link");
      card.dataset.href = note.path;
    }
    const cover = card.createDiv({ cls: "neodb-cover" });
    if (item.cover) cover.createEl("img", { attr: { src: item.cover, alt: "", loading: "lazy" } });
    card.createDiv({ cls: "neodb-title", text: item.title });
  }
}

class NeoDBSettingTab extends PluginSettingTab {
  display() {
    const { containerEl } = this;
    containerEl.empty();
    // TODO: placeholder. Idea: a better way to share shelf contents than NeoDB's own.
    // When this gets real options, keep them apart from the shelf cache in data.json.
    new Setting(containerEl).setName("Sharing").setHeading();
    new Setting(containerEl)
      .setName("Share shelf contents")
      .setDesc("Not available yet. Options for sharing your shelves will go here.");
  }
}

module.exports = class NeoDBNow extends Plugin {
  async onload() {
    this.cache = (await this.loadData()) ?? {};
    this.pending = new Map();
    this.addSettingTab(new NeoDBSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("neodb", (source, el, ctx) => {
      el.addClass("neodb-now");
      try {
        ctx.addChild(new ShelfView(el, this, parseConfig(source)));
      } catch (e) {
        el.createDiv({ cls: "neodb-error", text: e.message });
      }
    });
  }

  /** Never rejects: on failure returns the last good copy plus an error. */
  getShelf(user, shelf, category, force) {
    const key = `${user}/${shelf}/${category}`;
    const hit = this.cache[key];
    if (!force && hit && Date.now() - hit.at < TTL) return Promise.resolve(hit);
    if (!this.pending.has(key)) {
      const job = this.fetchShelf(user, shelf, category)
        .then(async (items) => {
          this.cache[key] = { at: Date.now(), items };
          await this.saveData(this.cache);
          return this.cache[key];
        })
        .catch((e) => ({ at: hit?.at, items: hit?.items ?? [], error: e.message }))
        .finally(() => this.pending.delete(key));
      this.pending.set(key, job);
    }
    return this.pending.get(key);
  }

  async fetchShelf(user, shelf, category) {
    const items = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = `${HOST}/users/${encodeURIComponent(user)}/${shelf}/${category}/?page=${page}`;
      const res = await requestUrl({ url });
      const parsed = parseShelf(res.text);
      items.push(...parsed.items);
      if (!parsed.hasNext) break;
    }
    return items;
  }

  /** Vault notes that carry a neodb_uuid property, so their cards open the note. */
  notesByUuid() {
    const map = new Map();
    for (const file of this.app.vault.getMarkdownFiles()) {
      const uuid = this.app.metadataCache.getFileCache(file)?.frontmatter?.neodb_uuid;
      if (uuid) map.set(String(uuid), file);
    }
    return map;
  }
};
