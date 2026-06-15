/* ============================================================
   Agent Harness 横向对比 — 分页渲染器
   读取 window.HARNESSES / CATEGORIES / DIMENSIONS / DECISION / CODE。
   每个维度独立一页：总览 → 16 个维度 → 画像 → 选型。
   左侧目录 / 顶部底部翻页 / ← → 键 / URL hash 都能切页。
   ============================================================ */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function inlineMd(s) {
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

const CODE_KEYWORDS = new Set(
  ("def class return if elif else for while in not and or is None True False import from as with try except finally raise yield lambda async await global nonlocal pass break continue assert del self " +
   "function const let var new extends export type interface enum throw catch switch case default typeof instanceof void this super public private protected readonly static get set null undefined true false satisfies namespace of")
    .split(/\s+/)
);

// Tiny multi-language highlighter (Python / TS / JS / YAML). Tokenizes the raw
// source so HTML escaping happens per-token; keeps quotes/backslashes verbatim.
function highlightCode(code, lang) {
  const slash = ["ts", "js", "javascript", "typescript", "json"].includes(lang);
  const commentPat = slash ? "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/" : "#[^\\n]*";
  const re = new RegExp(
    "(" + commentPat + ")" +
    "|(\"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|`(?:\\\\.|[^`\\\\])*`)" +
    "|(\\b\\d[\\d_]*\\.?\\d*\\b)" +
    "|([A-Za-z_$][\\w$]*)" +
    "|(\\s+)" +
    "|([\\s\\S])",
    "g"
  );
  let out = "", m;
  while ((m = re.exec(code))) {
    if (m[1]) out += '<span class="tok-com">' + escapeHtml(m[1]) + "</span>";
    else if (m[2]) out += '<span class="tok-str">' + escapeHtml(m[2]) + "</span>";
    else if (m[3]) out += '<span class="tok-num">' + escapeHtml(m[3]) + "</span>";
    else if (m[4]) out += CODE_KEYWORDS.has(m[4]) ? '<span class="tok-kw">' + escapeHtml(m[4]) + "</span>" : escapeHtml(m[4]);
    else out += escapeHtml(m[5] != null ? m[5] : m[6]);
  }
  return out;
}

const app = {
  el: {},

  byId(id) { return this.harnessMap[id]; },

  init() {
    this._cid = 0;
    this.harnessMap = {};
    HARNESSES.forEach(h => { this.harnessMap[h.id] = h; });
    this.el.content = document.getElementById("content-inner");
    this.el.nav = document.getElementById("nav");
    this.el.progress = document.getElementById("progress-fill");
    this.el.sidebar = document.getElementById("sidebar");
    this.el.scrim = document.getElementById("scrim");

    this.buildPageDefs();
    this.render();
    this.buildNav();
    this.wireInteractions();
    this.wireCopyButtons();

    document.getElementById("menu-toggle").addEventListener("click", () => this.toggleMenu());
    this.el.scrim.addEventListener("click", () => this.toggleMenu(false));
    document.addEventListener("keydown", e => this.onKey(e));

    // open on the page named in the URL hash, else the first page
    const start = location.hash ? this.indexById[location.hash.slice(1)] : 0;
    this.goTo(start != null ? start : 0, { instant: true, noHash: true });
  },

  toggleMenu(force) {
    const open = force === undefined ? !this.el.sidebar.classList.contains("open") : force;
    this.el.sidebar.classList.toggle("open", open);
    this.el.scrim.classList.toggle("open", open);
  },

  // ---------- page model ----------
  buildPageDefs() {
    const defs = [{ id: "overview", kind: "overview", eyebrow: "AGENT HARNESS · 横向对比", navTitle: "总览与四位选手" }];
    let n = 0;
    const total = DIMENSIONS.length;
    CATEGORIES.forEach(cat => {
      cat.dims.forEach(did => {
        const d = DIMENSIONS.find(x => x.id === did);
        if (!d) return;
        n++;
        defs.push({ id: "dim-" + d.id, kind: "dim", d, eyebrow: cat.label, dimIndex: n, dimTotal: total, navTitle: d.title });
      });
    });
    defs.push({ id: "profiles", kind: "profiles", eyebrow: "画像 · PROFILES", navTitle: "选手画像" });
    defs.push({ id: "choose", kind: "choose", eyebrow: "选型 · DECISION", navTitle: "如何选型" });
    this.pageDefs = defs;
    this.indexById = {};
    defs.forEach((p, i) => { this.indexById[p.id] = i; });
  },

  goTo(i, opts) {
    opts = opts || {};
    const last = this.pageDefs.length - 1;
    i = Math.max(0, Math.min(last, i));
    this.idx = i;
    const cur = this.pageDefs[i];

    this.pageDefs.forEach((p, k) => {
      const sec = document.getElementById(p.id);
      if (sec) sec.classList.toggle("active", k === i);
    });

    // progress bar reflects page position
    const pct = last > 0 ? (i / last) * 100 : 100;
    this.el.progress.style.width = pct + "%";

    // active nav
    this.el.nav.querySelectorAll(".nav-item").forEach(it => {
      it.classList.toggle("active", it.dataset.page === cur.id);
    });

    if (!opts.noHash) history.replaceState(null, "", "#" + cur.id);

    // re-trigger the fade-in on the freshly shown page
    const sec = document.getElementById(cur.id);
    if (sec) { sec.classList.remove("pg-anim"); void sec.offsetWidth; sec.classList.add("pg-anim"); }

    window.scrollTo({ top: 0, behavior: opts.instant ? "auto" : "smooth" });
  },

  onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight") { this.goTo(this.idx + 1); }
    else if (e.key === "ArrowLeft") { this.goTo(this.idx - 1); }
  },

  // ---------- render ----------
  render() {
    let h = "";
    this.pageDefs.forEach((p, i) => { h += this.renderPage(p, i); });
    this.el.content.innerHTML = h;
  },

  renderPage(p, i) {
    let body = "";
    if (p.kind === "overview") body = this.renderOverview();
    else if (p.kind === "dim") body = this.renderDim(p);
    else if (p.kind === "profiles") body = this.renderProfiles();
    else if (p.kind === "choose") body = this.renderDecision();
    return `<section class="page" id="${p.id}">
      ${this.pagerTop(i)}
      ${body}
      ${this.pagerBottom(i)}
    </section>`;
  },

  pagerTop(i) {
    const p = this.pageDefs[i];
    const last = this.pageDefs.length - 1;
    const counter = p.kind === "dim"
      ? `维度 ${String(p.dimIndex).padStart(2, "0")} / ${p.dimTotal}`
      : `${i + 1} / ${this.pageDefs.length}`;
    const prev = i > 0 ? `data-page="${this.pageDefs[i - 1].id}"` : "disabled";
    const next = i < last ? `data-page="${this.pageDefs[i + 1].id}"` : "disabled";
    return `<div class="pager pager-top">
      <button class="pg-mini" ${prev}>← 上一页</button>
      <span class="pg-where">${escapeHtml(p.eyebrow || "")}<i>·</i>${counter}</span>
      <button class="pg-mini" ${next}>下一页 →</button>
    </div>`;
  },

  pagerBottom(i) {
    const last = this.pageDefs.length - 1;
    const prev = i > 0 ? this.pageDefs[i - 1] : null;
    const next = i < last ? this.pageDefs[i + 1] : null;
    const card = (p, dir, lbl) => p
      ? `<button class="pg-card ${dir}" data-page="${p.id}"><span>${lbl}</span><b>${escapeHtml(p.navTitle)}</b></button>`
      : `<span class="pg-card empty"></span>`;
    return `<div class="pager pager-bottom">
      ${card(prev, "prev", "← 上一页")}
      ${card(next, "next", "下一页 →")}
    </div>`;
  },

  renderOverview() {
    let chips = "";
    HARNESSES.forEach(hh => {
      chips += `<div class="legend-chip h-${hh.id}" data-page="profiles">
        <div class="lc-name">${escapeHtml(hh.name)}</div>
        <div class="lc-vendor">${escapeHtml(hh.vendor)}</div>
        <div class="lc-tag">${escapeHtml(hh.tagline)}</div>
      </div>`;
    });

    let toc = "";
    let n = 0;
    CATEGORIES.forEach(cat => {
      cat.dims.forEach(did => {
        const d = DIMENSIONS.find(x => x.id === did);
        if (!d) return;
        n++;
        toc += `<button class="toc-card" data-page="dim-${d.id}">
          <span class="toc-num">${String(n).padStart(2, "0")}</span>
          <span class="toc-body">
            <span class="toc-title">${escapeHtml(d.title)}</span>
            <span class="toc-cat">${escapeHtml(cat.label)}</span>
          </span>
        </button>`;
      });
    });

    return `<div class="hero">
      <div class="section-eyebrow">AGENT HARNESS · 横向对比</div>
      <h1>四个主流 <span class="g">Agent Harness</span>，<br>一页一个维度，逐页翻着看</h1>
      <p class="hero-lede">同样是"让大模型自己读文件、写代码、跑命令"的 harness，<strong>Claude Code、OpenClaw、Hermes、OpenCode</strong> 走出了四条很不一样的路：闭源官方 vs 开源社区、单进程 CLI vs client-server vs 常驻 Gateway、绑定单一厂商 vs provider 无关、早压上下文 vs 贴近满窗才压。下面按 <strong>16 个维度</strong>逐页展开，每页都给"为什么重要 → 四家做法 → 真实源码 → 一句话小结"。</p>
      <div class="hero-meta">
        <span>◆ 16 个对比维度</span>
        <span>◆ 4 个 harness</span>
        <span>◆ 每页配真实源码</span>
        <span>◆ 末页含选型决策</span>
      </div>
      <div class="legend">${chips}</div>
      <p class="how-read">用左侧目录、下方的"上一页 / 下一页"，或键盘 <kbd>←</kbd> <kbd>→</kbd> 翻页。点下面任意维度直接跳过去：</p>
      <div class="toc-grid">${toc}</div>
    </div>`;
  },

  renderDim(p) {
    const d = p.d;
    let cards = "";
    HARNESSES.forEach(hh => {
      cards += `<div class="dim-card h-${hh.id}">
        <div class="dc-name">${escapeHtml(hh.name)}</div>
        <div class="dc-body">${inlineMd(d.cells[hh.id] || "—")}</div>
      </div>`;
    });

    let codeHtml = "";
    const codeForDim = (window.CODE || {})[d.id];
    if (codeForDim) {
      let cc = "";
      HARNESSES.forEach(hh => {
        const snippets = codeForDim[hh.id];
        if (!snippets || !snippets.length) return;
        snippets.forEach(sn => { cc += this.renderCodeCard(hh, sn); });
      });
      if (cc) codeHtml = `<div class="dim-code"><div class="dim-code-label">核心代码 · 真实源码片段</div>${cc}</div>`;
    }

    const why = d.why ? `<div class="dim-why"><span class="dim-why-tag">为什么重要</span>${inlineMd(d.why)}</div>` : "";
    const takeaway = d.takeaway ? `<div class="dim-takeaway"><span class="dim-take-tag">一句话小结</span>${inlineMd(d.takeaway)}</div>` : "";

    return `<div class="dim-page">
      <div class="section-eyebrow">${escapeHtml(p.eyebrow)} · 维度 ${String(p.dimIndex).padStart(2, "0")}</div>
      <h2>${escapeHtml(d.title)}</h2>
      <p class="dim-summary">${inlineMd(d.summary)}</p>
      ${why}
      <div class="dim-grid-label">四家分别怎么做</div>
      <div class="dim-grid">${cards}</div>
      ${codeHtml}
      ${takeaway}
    </div>`;
  },

  renderCodeCard(hh, sn) {
    const cid = "code-" + (++this._cid);
    const hl = highlightCode(String(sn.code).replace(/\s+$/, ""), sn.lang || "text");
    return `<div class="code-card h-${hh.id}">
      <div class="code-cardhead">
        <span class="cc-harness">${escapeHtml(hh.name)}</span>
        ${sn.label ? `<span class="cc-label">${escapeHtml(sn.label)}</span>` : ""}
      </div>
      <div class="code-filebar">
        <span class="file-path">${escapeHtml(sn.file)}${sn.lines ? " · " + escapeHtml(sn.lines) : ""}</span>
        <button class="copy-btn" type="button" data-copy="${cid}">复制</button>
      </div>
      <pre><code id="${cid}" class="lang-${escapeHtml(sn.lang || "text")}">${hl}</code></pre>
      ${sn.explain ? `<div class="code-explain">${inlineMd(sn.explain)}</div>` : ""}
    </div>`;
  },

  wireCopyButtons() {
    this.el.content.querySelectorAll(".copy-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.copy);
        if (!target) return;
        const text = target.innerText;
        const done = () => {
          const prev = btn.textContent;
          btn.textContent = "已复制";
          btn.classList.add("copied");
          setTimeout(() => { btn.textContent = prev; btn.classList.remove("copied"); }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(done);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch (e) {}
          document.body.removeChild(ta); done();
        }
      });
    });
  },

  renderProfiles() {
    let cards = "";
    HARNESSES.forEach(hh => {
      const good = hh.strengths.map(s => `<li>${inlineMd(s)}</li>`).join("");
      const bad = hh.weaknesses.map(s => `<li>${inlineMd(s)}</li>`).join("");
      cards += `<div id="profile-${hh.id}" class="profile-card h-${hh.id}">
        <div class="pc-head"><span class="pc-name">${escapeHtml(hh.name)}</span><span class="pc-vendor">${escapeHtml(hh.vendor)}</span></div>
        <div class="pc-tag">${escapeHtml(hh.tagline)}</div>
        <div class="pc-one">${inlineMd(hh.oneLiner)}</div>
        <div class="pc-list-label">强项</div>
        <ul class="pc-list good">${good}</ul>
        <div class="pc-list-label">短板 / 代价</div>
        <ul class="pc-list bad">${bad}</ul>
        <div class="pc-best">最适合：<b>${escapeHtml(hh.bestFor)}</b></div>
      </div>`;
    });
    return `<div class="dim-page">
      <div class="section-eyebrow">画像 · PROFILES</div>
      <h2>选手画像</h2>
      <p class="dim-summary">把每个 harness 单独拎出来：一句话定性，加上强项、代价、最适合的场景。</p>
      <div class="profiles">${cards}</div>
    </div>`;
  },

  renderDecision() {
    let rows = "";
    DECISION.forEach(r => {
      const hh = this.byId(r.pick);
      rows += `<div class="decision-row">
        <div class="dr-want">${inlineMd(r.want)}</div>
        <div class="dr-pick h-${r.pick}" data-page="profiles">${escapeHtml(hh ? hh.name : r.pick)}</div>
        <div class="dr-why">${inlineMd(r.why)}</div>
      </div>`;
    });
    return `<div class="dim-page">
      <div class="section-eyebrow">选型 · DECISION</div>
      <h2>如何选型</h2>
      <p class="dim-summary">没有"最好"，只有"最合适"。按你最在意的诉求对号入座。</p>
      <div class="decision">${rows}</div>
      <div class="callout">
        <div class="callout-title">☤ 一条暗线：上下文怎么压</div>
        <p>四个 harness 最大的分歧，在"上下文怎么控制"。<strong>Hermes 最激进</strong>——累计到真实 token 的 50% 就摘要整段历史，并把 prompt 缓存当成不可侵犯的铁律；<strong>Claude Code、OpenCode、OpenClaw</strong> 则都贴近满窗才触发（窗口减去 13~20K 的安全余量），其中 OpenClaw 阈值最高、因此压得最少。Hermes 还提供从 OpenClaw 迁移的路径（<code>hermes claw migrate</code>），对照这两者能清楚看到"早压 vs 晚压"的取舍。</p>
      </div>
      ${this.renderFootNote()}
    </div>`;
  },

  renderFootNote() {
    return `<div class="site-foot">
      <p><strong>口径与来源</strong>：每个维度的「核心代码」均直接摘自各自<strong>真实源码</strong>并标注 <code>文件:行号</code>——OpenCode 来自
      <a href="https://github.com/anomalyco/opencode" target="_blank" rel="noopener">anomalyco/opencode</a>（MIT）、OpenClaw 来自
      <a href="https://github.com/openclaw/openclaw" target="_blank" rel="noopener">openclaw/openclaw</a>（MIT）、Hermes 来自
      <a href="https://github.com/NousResearch/hermes-agent" target="_blank" rel="noopener">NousResearch/hermes-agent</a>（MIT），Claude Code 来自本地源码。各项目持续迭代，细节以最新版本为准。</p>
      <p>本页为社区学习用途的横向对比，非任何项目的官方资料。基于 MIT 协议开源。</p>
    </div>`;
  },

  // ---------- nav ----------
  buildNav() {
    let html = `<div class="nav-section-label">总览</div><ul class="nav-list">
      <li class="nav-item lead" data-page="overview"><span class="nav-num">○</span><span class="nav-title">总览与四位选手</span></li>
    </ul>`;

    let n = 0;
    let lastCat = null;
    CATEGORIES.forEach(cat => {
      html += `<div class="nav-section-label">${escapeHtml(cat.label)}</div><ul class="nav-list">`;
      cat.dims.forEach(did => {
        const d = DIMENSIONS.find(x => x.id === did);
        if (!d) return;
        n++;
        html += `<li class="nav-item" data-page="dim-${d.id}">
          <span class="nav-num">${String(n).padStart(2, "0")}</span>
          <span class="nav-title">${escapeHtml(d.title)}</span>
        </li>`;
      });
      html += `</ul>`;
    });

    html += `<div class="nav-section-label">画像与选型</div><ul class="nav-list">
      <li class="nav-item lead" data-page="profiles"><span class="nav-num">◆</span><span class="nav-title">选手画像</span></li>
      <li class="nav-item lead" data-page="choose"><span class="nav-num">✓</span><span class="nav-title">如何选型</span></li>
    </ul>`;

    this.el.nav.innerHTML = html;
    this.el.nav.querySelectorAll(".nav-item").forEach(item => {
      item.addEventListener("click", () => {
        const idx = this.indexById[item.dataset.page];
        if (idx != null) this.goTo(idx);
        this.toggleMenu(false);
      });
    });
  },

  wireInteractions() {
    this.el.content.querySelectorAll("[data-page]").forEach(elm => {
      elm.addEventListener("click", () => {
        if (elm.hasAttribute("disabled")) return;
        const idx = this.indexById[elm.dataset.page];
        if (idx != null) this.goTo(idx);
      });
    });
  },
};

document.addEventListener("DOMContentLoaded", () => app.init());
