/* ============================================================
   Agent Harness 横向对比 — 数据层
   window.HARNESSES   四个选手的画像
   window.CATEGORIES  维度分组（决定侧栏与正文分节顺序）
   window.DIMENSIONS  逐维度对比（矩阵的每一行 + 深挖卡片）
   window.DECISION    "如何选型" 决策表
   一切纯数据，渲染逻辑见 js/app.js
   ============================================================ */

window.HARNESSES = [
  {
    id: "claude-code",
    name: "Claude Code",
    vendor: "Anthropic · 闭源",
    accent: "orange",
    tagline: "官方、打磨度最高的编码 agent",
    oneLiner:
      "Anthropic 官方的编码 agent（CLI/TUI）——模型质量与工具编排打磨度最高，代价是闭源、深度绑定 Anthropic 生态。",
    strengths: [
      "模型质量与原生 `tool_use` 编排一流",
      "细粒度权限（allow/ask/deny）+ 多权限模式（plan/acceptEdits/bypass）",
      "subagents + **Agent Teams** + worktree 并行 + Agent View 看板",
      "成熟生态：8 类 hooks、MCP、插件、`/compact`、`/rewind` 检查点",
    ],
    weaknesses: [
      "闭源，核心 prompt 与逻辑不可改",
      "主要绑定 Anthropic 模型，按用量计费",
      "无法自托管核心，企业可控性弱于开源方案",
    ],
    bestFor: "想要最强、最省心的编码体验 + 官方支持 + 深度 IDE/CLI 集成。",
  },
  {
    id: "openclaw",
    name: "OpenClaw",
    vendor: "OpenClaw Foundation",
    accent: "red",
    tagline: "开源的多渠道私人 AI 助理框架",
    oneLiner:
      "开源（MIT，TypeScript，约 379k★）的私人 AI 助理框架：本地 Gateway 控制面 + 20+ 聊天渠道 + 每 agent 隔离会话与沙箱；Hermes 提供从它迁移的路径。",
    strengths: [
      "多渠道 inbox（WhatsApp/Telegram/Slack/飞书/微信…）+ 语音 + Canvas + 节点",
      "Gateway 控制面 + 多 agent 路由 + 分层工具策略 + 沙箱（non-main）",
      "`AGENTS.md`/`SOUL.md`/`TOOLS.md` 注入 + 技能市场 ClawHub",
    ],
    weaknesses: [
      "定位是「贴身私人助理」，不是专精编码的 CLI",
      "Gateway/守护进程 + 多渠道，部署运维偏重",
      "压缩阈值接近满窗（窗口 − 16K），长任务靠近上限才触发",
    ],
    bestFor: "想要一个跑在自己设备上、接管各路 IM 的自托管私人助理（own-your-data）。",
  },
  {
    id: "hermes",
    name: "Hermes",
    vendor: "可自托管",
    accent: "gold",
    tagline: "缓存信条 + 窄腰的生产级 harness",
    oneLiner:
      "单 ReAct 循环 +「窄腰」+「prompt 缓存神圣不可侵犯」的生产级、可自托管、provider 无关的 agent harness。",
    strengths: [
      "**provider 无关**：多 transport + fallback + 凭据轮换",
      "缓存驱动的成本控制；阈值（50%/64K）摘要压缩",
      "cron/kanban 跑持久长任务；技能 curator 自我改进",
      "多平台 gateway（CLI/IM/协作软件），可长期常驻",
    ],
    weaknesses: [
      "单循环而非多智能体编排框架",
      "自托管运维有门槛",
      "`delegate_task` 委派会阻塞父轮",
    ],
    bestFor: "想自托管、可移植、长期运行 + 自我改进的「私人 agent」。",
  },
  {
    id: "opencode",
    name: "OpenCode",
    vendor: "sst · 开源 MIT",
    accent: "blue",
    tagline: "开源 client-server 的终端编码 agent",
    oneLiner:
      "开源（Bun/TS）、client-server、provider 无关的终端编码 agent，配套 TUI/桌面/IDE/SDK 客户端生态。",
    strengths: [
      "**完全开源（MIT，~175k★）**，自定义皆 markdown，可深度定制",
      "Vercel AI SDK v6 + models.dev → **上百家 provider**",
      "客户端生态：TUI/桌面(Tauri)/VS Code/Web/SDK/HTTP API",
      "LSP 原生集成 + 一等 MCP 客户端 + 服务端会话持久",
    ],
    weaknesses: [
      "无内建长期记忆，靠 `AGENTS.md` 规则",
      "自动压缩偏被动（接近输入上限才触发）",
      "需自己运维 server 与客户端",
    ],
    bestFor: "想要开源可定制 + 多 provider + 终端优先 + 客户端/SDK 生态。",
  },
];

