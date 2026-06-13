# 设计文档：Agent Harness 横向对比站点

日期：2026-06-13 · 状态：已实现

## 目标

新开一个 GitHub 仓库 + GitHub Pages 教程站点，主题是把四个主流 Agent Harness
横向对比：**Claude Code、OpenClaw、Hermes、OpenCode**。

## 决策（经用户确认）

- 结构：**A** — 单页长滚动；大对比矩阵 + 逐维度深挖 + 选手画像 + 选型指南。
- 维度：**全量 ~15 个**（最终落到 16 个，分 5 组）。
- 语言：**中文**。
- 视觉：复用 `hermes-teardown` 暗色设计 token，保持作者站点风格一致。
- 仓库：`leezythu/agent-harness-compare`，公开 + GitHub Pages。

## 架构

纯静态、零构建、数据驱动的单页应用：

- `data/harnesses.js`：唯一的内容源。`HARNESSES`（画像）/ `CATEGORIES`（维度分组）/
  `DIMENSIONS`（逐维度对比，每个维度含一句话说明 + 四个 harness 的 cell）/ `DECISION`（选型表）。
- `js/app.js`：把数据渲染成「Hero+图例 / 对比矩阵 / 逐维度详解 / 选手画像 / 选型」五块，
  并实现侧栏锚点导航 + scroll-spy 高亮 + 阅读进度条 + 移动端抽屉。
- `css/style.css`：沿用 Hermes 站的设计 token；每个 harness 一个 accent 色
  （Claude Code=orange，OpenClaw=red，Hermes=gold，OpenCode=blue）。
- `scripts/bundle_single_file.py`：把 css/data/app 内联进一个 `harness-compare.html`，可离线分发。

## 16 个对比维度（分 5 组）

1. 定位与基础：定位与形态 · 开源与可获取性 · 实现语言/运行时
2. 架构与模型：架构拓扑 · Agent loop & 工具调用 · 模型/Provider
3. 上下文与记忆：上下文压缩 · prompt 缓存 · 记忆/跨会话
4. 扩展与权限：工具与权限 · 技能/命令/扩展 · MCP/外部工具
5. 编排·接口·韧性：子代理/并发 · 接口/多端 · 会话持久化/回滚 · 容错/韧性

## 口径

- Claude Code：CLI 文档 + 本地源码。
- Hermes / OpenClaw：Hermes 仓库 + 迁移文档 + 运行轨迹。
- OpenCode：官方文档 + `sst/opencode` 源码 + 公开架构解读。

社区学习用途，非任何项目官方资料；细节以各项目最新版本为准。
