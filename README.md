# Agent Harness 横向对比

把四个主流 **Agent Harness** 放在同一张表里逐维度对比：

- **Claude Code**（Anthropic，闭源官方编码 agent）
- **OpenClaw**（Hermes 的前身，多端个人助理 agent）
- **Hermes**（可自托管、provider 无关的生产级 harness）
- **OpenCode**（`sst/opencode`，开源 client-server 终端编码 agent）

从架构拓扑、模型/Provider、上下文压缩、prompt 缓存、记忆、工具与权限、技能扩展、MCP、子代理编排、多端接口、会话持久化到容错韧性，共 **16 个维度**，并附一张「如何选型」决策表。

## 在线阅读

👉 **<https://leezythu.github.io/agent-harness-compare/>**

或下载单文件 [`harness-compare.html`](harness-compare.html)，双击即可离线打开（无需服务器）。

## 本地预览

纯静态站点，零依赖。任意静态服务器即可：

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080
```

## 项目结构

```
agent-harness-compare/
├── index.html              # 页面骨架
├── css/style.css           # 暗色主题样式（每个 harness 一个 accent 色）
├── js/app.js               # 单页渲染器 + 侧栏 scroll-spy 导航
├── data/harnesses.js       # 全部内容：选手画像 / 维度矩阵 / 选型表（纯数据）
├── assets/favicon.svg
├── scripts/bundle_single_file.py  # 打包成单文件 harness-compare.html
└── harness-compare.html    # 打包产物（可独立分发）
```

想改内容？基本只动 `data/harnesses.js`：

- `HARNESSES`：四个选手的画像（一句话定性、强项、短板、最适合场景）
- `CATEGORIES`：维度分组（决定侧栏与正文分节顺序）
- `DIMENSIONS`：每个维度一行，含一句话说明与四个 harness 的具体做法
- `DECISION`：选型决策表

改完重新打包：

```bash
python3 scripts/bundle_single_file.py
```

## 口径与来源

- **Claude Code** — 依据其 [CLI 文档](https://code.claude.com/docs/en/cli-reference)与本地源码。
- **Hermes / OpenClaw** — 依据 Hermes 仓库、`hermes claw migrate` 迁移文档与运行轨迹。
- **OpenCode** — 依据 [官方文档](https://opencode.ai/docs/)、[`sst/opencode`](https://github.com/sst/opencode) 源码与公开架构解读。

各项目均在持续迭代，细节请以最新版本为准。本页为社区学习用途的横向对比，**非任何项目的官方资料**。

## License

[MIT](LICENSE)。设计语言沿用同作者的 [Hermes 拆解](https://github.com/leezythu/hermes-teardown) 教程站。
