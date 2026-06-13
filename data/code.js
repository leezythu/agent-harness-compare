/* ============================================================
   核心代码片段 — 直接摘自各 harness 的真实源码
   window.CODE[dimensionId][harnessId] = [ { label, file, lines, lang, code, explain }, ... ]
   口径：
     - OpenCode  : sst/opencode（MIT，本地 clone）
     - Hermes    : 本地 hermes-agent 源码
     - Claude Code: 本地 claude-code 源码（Anthropic 官方 CLI）
     - OpenClaw  : 无公开/本地源码（内部产品）。以下用 ClawMark 评测台配置 +
                   生产轨迹证据 + 迁移脚本佐证，均已剔除任何密钥/个人信息。
   ============================================================ */

window.CODE = {
  // ---------------- Agent loop & 工具调用 ----------------
  loop: {
    "claude-code": [
      {
        label: "主循环 queryLoop",
        file: "claude-code/src/query.ts",
        lines: "306–321",
        lang: "ts",
        code: `while (true) {
  let { toolUseContext } = state
  const {
    messages,
    autoCompactTracking,
    maxOutputTokensRecoveryCount,
    hasAttemptedReactiveCompact,
    maxOutputTokensOverride,
    pendingToolUseSummary,
    stopHookActive,
    turnCount,
  } = state
  // 每轮：autoCompactIfNeeded() → callModel() → runTools()，
  // 然后 state = next 再次进入，直到助手不再返回 tool_use 块
}`,
        explain: "`while(true)` 的 ReAct 主循环：每轮先按需压缩，再调用模型、跑工具，直到没有 tool_use 块才退出。",
      },
      {
        label: "工具分发 runTools",
        file: "claude-code/src/services/tools/toolOrchestration.ts",
        lines: "19–37",
        lang: "ts",
        code: `export async function* runTools(
  toolUseMessages: ToolUseBlock[],
  assistantMessages: AssistantMessage[],
  canUseTool: CanUseToolFn,
  toolUseContext: ToolUseContext,
): AsyncGenerator<MessageUpdate, void> {
  let currentContext = toolUseContext
  for (const { isConcurrencySafe, blocks } of partitionToolCalls(
    toolUseMessages,
    currentContext,
  )) {
    if (isConcurrencySafe) {
      // 只读工具并发执行，写操作串行执行
      ...
    }
  }
}`,
        explain: "按「并发安全」把工具调用分区：只读工具并发跑、改动类工具串行跑，权限检查 `canUseTool` 一路透传。",
      },
    ],
    "openclaw": [
      {
        label: "评测台 shell 调用 OpenClaw CLI（无本体源码）",
        file: "ClawMark/src/clawmark/orchestrator.py",
        lines: "248–258",
        lang: "python",
        code: `async def _send_to_agent(self, *, message: str, timeout_sec: int) -> ExecResult:
    msg_escaped = shlex.quote(message)
    cmd = (
        f"openclaw agent --local"
        f" --session-id {self.session_id}"
        f" --message {msg_escaped}"
        f" --json"
        f" --timeout {timeout_sec}"
    )
    return await self.sandbox.exec(cmd, timeout_sec=timeout_sec + 60)`,
        explain: "工作区里没有 OpenClaw 本体源码；ClawMark 评测台是 shell 进 `openclaw agent --local` CLI。循环只能从轨迹观察。",
      },
      {
        label: "生产轨迹证据：原生 tool_calls + 会话编排工具",
        file: "openclaw_incremental_data/openclaw_traces.json",
        lines: "subtype/tools 统计",
        lang: "js",
        code: `// 来自 OpenClaw 生产轨迹（已脱敏统计）
"subtype_counts": {
  "openclaw_native":    10805,  // 原生 OpenAI 式 tool_calls + role:tool
  "hermes_on_openclaw":  1096,
  "openclaw_by_tools":    100
},
"openclaw-specific tools": ["agents_list", "sessions_spawn", "sessions_list", "canvas"]`,
        explain: "轨迹里压倒性是**原生 `tool_calls`**（不是 XML special-token——那是 claw-eval 的兜底解析）；工具面还含 sessions_spawn 等会话编排工具。",
      },
    ],
    "hermes": [
      {
        label: "主循环 run_conversation",
        file: "hermes-agent/run_agent.py",
        lines: "8469–8490",
        lang: "python",
        code: `while (api_call_count < self.max_iterations and self.iteration_budget.remaining > 0) or self._budget_grace_call:
    self._checkpoint_mgr.new_turn()
    if self._interrupt_requested:
        interrupted = True
        _turn_exit_reason = "interrupted_by_user"
        break
    api_call_count += 1
    self._api_call_count = api_call_count
    self._touch_activity(f"starting API call #{api_call_count}")
    if self._budget_grace_call:
        self._budget_grace_call = False
    elif not self.iteration_budget.consume():
        ...  # 预算耗尽：给模型最后一次 grace call 后退出`,
        explain: "同步 ReAct 循环，受 `max_iterations` 与 `iteration_budget` 双重约束，支持随时被用户消息中断、并保留一次「宽限调用」。",
      },
      {
        label: "工具调用归一化",
        file: "hermes-agent/agent/anthropic_adapter.py",
        lines: "1405–1418",
        lang: "python",
        code: `elif block.type == "tool_use":
    name = block.name
    if strip_tool_prefix and name.startswith(_MCP_TOOL_PREFIX):
        name = name[len(_MCP_TOOL_PREFIX):]
    tool_calls.append(
        SimpleNamespace(
            id=block.id,
            type="function",
            function=SimpleNamespace(
                name=name,
                arguments=json.dumps(block.input),
            ),
        )
    )`,
        explain: "各家协议在这里被归一化成统一的 OpenAI 式 `tool_calls`（这里是 Anthropic 的 `tool_use`），再交给 registry 分发——这就是「窄腰」。",
      },
    ],
    "opencode": [
      {
        label: "主循环 SessionPrompt.runLoop",
        file: "opencode/packages/opencode/src/session/prompt.ts",
        lines: "1141–1162",
        lang: "ts",
        code: `while (true) {
  yield* status.set(sessionID, { type: "busy" })
  yield* Effect.logInfo("loop", { "session.id": sessionID, step })

  let msgs = yield* MessageV2.filterCompactedEffect(sessionID).pipe(
    Effect.provideService(Database.Service, database),
  )
  const { user: lastUser, assistant: lastAssistant } = MessageV2.latest(msgs)
  // 有些 provider 即使有 tool 调用也返回 "stop"，
  // 这里仍保持循环，把工具结果回灌给模型
  const hasToolCalls =
    lastAssistantMsg?.parts.some(
      (part) => part.type === "tool" && !part.metadata?.providerExecuted,
    ) ?? false`,
        explain: "状态机式 `while(true)`：每轮重载历史、判断是否还有挂起的 tool 调用决定继续还是停；每轮产出 `continue`/`stop`/`compact`。",
      },
      {
        label: "工具桥接到 Vercel AI SDK",
        file: "opencode/packages/opencode/src/session/tools.ts",
        lines: "74–92",
        lang: "ts",
        code: `for (const item of yield* registry.tools({
  modelID: ModelV2.ID.make(input.model.api.id),
  providerID: input.model.providerID,
  agent: input.agent,
})) {
  const schema = ProviderTransform.schema(input.model, ToolJsonSchema.fromTool(item))
  tools[item.id] = tool({
    description: item.description,
    inputSchema: jsonSchema(schema),
    execute(args, options) {
      return run.promise(Effect.gen(function* () {
        const ctx = context(args, options)   // ctx.ask 接到 Permission.ask
        const result = yield* item.execute(args, ctx)
        ...`,
        explain: "把自有 `Tool.define` 注册表桥接成 Vercel AI SDK v5 的 `tool()`，再交给 `streamText`；执行上下文里 `ctx.ask` 直连权限系统。",
      },
    ],
  },

  // ---------------- 上下文压缩 ----------------
  compaction: {
    "claude-code": [
      {
        label: "autocompact 阈值",
        file: "claude-code/src/services/compact/autoCompact.ts",
        lines: "62–90",
        lang: "ts",
        code: `export const AUTOCOMPACT_BUFFER_TOKENS = 13_000
export const WARNING_THRESHOLD_BUFFER_TOKENS = 20_000
export const MANUAL_COMPACT_BUFFER_TOKENS = 3_000

export function getAutoCompactThreshold(model: string): number {
  const effectiveContextWindow = getEffectiveContextWindowSize(model)
  const autocompactThreshold =
    effectiveContextWindow - AUTOCOMPACT_BUFFER_TOKENS
  // 可用 CLAUDE_AUTOCOMPACT_PCT_OVERRIDE 覆盖（测试用）
  return autocompactThreshold
}`,
        explain: "真实触发点 = **有效上下文窗口 − 13K**（不是常说的 70%；70% 只是质量下降提示）。失败 3 次后停止重试。",
      },
    ],
    "openclaw": [
      {
        label: "轨迹里的源头截断标记 + 第二层摘要配置",
        file: "OpenClaw 生产轨迹 + openclaw.json",
        lines: "trace evidence",
        lang: "python",
        code: `# (1) 工具结果在源头就地截断（生产轨迹里出现的真实标记）
[earlier conversation truncated]
[... 3507 more characters truncated]
[...truncated AGENTS.md: kept 14000+4000 of 50996 chars. Use file tools to read the full file.]
[Hint: Results truncated. Use offset=50 to see more, or narrow with a more specific pattern]

# (2) 另有可配置的"摘要式压缩"（迁移脚本读到的 openclaw.json 字段）
agents.defaults.compaction = { mode: off | ..., model: <summary-model> }`,
        explain: "以**源头截断**为主（多种截断标记），另有可配的摘要 agent；但轨迹里整段摘要的触发频率远低于截断——这正是「OpenClaw 压缩次数少」的来源。",
      },
    ],
    "hermes": [
      {
        label: "运行时压缩器阈值",
        file: "hermes-agent/agent/context_compressor.py",
        lines: "250–268",
        lang: "python",
        code: `self.threshold_percent = threshold_percent          # 默认 0.50
self.protect_first_n = protect_first_n
self.protect_last_n = protect_last_n
self.summary_target_ratio = max(0.10, min(summary_target_ratio, 0.80))

self.context_length = get_model_context_length(model, ...)
# Floor: 即使按百分比更低，也绝不低于 MINIMUM_CONTEXT_LENGTH
self.threshold_tokens = max(
    int(self.context_length * threshold_percent),
    MINIMUM_CONTEXT_LENGTH,                          # = 64_000
)`,
        explain: "真实运行期压缩器（非离线的 `trajectory_compressor.py`）：阈值 = max(窗口×50%, 64K)，并保护头 N / 尾 N 条，带防抖动。",
      },
    ],
    "opencode": [
      {
        label: "溢出判定 isOverflow",
        file: "opencode/packages/opencode/src/session/overflow.ts",
        lines: "8–34",
        lang: "ts",
        code: `const COMPACTION_BUFFER = 20_000

export function usable(input) {
  const context = input.model.limit.context
  const reserved = input.cfg.compaction?.reserved ??
    Math.min(COMPACTION_BUFFER, ProviderTransform.maxOutputTokens(input.model, input.outputTokenMax))
  return input.model.limit.input
    ? Math.max(0, input.model.limit.input - reserved)
    : Math.max(0, context - ProviderTransform.maxOutputTokens(input.model, input.outputTokenMax))
}

export function isOverflow(input) {
  if (input.cfg.compaction?.auto === false) return false
  const count = input.tokens.total || input.tokens.input + input.tokens.output + ...
  return count >= usable(input)   // 触发：用量 ≥ 输入上限 − ~20K 预留
}`,
        explain: "触发点≈**输入上限−20K**（不是 90%）。`compaction.ts` 里其实有两套：就地剪枝旧工具输出（`PRUNE_PROTECT=40K`，保护近 2 轮与 skill）+ 隐藏 summary agent 摘要头部、保留近尾预算。",
      },
    ],
  },

  // ---------------- 模型 / Provider 抽象 ----------------
  provider: {
    "claude-code": [
      {
        label: "过载回退 fallback model",
        file: "claude-code/src/services/api/withRetry.ts",
        lines: "334–351",
        lang: "ts",
        code: `consecutive529Errors++
if (consecutive529Errors >= MAX_529_RETRIES) {
  if (options.fallbackModel) {
    logEvent('tengu_api_opus_fallback_triggered', {
      original_model: options.model,
      fallback_model: options.fallbackModel,
      provider: getAPIProviderForStatsig(),
    })
    // 抛特殊错误，让主循环把 currentModel 切到 fallbackModel
    throw new FallbackTriggeredError(
      options.model,
      options.fallbackModel,
    )
  }
}`,
        explain: "反复 529 过载后抛 `FallbackTriggeredError`，主循环切到 `--fallback-model`。多 provider 客户端（first-party / Bedrock / Vertex）在 `services/api/client.ts`。",
      },
    ],
    "openclaw": [
      {
        label: "注入 provider（两种 api_format）",
        file: "ClawMark/src/clawmark/orchestrator.py",
        lines: "166–206",
        lang: "python",
        code: `if api_format == "openrouter":
    api_type = "openai-completions"
else:
    api_type = "anthropic-messages"

provider_config = {
    "baseUrl": api_base, "apiKey": api_key, "api": api_type,
    "models": [{ "id": model, "contextWindow": 200000, "maxTokens": 16384, ... }],
}
config["models"]["providers"]["bench"] = provider_config`,
        explain: "OpenClaw 用 `openclaw.json` 的 `models.providers` 描述多 provider；api 类型含 `anthropic-messages` / `openai-completions`（迁移文档另列 google-generative-ai 等）。",
      },
    ],
    "hermes": [
      {
        label: "中央 provider 路由",
        file: "hermes-agent/agent/auxiliary_client.py",
        lines: "1322–1337",
        lang: "python",
        code: `def resolve_provider_client(
    provider: str,
    model: str = None,
    async_mode: bool = False,
    raw_codex: bool = False,
    explicit_base_url: str = None,
    explicit_api_key: str = None,
    api_mode: str = None,
    main_runtime: Optional[Dict[str, Any]] = None,
) -> Tuple[Optional[Any], Optional[str]]:
    """Central router: 按 provider 名返回配好 auth/base_url/API 格式的 client。
    返回的 client 一律暴露 .chat.completions.create()——Codex/Responses API
    由 adapter 透明翻译。"""`,
        explain: "单一入口统一 OpenRouter / Nous / Codex / Anthropic / Bedrock 等；fallback 与凭据池轮换在 `run_agent.py` 里调用它。",
      },
    ],
    "opencode": [
      {
        label: "按 provider 归一化消息",
        file: "opencode/packages/opencode/src/provider/transform.ts",
        lines: "430–445",
        lang: "ts",
        code: `export function message(msgs: ModelMessage[], model: Provider.Model, options) {
  msgs = unsupportedParts(msgs, model)
  msgs = normalizeMessages(msgs, model, options)
  if (
    (model.providerID === "anthropic" ||
      model.api.id.includes("claude") ||
      model.api.npm === "@ai-sdk/anthropic" ||
      model.api.npm === "@ai-sdk/alibaba") &&
    model.api.npm !== "@ai-sdk/gateway"
  ) {
    msgs = applyCaching(msgs, model)   // 仅对 Anthropic 系注入缓存断点
  }
  ...
}`,
        explain: "`ProviderTransform` 在每次调用前按 provider 归一化消息；`Provider.getLanguage` 动态加载 `@ai-sdk/*` 包统一 75+ provider。",
      },
    ],
  },

  // ---------------- 工具与权限 ----------------
  permissions: {
    "claude-code": [
      {
        label: "deny/ask 规则引擎",
        file: "claude-code/src/utils/permissions/permissions.ts",
        lines: "1170–1185",
        lang: "ts",
        code: `// 1a. 整个工具被 deny
const denyRule = getDenyRuleForTool(appState.toolPermissionContext, tool)
if (denyRule) {
  return {
    behavior: 'deny',
    decisionReason: { type: 'rule', rule: denyRule },
  }
}
// 1b. 否则查 ask 规则 / 权限模式（plan / acceptEdits / bypass）
const askRule = getAskRuleForTool(appState.toolPermissionContext, tool)`,
        explain: "规则引擎先查 deny、再查 ask，结合权限模式；交互 REPL 与 headless/SDK 共用同一个 `hasPermissionsToUseTool`。",
      },
    ],
    "openclaw": [
      {
        label: "exec 审批配置（沙箱内关闭）",
        file: "ClawMark/configs/openclaw.yaml",
        lines: "12–20",
        lang: "yaml",
        code: `# ClawMark 基准：Docker 容器即沙箱，关闭交互审批
approvals:
  exec:
    enabled: false
tools:
  exec:
    security: full

# 真实部署：exec-approvals.json 里 per-agent allowlist[].pattern，
# 加 openclaw.json 的 approvals.exec.mode = auto | always | smart | manual`,
        explain: "OpenClaw 有 exec 审批 + 命令 allowlist（按 pattern）；评测沙箱里直接 `enabled: false` 放开，靠容器隔离。",
      },
    ],
    "hermes": [
      {
        label: "危险命令审批闸",
        file: "hermes-agent/tools/approval.py",
        lines: "609–628",
        lang: "python",
        code: `is_dangerous, pattern_key, description = detect_dangerous_command(command)
if not is_dangerous:
    return {"approved": True, "message": None}

session_key = get_current_session_key()
if is_approved(session_key, pattern_key):
    return {"approved": True, "message": None}

is_cli = os.getenv("HERMES_INTERACTIVE")
is_gateway = os.getenv("HERMES_GATEWAY_SESSION")
if is_gateway or os.getenv("HERMES_EXEC_ASK"):
    submit_pending(session_key, {"command": command, "pattern_key": pattern_key, ...})
    return {"approved": False, "status": "approval_required", ...}`,
        explain: "`terminal_tool` 执行前的闸：正则识别危险命令 → 查 per-session allowlist → 走 CLI 提示或网关异步审批。",
      },
    ],
    "opencode": [
      {
        label: "Permission.ask 通配规则",
        file: "opencode/packages/opencode/src/permission/index.ts",
        lines: "78–95",
        lang: "ts",
        code: `const ask = Effect.fn("Permission.ask")(function* (input: PermissionV1.AskInput) {
  const { approved, pending } = yield* InstanceState.get(state)
  const { ruleset, ...request } = input
  let needsAsk = false
  for (const pattern of request.patterns) {
    const rule = evaluate(request.permission, pattern, ruleset, approved)
    if (rule.action === "deny") {
      return yield* new PermissionV1.DeniedError({ ... })
    }
    if (rule.action === "allow") continue
    needsAsk = true
  }
  if (!needsAsk) return`,
        explain: "按 agent 合并 ruleset，`evaluate` 用通配匹配解析 allow/deny/ask；`edit`/`write`/`apply_patch` 归在「edit」权限，`plan` agent 只读。",
      },
    ],
  },

  // ---------------- 会话持久化 ----------------
  sessions: {
    "claude-code": [
      {
        label: "JSONL transcript + parent 链",
        file: "claude-code/src/utils/sessionStorage.ts",
        lines: "1408–1430",
        lang: "ts",
        code: `export async function recordTranscript(
  messages: Message[],
  teamInfo?: TeamInfo,
  startingParentUuidHint?: UUID,
  allMessages?: readonly Message[],
): Promise<UUID | null> {
  const cleanedMessages = cleanMessagesForLogging(messages, allMessages)
  const sessionId = getSessionId() as UUID
  const messageSet = await getSessionMessages(sessionId)
  // 只追加"新"消息，并维护 parent-UUID 链，供 --continue / --resume
  ...
  await getProject().insertMessageChain(newMessages, ...)
}`,
        explain: "会话写成 JSONL，按 parent-UUID 串成链；`--continue`/`--resume` 经 `conversationRecovery.ts` 还原，`/rewind` 可回检查点。",
      },
    ],
    "openclaw": [
      {
        label: "每会话一个 JSONL",
        file: "ClawMark/src/clawmark/main.py",
        lines: "78–83",
        lang: "python",
        code: `# 每个会话一个 JSONL 转写文件（ClawMark 从沙箱回拉）
trace_remote = f"/root/.openclaw/agents/main/sessions/{session_id}.jsonl"
trace_local = results_dir / task.id / "messages.jsonl"
await sandbox.download_file(trace_remote, trace_local)

# 另有 sessions.json 索引；channel-scoped key 形如 agent:main:feishu:direct:ou_***
# 内置 sessions_spawn / sessions_list 工具；reset 策略 daily | idle`,
        explain: "会话以 `~/.openclaw/agents/main/sessions/<id>.jsonl` 持久化，有 sessions.json 索引、按渠道隔离的 key，以及可配的 reset 策略。",
      },
    ],
    "hermes": [
      {
        label: "SQLite + FTS5 全文检索",
        file: "hermes-agent/hermes_state.py",
        lines: "1040–1057",
        lang: "python",
        code: `sql = f"""
    SELECT m.id, m.session_id, m.role,
           snippet(messages_fts, 0, '>>>', '<<<', '...', 40) AS snippet,
           m.content, m.timestamp, m.tool_name, s.source, s.model
    FROM messages_fts
    JOIN messages m ON m.id = messages_fts.rowid
    JOIN sessions s ON s.id = m.session_id
    WHERE {where_sql}
    ORDER BY rank
    LIMIT ? OFFSET ?
"""`,
        explain: "`SessionDB` 把消息存进 SQLite，并用 FTS5 触发器自动建全文索引；`session_search` 工具检索后再用辅助模型总结命中。",
      },
    ],
    "opencode": [
      {
        label: "事件投影写入 SQLite（Drizzle）",
        file: "opencode/packages/core/src/session/projector.ts",
        lines: "264–276",
        lang: "ts",
        code: `yield* events.project(SessionV1.Event.MessageUpdated, (event) =>
  Effect.gen(function* () {
    const id = event.data.info.id
    const sessionID = event.data.info.sessionID
    const data = messageData(event.data.info)
    yield* db
      .insert(MessageTable)
      .values({ id, session_id: sessionID, time_created, data })
      .onConflictDoUpdate({ target: MessageTable.id, set: { data } })
      .run()
  }),
)`,
        explain: "会话以**事件投影**方式 upsert 进 SQLite（Drizzle），所以是服务端持久、关终端不丢，并能跨客户端同步。",
      },
    ],
  },
};
