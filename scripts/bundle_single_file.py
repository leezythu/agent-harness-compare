#!/usr/bin/env python3
"""Bundle the multi-file site into ONE standalone harness-compare.html.

Inlines css/style.css into <style>, and data/harnesses.js + js/app.js into
<script> blocks. The favicon SVG is inlined as a data URI.
Result: double-click to open, no server, no relative paths.
"""
import base64
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "harness-compare.html"

css = (ROOT / "css/style.css").read_text(encoding="utf-8")
js_data = (ROOT / "data/harnesses.js").read_text(encoding="utf-8")
js_code = (ROOT / "data/code.js").read_text(encoding="utf-8")
js_app = (ROOT / "js/app.js").read_text(encoding="utf-8")
favicon = (ROOT / "assets/favicon.svg").read_text(encoding="utf-8")


def safe_js(s):
    """Neutralize any literal </script> that could prematurely close a block."""
    return s.replace("</script>", "<\\/script>")


favicon_b64 = base64.b64encode(favicon.encode("utf-8")).decode("ascii")

html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Agent Harness 横向对比 — Claude Code · OpenClaw · Hermes · OpenCode</title>
  <meta name="description" content="把四个主流 Agent Harness（Claude Code、OpenClaw、Hermes、OpenCode）放在同一张表里逐维度对比，并给出选型建议。" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,{favicon_b64}" />
  <style>
{css}
  </style>
</head>
<body>
  <button id="menu-toggle" class="menu-toggle" aria-label="Toggle menu">☰</button>
  <div id="scrim" class="scrim"></div>

  <div class="progress-bar"><div id="progress-fill" class="progress-bar-fill"></div></div>

  <div class="layout">
    <aside id="sidebar" class="sidebar">
      <div class="brand">
        <div class="brand-title" onclick="window.scrollTo({{top:0,behavior:'smooth'}})">
          <span class="brand-mark">▦</span> Harness 对比
        </div>
        <div class="brand-sub">claude code · openclaw · hermes · opencode</div>
      </div>
      <nav id="nav"></nav>
    </aside>

    <main class="content">
      <div id="content-inner" class="content-inner"></div>
    </main>
  </div>

  <script>
{safe_js(js_data)}
  </script>
  <script>
{safe_js(js_code)}
  </script>
  <script>
{safe_js(js_app)}
  </script>
</body>
</html>
"""

OUT.write_text(html, encoding="utf-8")
print(f"Wrote {OUT}  ({len(html.encode('utf-8')) / 1024:.0f} KB)")