window.CATEGORIES = [
  { id: "positioning", label: "定位与基础", dims: ["form", "license", "runtime"] },
  { id: "architecture", label: "架构与模型", dims: ["topology", "loop", "provider"] },
  { id: "context", label: "上下文与记忆", dims: ["compaction", "cache", "memory"] },
  { id: "extensibility", label: "扩展与权限", dims: ["permissions", "skills", "mcp"] },
  { id: "orchestration", label: "编排 · 接口 · 韧性", dims: ["subagents", "interfaces", "sessions", "resilience"] },
];

window.DIMENSIONS = [
  {
    id: "form",
    cat: "positioning",
    title: "定位与形态",
    summary: "这套 harness 是为什么场景设计的、以什么形态运行。",
    cells: {
      "claude-code": "面向**编码**的官方 CLI/TUI；终端为主，另有 print/CI、IDE 集成与手机/网页远控。",
      "openclaw": "通用**个人助理** agent + 多端 gateway（IM 为主），也能写代码。",
      "hermes": "通用个人/编码 agent **harness** + 多平台 gateway，单循环为核心。",
      "opencode": "面向**编码**的开源 agent，终端优先，另配桌面/IDE/SDK 客户端。",
    },
  },
  {
    id: "license",
    cat: "positioning",
    title: "开源与可获取性",
    summary: "能不能拿到源码、怎么安装、是否锁定厂商账号。",
    cells: {
      "claude-code": "**闭源**；`npm i -g @anthropic-ai/claude-code`，需 Anthropic 账号或 API Key。",
      "openclaw": "**完全开源（MIT）**，`openclaw/openclaw`，约 379k★，`npm i -g openclaw`。",
      "hermes": "可自托管的成品（git/pip 部署），多平台运行。",
      "opencode": "**完全开源（MIT）**，`anomalyco/opencode`，约 175k★，npm/Homebrew 安装。",
    },
  },
  {
    id: "runtime",
    cat: "positioning",
    title: "实现语言 / 运行时",
    summary: "底层用什么语言与运行时实现，影响可读性与可改性。",
    cells: {
      "claude-code": "TypeScript / Node（打包后分发）。",
      "openclaw": "**TypeScript** monorepo（Node ≥22.19，pnpm）。",
      "hermes": "Python。",
      "opencode": "TypeScript / **Bun**（Turborepo monorepo，原生 SQLite）。",
    },
  },
  {
    id: "topology",
    cat: "architecture",
    title: "架构拓扑",
    summary: "进程是怎么组织的——单进程 CLI、常驻 gateway，还是 client-server。",
    cells: {
      "claude-code": "单进程 CLI/TUI（含 print 模式）；可起 remote-control 服务做远控。",
      "openclaw": "**本地 Gateway 控制面**（常驻 daemon）+ 每 agent 会话/沙箱；iOS/Android/桌面节点接入。",
      "hermes": "单同步 ReAct 循环 + 「窄腰」；可作 gateway 常驻。",
      "opencode": "**client-server**：Effect HttpApi + SSE 事件总线（GlobalBus），多客户端共享一个后端。",
    },
  },
  {
    id: "loop",
    cat: "architecture",
    title: "Agent loop & 工具调用",
    summary: "主循环如何推进、用什么机制让模型调用工具。",
    cells: {
      "claude-code": "多轮 `tool_use` 循环（Anthropic 原生）；plan/auto 模式。",
      "openclaw": "外层（可插 steering 消息）+ 内层 ReAct：流式 → 执行 `toolCall` → 回灌；畸形纯文本调用由 `tool-call-repair` 修复。",
      "hermes": "同步 ReAct，`ProviderTransport` 统一各家 fc 协议；迭代预算 + 可中断。",
      "opencode": "`SessionPrompt.loop` 状态机 + Vercel AI SDK **v6**（`streamText`）流式工具循环。",
    },
  },
  {
    id: "provider",
    cat: "architecture",
    title: "模型 / Provider 支持",
    summary: "能接哪些模型厂商、是否锁定单一 provider。",
    cells: {
      "claude-code": "主要 **Anthropic**（sonnet/opus/haiku）；可指向兼容代理。",
      "openclaw": "**provider 无关**：8 个内建 API 家族（anthropic/openai/google/mistral/azure…）+ 插件；主模型 → `fallbacks` 链 + auth profile 轮换。",
      "hermes": "**provider 无关**，多 transport（Anthropic/OpenAI/Gemini/Bedrock/Codex）+ fallback。",
      "opencode": "**provider 无关**：模型目录来自 **models.dev** + 内置 `@ai-sdk/*` 动态加载（上百家，非硬编码）。",
    },
  },
  {
    id: "compaction",
    cat: "context",
    title: "上下文管理 / 压缩",
    summary: "对话变长后怎么压：什么时候压、压哪一段、用不用模型摘要。",
    cells: {
      "claude-code": "自动 compaction（触发≈有效窗口 **−13K**）+ 手动 `/compact [focus]`；70% 只是质量下降提示。",
      "openclaw": "摘要式压缩：`用量 > 窗口 − reserveTokens`（默认 16K，floor 20K）触发，分块 LLM 摘要、保留近 ~20K、保护标识符/活跃工具对；阈值近满窗 → 比 Hermes(50%) 触发少。",
      "hermes": "真实 token 越 **50% / 64K** 触发中段摘要（辅助模型）+ 防抖动退避。",
      "opencode": "**双机制**：就地剪枝旧工具输出（保护近 2 轮/skill）+ 隐藏 summary agent 摘要头部；触发≈输入上限 **−20K**。",
    },
  },
  {
    id: "cache",
    cat: "context",
    title: "prompt 缓存策略",
    summary: "是否把 prompt 前缀缓存当成一等约束来省钱省延迟。",
    cells: {
      "claude-code": "缓存感知（含 cache-break 检测），按会话维持前缀。",
      "openclaw": "**一等关注**：Anthropic `cache_control` 断点 + `prompt_cache_key`/`retention`，保留稳定 system 前缀。",
      "hermes": "**缓存神圣不可侵犯**——系统提示每会话只建一次，压缩是唯一允许的失效点。",
      "opencode": "`ProviderTransform` **主动**给 Anthropic 系注入 `cacheControl` 断点（非只靠 SDK 默认）。",
    },
  },
  {
    id: "memory",
    cat: "context",
    title: "记忆 / 跨会话",
    summary: "跨会话记住项目与用户偏好的机制。",
    cells: {
      "claude-code": "`CLAUDE.md`（多层）+ 自动项目记忆（`~/.claude/projects`）+ 团队记忆同步。",
      "openclaw": "工作区注入 `AGENTS/SOUL/TOOLS/MEMORY.md` + `memory_search`/`memory_get`（**sqlite-vec 向量检索**）长期记忆。",
      "hermes": "`MEMORY.md`/`USER.md` 注入系统提示易变层；外部 provider 改注入用户消息以保缓存。",
      "opencode": "`AGENTS.md`（兼读 `CLAUDE.md`）项目/全局规则；会话级 summary，**无内建长期记忆**。",
    },
  },
  {
    id: "permissions",
    cat: "extensibility",
    title: "工具与权限",
    summary: "工具集怎么暴露、危险操作怎么把关。",
    cells: {
      "claude-code": "细粒度 allow/ask/deny + 权限模式（plan/acceptEdits/bypass）。",
      "openclaw": "**分层工具策略**（profile→global→agent→group→sender→sandbox→subagent 的 allow/deny）+ 沙箱（non-main）+ DM 配对。",
      "hermes": "工具 registry/toolsets 组成「窄腰」 + 审批；工具统一返回 JSON 字符串契约。",
      "opencode": "按 agent 配 permission（edit/bash…）；`plan` agent 只读。",
    },
  },
  {
    id: "skills",
    cat: "extensibility",
    title: "技能 / 命令 / 扩展",
    summary: "怎么把可复用的流程沉淀成技能、命令或插件。",
    cells: {
      "claude-code": "slash 命令 + 技能（`.claude/skills`）+ 自定义命令 + 插件 + **8 类 hooks**。",
      "openclaw": "`~/.openclaw/workspace/skills/<skill>/SKILL.md` + 技能市场 **ClawHub** + 插件 SDK。",
      "hermes": "`SKILL.md` 注入用户消息 + 后台 review fork 写技能 + **curator 自动归档**。",
      "opencode": "自定义 **agent/命令/技能皆 markdown**（内置 agent 在代码里）；远程配置 `.well-known/opencode`。",
    },
  },
  {
    id: "mcp",
    cat: "extensibility",
    title: "MCP / 外部工具接入",
    summary: "接入外部工具/服务（数据库、API、浏览器）的方式。",
    cells: {
      "claude-code": "一等 **MCP**（stdio/http/sse），按 scope 配置；`@资源` 引用。",
      "openclaw": "**一等 `mcp.servers`** + Gateway MCP loopback + channel/companion MCP server + 插件打包。",
      "hermes": "MCP + 插件，遵循**窄腰阶梯**（扩展码 > CLI+技能 > 服务门控 > 插件 > MCP > 核心）。",
      "opencode": "一等 **MCP 客户端**，带连接状态 UI。",
    },
  },
  {
    id: "subagents",
    cat: "orchestration",
    title: "子代理 / 并发 / 多代理",
    summary: "能不能派生子 agent、并行跑多个任务、做多智能体编排。",
    cells: {
      "claude-code": "subagents + **Agent Teams**（in-process/tmux）+ Agent View 看板 + worktree 并行。",
      "openclaw": "**多 agent 路由**（按渠道/账号/对端隔离 workspace + 会话）+ `sessions_spawn` 派生子会话。",
      "hermes": "`delegate_task` 派子 agent（**阻塞父轮**）+ cron/kanban 跑持久长任务。",
      "opencode": "主/子 agent（build/plan）；子 agent 独立**子 session + 独立上下文窗口**，支持后台 subagent。",
    },
  },
  {
    id: "interfaces",
    cat: "orchestration",
    title: "接口 / 多端",
    summary: "人从哪些入口和它交互。",
    cells: {
      "claude-code": "终端 TUI + print/CI + IDE 集成 + 手机/网页远控 + 语音。",
      "openclaw": "20+ 聊天渠道（WhatsApp/Telegram/Slack/飞书/微信/QQ…）+ 语音（Wake/Talk）+ Canvas + iOS/Android/桌面节点。",
      "hermes": "多平台 gateway（CLI/Telegram/Discord/Slack/飞书/微信…）+ ACP。",
      "opencode": "TUI（SolidJS）+ 桌面（Tauri）+ VS Code + Web + **SDK / HTTP API**。",
    },
  },
  {
    id: "sessions",
    cat: "orchestration",
    title: "会话持久化 / 回滚",
    summary: "会话怎么存、能不能恢复、能不能回到某个检查点。",
    cells: {
      "claude-code": "会话保存/恢复（`-c`/`-r`/`--fork-session`）+ `/rewind` 检查点回滚。",
      "openclaw": "每 agent `sessions.json` 索引 + 每会话 JSONL；key 形如 `agent:main:<渠道>:direct:<对端>`；`sessions_list/history/spawn` 工具。",
      "hermes": "**SQLite session + FTS5 检索**；压缩派生子 session（parent 链）。",
      "opencode": "**服务端会话**（Drizzle+SQLite，关终端不丢）；置顶(pinning)为客户端本地状态。",
    },
  },
  {
    id: "resilience",
    cat: "orchestration",
    title: "容错 / 韧性",
    summary: "限流、超时、模型过载时怎么扛。",
    cells: {
      "claude-code": "print 模式 `--fallback-model` / `--max-budget` / 重试；`api_retry` 事件流。",
      "openclaw": "主模型 → `fallbacks` 候选链 + auth profile 冷却轮换 + 重试。",
      "hermes": "**错误分类器 + 抖动退避 + 凭据轮换 + 多 provider fallback**（恢复后按轮切回主）。",
      "opencode": "AI SDK/Effect 重试（同一 provider）；**无自动 provider 切换/回退**。",
    },
  },
];

window.DECISION = [
  {
    want: "最强、最省心的编码体验 + 官方支持",
    pick: "claude-code",
    why: "模型质量、工具编排、IDE/CLI 集成最成熟；不在意闭源与按量计费。",
  },
  {
    want: "完全开源、可改、不锁 provider、终端优先",
    pick: "opencode",
    why: "MIT 开源 + models.dev 接上百家模型 + 客户端/SDK 生态，适合自己魔改。",
  },
  {
    want: "自托管、provider 无关、长期运行 + 自我改进的私人 agent",
    pick: "hermes",
    why: "缓存信条、容错、cron/kanban、技能 curator 都为长期个人助理设计。",
  },
  {
    want: "多渠道、跑在自己设备上的私人助理",
    pick: "openclaw",
    why: "20+ IM 渠道 + 语音/Canvas + Gateway + 多 agent，专为贴身私人助理设计；Hermes 是它的同类/迁移目标。",
  },
  {
    want: "理解这些 harness 的设计演化与取舍",
    pick: "openclaw",
    why: "OpenClaw 与 Hermes 同源（有迁移关系），对照能看清「控制上下文增长」「缓存」等关键取舍。",
  },
];
