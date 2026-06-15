/* ============================================================
   核心代码片段 — 直接摘自各 harness 的真实源码
   window.CODE[dimensionId][harnessId] = [ { label, file, lines, lang, code, explain }, ... ]
   口径：
     - OpenCode  : anomalyco/opencode（MIT，本地 clone）
     - OpenClaw  : openclaw/openclaw（MIT，本地 clone）
     - Hermes    : 本地 hermes-agent 源码
     - Claude Code: 本地 claude-code 源码（Anthropic 官方 CLI）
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
        label: "主循环 agent-loop（外层 steering + 内层 ReAct）",
        file: "openclaw/packages/agent-core/src/agent-loop.ts",
        lines: "273–334",
        lang: "ts",
        code: `// Outer loop: continues when queued follow-up messages arrive after agent would stop
while (true) {
  let hasMoreToolCalls = true;
  // Inner loop: process tool calls and steering messages
  while (hasMoreToolCalls || pendingMessages.length > 0) {
    // ...inject pending / steering messages first...
    const message = await streamAssistantResponse(currentContext, config, signal, emit, streamFn, runtime);
    newMessages.push(message);
    const toolCalls = message.content.filter((c) => c.type === "toolCall");
    hasMoreToolCalls = false;
    if (toolCalls.length > 0) {
      const executedToolBatch = await executeToolCalls(currentContext, message, config, signal, emit);
      hasMoreToolCalls = !executedToolBatch.terminate;
      for (const result of executedToolBatch.messages) currentContext.messages.push(result);
    }
    await emit({ type: "turn_end", message, toolResults });
  }
}`,
        explain: "`@openclaw/agent-core` 的标准回合循环：流式响应 → 过滤出 `toolCall` 块 → `executeToolCalls` → 回灌结果，直到没有工具调用；外层 `while` 允许中途插入 steering / 排队消息。",
      },
      {
        label: "工具调用：校验 + beforeToolCall 钩子（+ tool-call-repair）",
        file: "openclaw/packages/agent-core/src/agent-loop.ts",
        lines: "787–851",
        lang: "ts",
        code: `const preparedToolCall = prepareToolCallArguments(tool, toolCall);
const validatedArgs = validateToolArguments(tool, preparedToolCall);  // TypeBox schema
if (config.beforeToolCall) {
  const beforeResult = await config.beforeToolCall(
    { assistantMessage, toolCall, args: validatedArgs, context: currentContext },
    signal,
  );
  if (beforeResult?.block) {
    return {
      kind: "immediate",
      result: createErrorToolResult(beforeResult.reason || "Tool execution was blocked"),
      isError: true,
    };
  }
}
// 畸形的纯文本 / XML 式工具调用先由 packages/tool-call-repair 修复再执行`,
        explain: "工具按名解析、用 TypeBox schema 校验参数，再过 `beforeToolCall` 钩子（权限/拦截就在这里）；非标准的纯文本工具调用由独立的 `tool-call-repair` 包修复。",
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
        explain: "把自有 `Tool.define` 注册表桥接成 Vercel AI SDK v6 的 `tool()`，再交给 `streamText`；执行上下文里 `ctx.ask` 直连权限系统。",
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
        label: "compaction 阈值（近满窗才触发）",
        file: "openclaw/packages/agent-core/src/harness/compaction/compaction.ts",
        lines: "141–244",
        lang: "ts",
        code: `export const DEFAULT_COMPACTION_SETTINGS: CompactionSettings = {
  enabled: true,
  reserveTokens: 16384,
  keepRecentTokens: 20000,
};

export function calculateContextTokens(usage: Usage): number {
  return usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;
}

export function shouldCompact(contextTokens, contextWindow, settings): boolean {
  if (!settings.enabled) return false;
  return contextTokens > contextWindow - settings.reserveTokens;
}`,
        explain: "触发条件是 `用量 > 窗口 − reserveTokens`（默认 16K，配置 floor 20K）——**接近满窗**才压。摘要走分块 LLM（`src/agents/compaction.ts`，`BASE_CHUNK_RATIO=0.4`…），保留近 `keepRecentTokens≈20K`、保护标识符与活跃工具对。这正解释了为何它比 Hermes(50%) 压得少。",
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
        label: "8 个内建 API 家族 + fallback 链",
        file: "openclaw/src/llm/providers/register-builtins.ts",
        lines: "342–411",
        lang: "ts",
        code: `export function registerBuiltInApiProviders(): void {
  registerApiProvider({ api: "anthropic-messages",       stream: streamAnthropic }, SRC);
  registerApiProvider({ api: "openai-completions",       stream: streamOpenAICompletions }, SRC);
  registerApiProvider({ api: "mistral-conversations",    stream: streamMistral }, SRC);
  registerApiProvider({ api: "openai-responses",         stream: streamOpenAIResponses }, SRC);
  registerApiProvider({ api: "azure-openai-responses",   stream: streamAzureOpenAIResponses }, SRC);
  registerApiProvider({ api: "openai-chatgpt-responses", stream: streamOpenAICodexResponses }, SRC);
  registerApiProvider({ api: "google-generative-ai",     stream: streamGoogle }, SRC);
  registerApiProvider({ api: "google-vertex",            stream: streamGoogleVertex }, SRC);
}`,
        explain: "**provider 无关**：8 个内建 API 家族经 `registerApiProvider` 注册（插件可加更多）。`runWithModelFallback`（`src/agents/model-fallback.ts`）把「主模型 + `agents.defaults.model.fallbacks`」组成候选链，逐个解析 auth profile 并带冷却轮换。",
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
        explain: "`ProviderTransform.message` 归一化消息，并对 Anthropic 系**主动注入** `cacheControl` 缓存断点；模型目录来自 **models.dev**，`@ai-sdk/*` 动态加载上百家 provider。",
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
        label: "分层工具策略流水线 + 沙箱",
        file: "openclaw/src/skills/runtime/tool-dispatch.ts",
        lines: "198–222",
        lang: "ts",
        code: `const policyFiltered = applyToolPolicyPipeline({
  tools,
  toolMeta: (tool) => getPluginToolMeta(tool),
  steps: [
    ...buildDefaultToolPolicyPipelineSteps({
      profilePolicy, providerProfilePolicy,
      globalPolicy, globalProviderPolicy,
      agentPolicy, agentProviderPolicy,
      groupPolicy, senderPolicy, agentId: resolvedAgentId,
    }),
    { policy: sandboxPolicy,  label: "sandbox tools.allow" },
    { policy: subagentPolicy, label: "subagent tools.allow" },
    { policy: inheritedToolPolicy, label: "inherited tools" },
  ],
});`,
        explain: "工具可见性是**分层 allow/deny 流水线**：profile → global → agent → group → sender → **sandbox** → subagent。`sandbox.mode: \"non-main\"` 把非 main 会话放进沙箱（默认 Docker），陌生人 DM 默认 `pairing` 配对。",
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
        label: "每 agent sessions.json 索引 + 每会话 JSONL",
        file: "openclaw/src/config/sessions/session-file.ts",
        lines: "7–45",
        lang: "ts",
        code: `export async function resolveAndPersistSessionFile(params: {
  sessionId: string;
  sessionKey: string;
  sessionStore: Record<string, SessionEntry>;
  storePath: string;
  agentId?: string;
  sessionsDir?: string;
}): Promise<{ sessionFile: string; sessionEntry: SessionEntry }> {
  const sessionFile = resolveSessionFilePath(sessionId, entryForResolve, {
    agentId: params.agentId,
    sessionsDir: params.sessionsDir,
  });
  const persistedEntry: SessionEntry = { ...baseEntry, sessionId, updatedAt: now, sessionFile };
  // 写入 ~/.openclaw/agents/<agentId>/sessions/sessions.json 索引
}`,
        explain: "每个 agent 一个 `sessions.json` 索引（`sessionKey → sessionId` + JSONL 路径）+ 每会话一份 JSONL 转写；session key 形如 `agent:main:<渠道>:direct:<对端>`；内置 `sessions_list` / `sessions_history` / `sessions_spawn` 工具。",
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
