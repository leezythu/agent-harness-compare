/* ============================================================
   Agent Harness 横向对比 — 单页渲染器
   读取 window.HARNESSES / CATEGORIES / DIMENSIONS / DECISION。
   单页长滚动 + 侧栏锚点导航 + scroll-spy 高亮 + 阅读进度条。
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
  spy: [],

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

    this.render();
    this.buildNav();
    this.wireInteractions();
    this.collectSpy();

    document.getElementById("menu-toggle").addEventListener("click", () => this.toggleMenu());
    this.el.scrim.addEventListener("click", () => this.toggleMenu(false));
    window.addEventListener("scroll", () => this.onScroll(), { passive: true });
    window.addEventListener("resize", () => this.collectSpy());
    this.onScroll();
  },

  toggleMenu(force) {
    const open = force === undefined ? !this.el.sidebar.classList.contains("open") : force;
    this.el.sidebar.classList.toggle("open", open);
    this.el.scrim.classList.toggle("open", open);
  },

  scrollToId(id) {
    const t = document.getElementById(id);
    if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
  },

  // ---------- render whole page ----------
  render() {
    let h = "";
    h += this.renderHero();
    h += this.renderMatrix();
    h += this.renderDimensions();
    h += this.renderProfiles();
    h += this.renderDecision();
    h += this.renderFooter();
    this.el.content.innerHTML = h;
    this.el.content.classList.add("fade-in");
    this.wireCopyButtons();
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

  renderHero() {
    let chips = "";
    HARNESSES.forEach(hh => {
      chips += `<div class="legend-chip h-${hh.id}" data-target="profile-${hh.id}">
        <div class="lc-name">${escapeHtml(hh.name)}</div>
        <div class="lc-vendor">${escapeHtml(hh.vendor)}</div>
        <div class="lc-tag">${escapeHtml(hh.tagline)}</div>
      </div>`;
    });
    return `<section id="overview" class="section hero" style="padding-top:6px">
      <div class="section-eyebrow">AGENT HARNESS · 横向对比</div>
      <h1>四个主流 <span class="g">Agent Harness</span>，<br>放进同一张表里逐维度对比</h1>
      <p class="hero-lede">同样是"让大模型自己读文件、写代码、跑命令"的 harness，<strong>Claude Code、OpenClaw、Hermes、OpenCode</strong> 走出了四条很不一样的路：闭源官方 vs 开源社区、单循环 vs client-server、绑定单一厂商 vs provider 无关、被动截断 vs 主动摘要。下面把它们在 16 个维度上一一摆开。</p>
      <div class="hero-meta">
        <span>◆ 16 个对比维度</span>
        <span>◆ 4 个 harness</span>
        <span>◆ 含选型决策表</span>
      </div>
      <div class="legend">${chips}</div>
      <p class="section-lede" style="margin-top:14px">点上面任意一张卡片可直接跳到它的画像；点矩阵里的维度名可跳到该维度的展开解读。</p>
    </section>`;
  },

  renderMatrix() {
    let head = `<th class="corner">维度 \\ Harness</th>`;
    HARNESSES.forEach(hh => {
      head += `<th class="harness-col h-${hh.id}">
        <div class="hc-name">${escapeHtml(hh.name)}</div>
        <div class="hc-vendor">${escapeHtml(hh.vendor)}</div>
      </th>`;
    });

    let body = "";
    let n = 0;
    CATEGORIES.forEach(cat => {
      body += `<tr class="cat-row"><td colspan="5">${escapeHtml(cat.label)}</td></tr>`;
      cat.dims.forEach(did => {
        const d = DIMENSIONS.find(x => x.id === did);
        if (!d) return;
        n++;
        let cells = `<td class="dim-name" data-target="dim-${d.id}">${escapeHtml(d.title)}</td>`;
        HARNESSES.forEach(hh => {
          cells += `<td class="cell">${inlineMd(d.cells[hh.id] || "—")}</td>`;
        });
        body += `<tr>${cells}</tr>`;
      });
    });

    return `<section id="matrix" class="section">
      <div class="section-eyebrow">01 · 一览</div>
      <h2>对比矩阵</h2>
      <p class="section-lede">${DIMENSIONS.length} 个维度 × 4 个 harness。这是全局速览，想看某一维度的来龙去脉，点左侧维度名跳到下面的详解。</p>
      <div class="matrix-wrap">
        <table class="matrix">
          <colgroup><col class="dim" /><col /><col /><col /><col /></colgroup>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </section>`;
  },

  renderDimensions() {
    let inner = "";
    let n = 0;
    CATEGORIES.forEach(cat => {
      inner += `<div class="dim-cat-label">${escapeHtml(cat.label)}</div>`;
      cat.dims.forEach(did => {
        const d = DIMENSIONS.find(x => x.id === did);
        if (!d) return;
        n++;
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
        inner += `<div id="dim-${d.id}" class="dim-block">
          <h3>${String(n).padStart(2, "0")} · ${escapeHtml(d.title)}</h3>
          <p class="dim-summary">${inlineMd(d.summary)}</p>
          <div class="dim-grid">${cards}</div>
          ${codeHtml}
        </div>`;
      });
    });
    return `<section id="dimensions" class="section">
      <div class="section-eyebrow">02 · 深挖</div>
      <h2>逐维度详解</h2>
      <p class="section-lede">每个维度先一句话说清"这条轴在比什么"，再给出四个 harness 的具体做法。</p>
      ${inner}
    </section>`;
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
    return `<section id="profiles" class="section">
      <div class="section-eyebrow">03 · 画像</div>
      <h2>选手画像</h2>
      <p class="section-lede">把每个 harness 单独拎出来：一句话定性，加上强项、代价、最适合的场景。</p>
      <div class="profiles">${cards}</div>
    </section>`;
  },

  renderDecision() {
    let rows = "";
    DECISION.forEach(r => {
      const hh = this.byId(r.pick);
      rows += `<div class="decision-row">
        <div class="dr-want">${inlineMd(r.want)}</div>
        <div class="dr-pick h-${r.pick}" data-target="profile-${r.pick}">${escapeHtml(hh ? hh.name : r.pick)}</div>
        <div class="dr-why">${inlineMd(r.why)}</div>
      </div>`;
    });
    return `<section id="choose" class="section">
      <div class="section-eyebrow">04 · 选型</div>
      <h2>如何选型</h2>
      <p class="section-lede">没有"最好"，只有"最合适"。按你最在意的诉求对号入座。</p>
      <div class="decision">${rows}</div>
      <div class="callout">
        <div class="callout-title">☤ 一条暗线：OpenClaw → Hermes</div>
        <p>四个里 <strong>OpenClaw 是 Hermes 的前身</strong>（迁移命令 <code>hermes claw migrate</code>）。对照这两代，能清楚看到同一支团队对"如何控制上下文增长"的思路演变：OpenClaw 在源头截断单条大输出、几乎不整段摘要；Hermes 改成累计到阈值就摘要整段历史，并把 prompt 缓存当成第一约束。</p>
      </div>
    </section>`;
  },

  renderFooter() {
    return `<footer class="site-foot">
      <p><strong>口径与来源</strong>：表中「核心代码」均直接摘自各自<strong>真实源码</strong>并标注 <code>文件:行号</code>——OpenCode 来自
      <a href="https://github.com/anomalyco/opencode" target="_blank" rel="noopener">anomalyco/opencode</a>（MIT）、OpenClaw 来自
      <a href="https://github.com/openclaw/openclaw" target="_blank" rel="noopener">openclaw/openclaw</a>（MIT），Hermes 与 Claude Code 来自本地源码。各项目持续迭代，细节以最新版本为准。</p>
      <p>本页为社区学习用途的横向对比，非任何项目的官方资料。基于 MIT 协议开源。</p>
    </footer>`;
  },

  // ---------- nav ----------
  buildNav() {
    let html = `<div class="nav-section-label">总览</div><ul class="nav-list">
      <li class="nav-item lead" data-target="overview"><span class="nav-num">○</span><span class="nav-title">总览与四位选手</span></li>
      <li class="nav-item lead" data-target="matrix"><span class="nav-num">▦</span><span class="nav-title">对比矩阵</span></li>
    </ul>`;

    let n = 0;
    html += `<div class="nav-section-label">逐维度详解</div><ul class="nav-list">`;
    CATEGORIES.forEach(cat => {
      cat.dims.forEach(did => {
        const d = DIMENSIONS.find(x => x.id === did);
        if (!d) return;
        n++;
        html += `<li class="nav-item" data-target="dim-${d.id}">
          <span class="nav-num">${String(n).padStart(2, "0")}</span>
          <span class="nav-title">${escapeHtml(d.title)}</span>
        </li>`;
      });
    });
    html += `</ul>`;

    html += `<div class="nav-section-label">画像与选型</div><ul class="nav-list">
      <li class="nav-item lead" data-target="profiles"><span class="nav-num">◆</span><span class="nav-title">选手画像</span></li>
      <li class="nav-item lead" data-target="choose"><span class="nav-num">✓</span><span class="nav-title">如何选型</span></li>
    </ul>`;

    this.el.nav.innerHTML = html;
    this.el.nav.querySelectorAll(".nav-item").forEach(item => {
      item.addEventListener("click", () => {
        this.scrollToId(item.dataset.target);
        this.toggleMenu(false);
      });
    });
  },

  wireInteractions() {
    this.el.content.querySelectorAll("[data-target]").forEach(elm => {
      elm.style.cursor = "pointer";
      elm.addEventListener("click", () => this.scrollToId(elm.dataset.target));
    });
  },

  // ---------- scroll-spy + progress ----------
  collectSpy() {
    const items = [...this.el.nav.querySelectorAll(".nav-item")];
    this.spy = items
      .map(el => ({ el, sec: document.getElementById(el.dataset.target) }))
      .filter(t => t.sec);
  },

  setActiveNav(el) {
    this.el.nav.querySelectorAll(".nav-item").forEach(n => n.classList.toggle("active", n === el));
  },

  onScroll() {
    // progress
    const docEl = document.documentElement;
    const total = docEl.scrollHeight - docEl.clientHeight;
    const pct = total > 0 ? (window.scrollY / total) * 100 : 0;
    this.el.progress.style.width = pct + "%";

    // spy: pick last target whose top is above the fold line
    if (!this.spy.length) return;
    const line = window.scrollY + 140;
    let active = this.spy[0];
    for (const t of this.spy) {
      const top = t.sec.getBoundingClientRect().top + window.scrollY;
      if (top <= line) active = t;
    }
    // near the very bottom → force-activate the last nav item
    if (window.innerHeight + window.scrollY >= docEl.scrollHeight - 4) {
      active = this.spy[this.spy.length - 1];
    }
    this.setActiveNav(active.el);
  },
};

document.addEventListener("DOMContentLoaded", () => app.init());
