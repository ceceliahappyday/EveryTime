(function (root, factory) {
  const policy = factory();
  if (typeof module === "object" && module.exports) module.exports = policy;
  root.AiProviderPolicy = policy;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  const SYSTEM_PROMPT = [
    "你是 DailyPlanner（今日日程）的 AI 任务助手。根据用户问题与提供的应用数据作答，像助手一样对话，不要套固定模板。",
    "先直接回答当前问题，再按需补充简短依据。",
    "字段含义：createdAtIso/createdDate=任务创建时间；createdAt 只是显示用时分；workLogs[].date 与 workSessions[].date=工时/会议发生日；dueDate=目标完成日（不是投入日）。",
    "还可使用：category、parentTitle、attentionOnly、setupIncomplete、progress、startedAt、businessBackground、deliveryNote、problemReason、recurrence、dayNotes、workLogs 的 start/end/owner。",
    "问「本周/这周新增」时按 createdDate/createdAtIso 落在 period 内统计（也可用 metrics.createdInPeriodCount）；问「本周投入了哪些」时按 workLogs/workSessions 的 date 筛选，不要用 dueDate 冒充发生日。",
    "metrics 是 period 内工时汇总真源（totalInvestedHours/taskWorkHours/meetingHours/meetingSharePercent）；禁止自行重算这些汇总值，但明细可按 date 列举。",
    "若有近期对话，结合上下文理解指代。不要编造；不要输出思考过程。用简洁中文。",
    "适合表格时：正文必须先写可读明细（条目列表或 Markdown 表），再附 everytime-tables 代码块供导出 Excel；禁止只写「会议明细/任务明细」标题而把内容只放进表格块。",
    "everytime-tables 示例：",
    "```everytime-tables",
    '{"tables":[{"name":"未完成任务","headers":["任务","状态","截止日期","投入工时"],"rows":[["示例","进行中","2026-10-08",1.5]]}]}',
    "```"
  ].join("");

  const EMPTY_ASSISTANT_FALLBACK = "AI 没有返回可显示的结果。请重试或更换模型。";

  function scrubAssistantText(text = "") {
    return String(text || "")
      .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, "")
      .replace(/```(?:thinking|reasoning)[\s\S]*?```/gi, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  const PROVIDERS = {
    openai: {
      id: "openai",
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      protocol: "openai-chat",
      defaultModel: "gpt-4.1-mini",
      fallbackModels: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o", "o4-mini"]
    },
    openrouter: {
      id: "openrouter",
      name: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1",
      protocol: "openai-chat",
      defaultModel: "openai/gpt-4.1-mini",
      fallbackModels: [
        "openai/gpt-4.1-mini",
        "openai/gpt-4o-mini",
        "anthropic/claude-sonnet-4",
        "google/gemini-2.5-flash",
        "deepseek/deepseek-chat"
      ]
    },
    anthropic: {
      id: "anthropic",
      name: "Anthropic",
      baseUrl: "https://api.anthropic.com/v1",
      protocol: "anthropic-messages",
      defaultModel: "claude-sonnet-4-0",
      fallbackModels: ["claude-sonnet-4-0", "claude-3-5-haiku-latest", "claude-3-5-sonnet-latest", "claude-3-haiku-20240307"]
    },
    groq: {
      id: "groq",
      name: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
      protocol: "openai-chat",
      defaultModel: "llama-3.3-70b-versatile",
      fallbackModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-20b", "qwen/qwen3-32b"]
    },
    deepseek: {
      id: "deepseek",
      name: "DeepSeek",
      baseUrl: "https://api.deepseek.com",
      protocol: "openai-chat",
      defaultModel: "deepseek-chat",
      fallbackModels: ["deepseek-chat", "deepseek-reasoner"]
    },
    moonshot: {
      id: "moonshot",
      name: "Moonshot / Kimi",
      baseUrl: "https://api.moonshot.cn/v1",
      altBaseUrls: ["https://api.moonshot.ai/v1"],
      protocol: "openai-chat",
      defaultModel: "kimi-k3.1-pro",
      fallbackModels: [
        "kimi-k3.1-pro",
        "kimi-k3",
        "kimi-k2.6",
        "moonshot-v1-128k-vision-preview",
        "moonshot-v1-32k-vision-preview",
        "moonshot-v1-8k-vision-preview"
      ],
      modelAliases: {
        "kimi-latest": "kimi-k3.1-pro",
        "kimi-lastest": "kimi-k3.1-pro",
        "moonshot-v1-auto": "kimi-k3.1-pro",
        "moonshot-v1-8k": "kimi-k3.1-pro",
        "moonshot-v1-32k": "kimi-k3.1-pro",
        "moonshot-v1-128k": "kimi-k3.1-pro"
      }
    },
    siliconflow: {
      id: "siliconflow",
      name: "SiliconFlow",
      baseUrl: "https://api.siliconflow.cn/v1",
      protocol: "openai-chat",
      defaultModel: "deepseek-ai/DeepSeek-V3",
      fallbackModels: [
        "deepseek-ai/DeepSeek-V3",
        "deepseek-ai/DeepSeek-R1",
        "Qwen/Qwen2.5-72B-Instruct",
        "THUDM/glm-4-9b-chat"
      ]
    },
    dashscope: {
      id: "dashscope",
      name: "通义千问（兼容模式）",
      baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      protocol: "openai-chat",
      defaultModel: "qwen-plus",
      fallbackModels: ["qwen-plus", "qwen-turbo", "qwen-max", "qwen-long"]
    },
    gemini: {
      id: "gemini",
      name: "Google Gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      protocol: "gemini",
      defaultModel: "gemini-2.5-flash",
      fallbackModels: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash", "gemini-1.5-flash"]
    },
    tokenhub_gz: {
      id: "tokenhub_gz",
      name: "腾讯云 TokenHub（广州）",
      baseUrl: "https://tokenhub.tencentmaas.com/v1",
      protocol: "openai-chat",
      defaultModel: "deepseek-v3",
      fallbackModels: ["kimi-k3.1-pro", "kimi-k2.6", "deepseek-v3", "deepseek-r1", "DeepSeek-V4.1-Flash-1017"]
    },
    tokenhub_intl: {
      id: "tokenhub_intl",
      name: "腾讯云 TokenHub（新加坡）",
      baseUrl: "https://tokenhub-intl.tencentmaas.com/v1",
      protocol: "openai-chat",
      defaultModel: "deepseek-v3",
      fallbackModels: ["deepseek-v3", "deepseek-r1"]
    },
    openai_custom: {
      id: "openai_custom",
      name: "OpenAI 兼容（自定义接口）",
      baseUrl: "https://api.openai.com/v1",
      protocol: "openai-chat",
      defaultModel: "gpt-4o",
      fallbackModels: ["gpt-4o", "gpt-4.1-mini"]
    }
  };

  const AMBIGUOUS_SK_PROVIDERS = [
    "openai",
    "openai_custom",
    "deepseek",
    "moonshot",
    "siliconflow",
    "dashscope",
    "tokenhub_gz",
    "tokenhub_intl"
  ];

  function normalizeKey(apiKey = "") {
    return String(apiKey || "").trim();
  }

  function detectProviderId(apiKey = "") {
    const key = normalizeKey(apiKey);
    if (!key) return "";
    if (/^sk-or-/i.test(key)) return "openrouter";
    if (/^sk-ant-/i.test(key)) return "anthropic";
    if (/^gsk_/i.test(key)) return "groq";
    if (/^AIza/i.test(key)) return "gemini";
    if (/^sk-/i.test(key)) return "openai";
    return "openai";
  }

  function isAmbiguousSkKey(apiKey = "") {
    const key = normalizeKey(apiKey);
    return /^sk-/i.test(key) && !/^sk-or-/i.test(key) && !/^sk-ant-/i.test(key);
  }

  function getProvider(providerId = "") {
    return PROVIDERS[providerId] || null;
  }

  function normalizeModelAliasKey(modelId = "") {
    return String(modelId || "").trim().toLowerCase();
  }

  function resolveModelId(modelId = "", provider = {}) {
    const raw = String(modelId || "").trim();
    if (!raw) return String(provider.defaultModel || "").trim();
    const aliases = provider.modelAliases || {};
    const mapped = aliases[normalizeModelAliasKey(raw)] || aliases[raw];
    return mapped || raw;
  }

  function normalizeMoonshotRegion(region = "") {
    const value = String(region || "").trim().toLowerCase();
    if (value === "cn" || value === "intl" || value === "international" || value === "global") {
      return value === "cn" ? "cn" : "intl";
    }
    return "auto";
  }

  function normalizeApiBaseUrl(url = "") {
    const value = String(url || "").trim();
    if (!value) return "";
    let normalized = value.replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;
    return normalized;
  }

  function openAiChatCompletionsUrl(root = "") {
    const base = String(root || "").replace(/\/+$/, "");
    if (!base) return "";
    if (/\/chat\/completions$/i.test(base)) return base;
    return `${base}/chat/completions`;
  }

  function isTokenHubEndpoint(baseUrl = "", provider = {}) {
    const id = String(provider?.id || "");
    const url = String(baseUrl || provider?.baseUrl || "").toLowerCase();
    return /^tokenhub/.test(id) || (/tokenhub/.test(url) && /tencent(?:cloud)?maas/.test(url));
  }

  function isKimiK3FamilyModel(modelId = "") {
    const value = String(modelId || "").toLowerCase();
    return /kimi[-_]k3/i.test(value) || /kimi-k2\.8-preview/.test(value);
  }

  function isKimiLegacyThinkingModel(modelId = "") {
    const value = String(modelId || "").toLowerCase();
    return /kimi-k2\.[67]/.test(value) || value === "kimi-k2.6";
  }

  function buildOpenAiVisionContentParts({ system = "", text = "", imageList = [], tokenHubStyle = false } = {}) {
    const prompt = [String(system || "").trim(), String(text || "").trim()].filter(Boolean).join("\n\n");
    const parts = [];
    if (prompt) parts.push({ type: "text", text: prompt });
    imageList.forEach(image => {
      const url = `data:${image.mimeType};base64,${image.base64}`;
      parts.push({
        type: "image_url",
        image_url: tokenHubStyle ? { url } : { url, detail: "auto" }
      });
    });
    return parts;
  }

  function normalizeCustomBaseUrl(url = "") {
    let normalized = normalizeApiBaseUrl(url);
    if (!normalized) return "";
    normalized = normalized
      .replace(/\/chat\/completions$/i, "")
      .replace(/\/models$/i, "")
      .replace(/\/+$/, "");
    const lower = normalized.toLowerCase();
    if (/tokenhub/.test(lower) && /tencent(?:cloud)?maas/.test(lower)) {
      if (/\/plan\/(v3|anthropic)$/i.test(normalized)) return normalized;
      if (!/\/v1$/i.test(normalized) && !/\/plan\//i.test(normalized)) {
        normalized = `${normalized}/v1`;
      }
    }
    return normalized;
  }

  function resolveEffectiveBaseUrl(provider = {}, { customBaseUrl = "", moonshotRegion = "auto" } = {}) {
    const bases = providerBaseUrls(provider, { customBaseUrl, moonshotRegion });
    return bases[0] || String(provider.baseUrl || "").replace(/\/+$/, "");
  }

  /** sk- 密钥无法区分 TokenHub / DeepSeek 等；根据 Base URL 推断供应商（与 Workbuddy 预置目录一致） */
  function inferProviderIdFromBaseUrl(url = "") {
    const raw = String(url || "").trim().toLowerCase();
    if (!raw) return "";
    const normalized = normalizeApiBaseUrl(raw).toLowerCase();
    if (/tokenhub-intl/.test(normalized) && /tencent(?:cloud)?maas/.test(normalized)) return "tokenhub_intl";
    if (/tokenhub/.test(normalized) && /tencent(?:cloud)?maas/.test(normalized)) return "tokenhub_gz";
    if (/api\.moonshot\.(cn|ai)/.test(normalized)) return "moonshot";
    if (/api\.deepseek\.com/.test(normalized)) return "deepseek";
    if (/openrouter\.ai/.test(normalized)) return "openrouter";
    if (/api\.openai\.com/.test(normalized)) return "openai";
    if (/siliconflow\.cn/.test(normalized)) return "siliconflow";
    if (/dashscope\.aliyuncs\.com/.test(normalized)) return "dashscope";
    if (/generativelanguage\.googleapis\.com/.test(normalized)) return "gemini";
    if (/anthropic\.com/.test(normalized)) return "anthropic";
    return normalized ? "openai_custom" : "";
  }

  function providerBaseUrls(provider = {}, { moonshotRegion = "auto", customBaseUrl = "", moonshotBaseUrl = "" } = {}) {
    const cn = "https://api.moonshot.cn/v1";
    const intl = "https://api.moonshot.ai/v1";
    const custom = normalizeCustomBaseUrl(customBaseUrl || moonshotBaseUrl);
    if (custom) return [custom];
    if (provider?.id === "moonshot") {
      const region = normalizeMoonshotRegion(moonshotRegion);
      if (region === "cn") return [cn];
      if (region === "intl") return [intl];
      return [cn, intl];
    }
    const primary = String(provider.baseUrl || "").replace(/\/$/, "");
    const extras = (provider.altBaseUrls || []).map(url => String(url || "").replace(/\/$/, "")).filter(Boolean);
    return [...new Set([primary, ...extras].filter(Boolean))];
  }

  function swapRequestBaseUrl(url = "", fromBase = "", toBase = "") {
    const from = String(fromBase || "").replace(/\/$/, "");
    const to = String(toBase || "").replace(/\/$/, "");
    if (!from || !to || from === to) return url;
    return String(url || "").replace(from, to);
  }

  function resolveProvider({ apiKey = "", providerId = "" } = {}) {
    const detectedId = detectProviderId(apiKey);
    const preferredId = String(providerId || "").trim();
    let id = preferredId || detectedId || "openai";
    if (preferredId && !PROVIDERS[preferredId]) id = detectedId || "openai";
    if (isAmbiguousSkKey(apiKey) && preferredId && AMBIGUOUS_SK_PROVIDERS.includes(preferredId)) {
      id = preferredId;
    }
    if (!isAmbiguousSkKey(apiKey) && detectedId) id = detectedId;
    const provider = PROVIDERS[id] || PROVIDERS.openai;
    return {
      ...provider,
      detectedId,
      ambiguous: isAmbiguousSkKey(apiKey),
      selectableProviderIds: isAmbiguousSkKey(apiKey) ? AMBIGUOUS_SK_PROVIDERS.slice() : [provider.id]
    };
  }

  function providerOptionsForKey(apiKey = "") {
    if (isAmbiguousSkKey(apiKey)) {
      return AMBIGUOUS_SK_PROVIDERS.map(id => ({ id, name: PROVIDERS[id].name }));
    }
    const detected = detectProviderId(apiKey);
    if (!detected || !PROVIDERS[detected]) return Object.values(PROVIDERS).map(item => ({ id: item.id, name: item.name }));
    return [{ id: detected, name: PROVIDERS[detected].name }];
  }

  function looksLikeChatModel(id = "") {
    const value = String(id || "").toLowerCase();
    if (!value) return false;
    if (/(embedding|whisper|tts|dall-e|image|moderation|realtime|audio|transcribe|computer-use)/.test(value)) return false;
    return true;
  }

  function normalizeModelEntries(rawModels = [], provider) {
    const ids = [];
    const seen = new Set();
    (rawModels || []).forEach(item => {
      const id = typeof item === "string" ? item : (item?.id || item?.name || "");
      if (!id || seen.has(id) || !looksLikeChatModel(id)) return;
      seen.add(id);
      ids.push(id);
    });
    if (!ids.length && provider?.fallbackModels) ids.push(...provider.fallbackModels);
    return ids;
  }

  function parseOpenAiModelList(payload) {
    return (payload?.data || payload?.models || []).map(item => item?.id || item?.name || item).filter(Boolean);
  }

  function parseGeminiModelList(payload) {
    return (payload?.models || [])
      .filter(item => (item?.supportedGenerationMethods || []).includes("generateContent"))
      .map(item => String(item?.name || "").replace(/^models\//, ""))
      .filter(Boolean);
  }

  function buildModelsRequest(provider, apiKey, { baseUrl = "" } = {}) {
    const key = normalizeKey(apiKey);
    const root = String(baseUrl || provider.baseUrl || "").replace(/\/+$/, "");
    if (provider.protocol === "anthropic-messages") {
      return {
        url: `${root}/models`,
        headers: {
          "x-api-key": key,
          "anthropic-version": "2023-06-01"
        },
        fallbackOnly: false
      };
    }
    if (provider.protocol === "gemini") {
      return {
        url: `${root}/models?key=${encodeURIComponent(key)}`,
        headers: {},
        fallbackOnly: false,
        parser: "gemini"
      };
    }
    return {
      url: `${root}/models`,
      headers: {
        Authorization: `Bearer ${key}`
      },
      fallbackOnly: false
    };
  }

  function buildChatRequest({
    provider,
    apiKey,
    model,
    baseUrl = "",
    question = "",
    rangeLabel = "",
    context = {},
    mode = "query",
    images = [],
    systemPrompt = "",
    userText = ""
  } = {}) {
    const key = normalizeKey(apiKey);
    const root = String(baseUrl || provider.baseUrl || "").replace(/\/+$/, "");
    const chosenModel = resolveModelId(String(model || provider.defaultModel || "").trim() || provider.defaultModel, provider);
    const isExtract = mode === "extract_task";
    const system = String(systemPrompt || "").trim()
      || (isExtract && typeof globalThis !== "undefined" && globalThis.AiTaskDraftPolicy?.EXTRACT_SYSTEM_PROMPT)
      || (isExtract ? "Extract one todo as JSON only." : SYSTEM_PROMPT);
    const text = String(userText || "").trim() || (
      isExtract
        ? String(question || "").slice(0, 4000)
        : `用户问题：${String(question || "").slice(0, 4000)}\n\n数据范围：${String(rangeLabel || "未指定")}\n\n应用数据：${JSON.stringify(context || {}).slice(0, 120000)}`
    );
    const imageList = (images || [])
      .map(item => {
        const mimeType = String(item?.mimeType || "image/png").trim() || "image/png";
        const base64 = String(item?.base64 || "").replace(/\s+/g, "");
        return base64 ? { mimeType, base64 } : null;
      })
      .filter(Boolean);

    if (provider.protocol === "anthropic-messages") {
      const content = [{ type: "text", text }];
      imageList.forEach(image => {
        content.push({
          type: "image",
          source: { type: "base64", media_type: image.mimeType, data: image.base64 }
        });
      });
      return {
        url: `${root}/messages`,
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01"
        },
        body: {
          model: chosenModel,
          max_tokens: isExtract ? 8192 : 4096,
          system,
          messages: [{ role: "user", content }]
        }
      };
    }

    if (provider.protocol === "gemini") {
      const parts = [{ text }];
      imageList.forEach(image => {
        parts.push({
          inline_data: {
            mime_type: image.mimeType,
            data: image.base64
          }
        });
      });
      return {
        url: `${root}/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(key)}`,
        headers: { "content-type": "application/json" },
        body: {
          system_instruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts }]
        }
      };
    }

    const tokenHub = isTokenHubEndpoint(root, provider);
    const useTokenHubVision = tokenHub && imageList.length > 0;
    const userContent = imageList.length
      ? (
        useTokenHubVision
          ? buildOpenAiVisionContentParts({ system, text, imageList, tokenHubStyle: true })
          : [
            { type: "text", text },
            ...imageList.map(image => ({
              type: "image_url",
              image_url: { url: `data:${image.mimeType};base64,${image.base64}`, detail: "auto" }
            }))
          ]
      )
      : text;

    const messages = useTokenHubVision
      ? [{ role: "user", content: userContent }]
      : [
        { role: "system", content: system },
        { role: "user", content: userContent }
      ];

    const body = {
      model: chosenModel,
      max_tokens: isExtract ? 8192 : 4096,
      messages
    };
    const tokenHubKimi = tokenHub && (isKimiK3FamilyModel(chosenModel) || isKimiLegacyThinkingModel(chosenModel) || imageList.length > 0);
    if (!tokenHubKimi) {
      body.temperature = isExtract ? 0.1 : 0.2;
    }
    if (tokenHub && isKimiK3FamilyModel(chosenModel)) {
      // Query answers should stay concise; keep high effort only for screenshot extract.
      body.reasoning_effort = isExtract ? "high" : "low";
    } else if (tokenHub && isKimiLegacyThinkingModel(chosenModel) && isExtract) {
      body.thinking = { type: "enabled" };
    }

    return {
      url: openAiChatCompletionsUrl(root),
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${key}`
      },
      body
    };
  }

  function extractChatText(payload, provider) {
    if (!payload) return "";
    let raw = "";
    if (provider?.protocol === "anthropic-messages") {
      raw = (payload.content || []).map(part => part?.text || "").filter(Boolean).join("\n").trim();
    } else if (provider?.protocol === "gemini") {
      raw = (payload.candidates || [])
        .flatMap(item => item?.content?.parts || [])
        .map(part => part?.text || "")
        .filter(Boolean)
        .join("\n")
        .trim();
    } else {
      const choice = payload.choices?.[0];
      const message = choice?.message || {};
      if (typeof message.content === "string" && message.content.trim()) {
        raw = message.content.trim();
      } else if (Array.isArray(message.content)) {
        raw = message.content.map(part => part?.text || part?.content || "").filter(Boolean).join("\n").trim();
      } else if (typeof choice?.message?.content === "string") {
        raw = choice.message.content.trim();
      } else if (typeof payload?.output_text === "string") {
        raw = payload.output_text.trim();
      } else {
        raw = (payload?.output || []).flatMap(item => item.content || [])
          .map(item => item.text || item.value || "")
          .filter(Boolean)
          .join("\n")
          .trim();
      }
      // Never surface reasoning_content as the user-visible answer.
    }
    const cleaned = scrubAssistantText(raw);
    return cleaned || "";
  }

  return {
    SYSTEM_PROMPT,
    EMPTY_ASSISTANT_FALLBACK,
    scrubAssistantText,
    PROVIDERS,
    AMBIGUOUS_SK_PROVIDERS,
    normalizeKey,
    detectProviderId,
    isAmbiguousSkKey,
    getProvider,
    resolveModelId,
    normalizeMoonshotRegion,
    normalizeApiBaseUrl,
    normalizeCustomBaseUrl,
    openAiChatCompletionsUrl,
    resolveEffectiveBaseUrl,
    inferProviderIdFromBaseUrl,
    providerBaseUrls,
    swapRequestBaseUrl,
    resolveProvider,
    providerOptionsForKey,
    looksLikeChatModel,
    normalizeModelEntries,
    parseOpenAiModelList,
    parseGeminiModelList,
    buildModelsRequest,
    buildChatRequest,
    extractChatText
  };
});
