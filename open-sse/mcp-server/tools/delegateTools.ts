/**
 * OmniRoute MCP Delegate Tools — Agent Task Delegation System
 *
 * Enables the Antigravity orchestrator agent to delegate tasks to the most
 * cost-efficient gateway/agent available in the user's environment.
 *
 * Supported gateways:
 *   - OmniRoute (local)    → Uses user's own API keys, combos, free-tier accounts
 *   - OpenRouter (cloud)   → Pay-per-token fallback with 400+ models
 *   - Ollama (local)       → Zero-cost local models
 *
 * Flow:
 *   1. Classify task intent (code | reasoning | simple | medium)
 *   2. Discover available gateways via health checks
 *   3. Select cheapest gateway that can handle the task
 *   4. Execute with automatic fallback chain
 *   5. Return consolidated result with cost tracking
 */

import { logToolCall } from "../audit.ts";
import { classifyPromptIntent, type IntentType } from "../../services/intentClassifier.ts";

// ============ Configuration ============

const OMNIROUTE_BASE_URL = process.env.OMNIROUTE_BASE_URL || "http://localhost:20128";
const OMNIROUTE_API_KEY = process.env.OMNIROUTE_API_KEY || "";
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

// ============ Types ============

interface GatewayHealth {
  name: string;
  available: boolean;
  latencyMs: number;
  costTier: "free" | "cheap" | "standard" | "premium";
  capabilities: string[];
}

interface DelegateResult {
  result: string;
  gateway: string;
  model: string;
  cost: number;
  latencyMs: number;
  tokensUsed: {
    prompt: number;
    completion: number;
  };
  fallbacksUsed: number;
  intentDetected: IntentType;
}

// ============ Gateway Model Defaults ============

const GATEWAY_MODELS: Record<string, Record<IntentType, string>> = {
  ollama: {
    code: "qwen2.5-coder:7b",
    reasoning: "llama3.1:8b",
    simple: "llama3.2:3b",
    medium: "llama3.1:8b",
  },
  omniroute: {
    code: "deepseek/deepseek-chat",
    reasoning: "gemini/gemini-2.5-pro",
    simple: "gemini/gemini-2.5-flash-lite",
    medium: "gemini/gemini-2.5-flash",
  },
  openrouter: {
    code: "deepseek/deepseek-chat-v3-0324:free",
    reasoning: "google/gemini-2.5-pro-preview",
    simple: "google/gemma-4-12b-it:free",
    medium: "google/gemini-2.5-flash-preview",
  },
};

// ============ Gateway Priority by Intent ============

const GATEWAY_PRIORITY: Record<IntentType, string[]> = {
  simple: ["ollama", "omniroute", "openrouter"],
  medium: ["omniroute", "ollama", "openrouter"],
  code: ["omniroute", "ollama", "openrouter"],
  reasoning: ["omniroute", "openrouter"],
};

// ============ Helpers ============

type JsonRecord = Record<string, unknown>;

function toRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function toString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function toNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

// ============ Gateway Health Discovery ============

async function checkOllamaHealth(): Promise<GatewayHealth> {
  const start = Date.now();
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/version`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return {
      name: "ollama",
      available: true,
      latencyMs: Date.now() - start,
      costTier: "free",
      capabilities: ["code", "reasoning", "simple", "medium"],
    };
  } catch {
    return {
      name: "ollama",
      available: false,
      latencyMs: Date.now() - start,
      costTier: "free",
      capabilities: [],
    };
  }
}

async function checkOmniRouteHealth(): Promise<GatewayHealth> {
  const start = Date.now();
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (OMNIROUTE_API_KEY) headers.Authorization = `Bearer ${OMNIROUTE_API_KEY}`;

    const response = await fetch(`${OMNIROUTE_BASE_URL}/api/monitoring/health`, {
      headers,
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return {
      name: "omniroute",
      available: true,
      latencyMs: Date.now() - start,
      costTier: "cheap",
      capabilities: ["code", "reasoning", "simple", "medium"],
    };
  } catch {
    return {
      name: "omniroute",
      available: false,
      latencyMs: Date.now() - start,
      costTier: "cheap",
      capabilities: [],
    };
  }
}

async function checkOpenRouterHealth(): Promise<GatewayHealth> {
  const start = Date.now();
  if (!OPENROUTER_API_KEY) {
    return {
      name: "openrouter",
      available: false,
      latencyMs: 0,
      costTier: "standard",
      capabilities: [],
    };
  }
  try {
    const response = await fetch(`${OPENROUTER_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${OPENROUTER_API_KEY}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return {
      name: "openrouter",
      available: true,
      latencyMs: Date.now() - start,
      costTier: "standard",
      capabilities: ["code", "reasoning", "simple", "medium"],
    };
  } catch {
    return {
      name: "openrouter",
      available: false,
      latencyMs: Date.now() - start,
      costTier: "standard",
      capabilities: [],
    };
  }
}

/**
 * Discover all available gateways in the user's environment.
 */
async function discoverGateways(): Promise<GatewayHealth[]> {
  const results = await Promise.allSettled([
    checkOllamaHealth(),
    checkOmniRouteHealth(),
    checkOpenRouterHealth(),
  ]);

  return results
    .filter((r): r is PromiseFulfilledResult<GatewayHealth> => r.status === "fulfilled")
    .map((r) => r.value);
}

// ============ Gateway Execution ============

async function executeViaOllama(
  model: string,
  task: string,
  context: string,
  timeout: number
): Promise<{ content: string; tokens: { prompt: number; completion: number }; cost: number }> {
  const prompt = context ? `Context:\n${context}\n\nTask:\n${task}` : task;

  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
    }),
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "Unknown error");
    throw new Error(`Ollama [${response.status}]: ${text}`);
  }

  const raw = toRecord(await response.json());
  return {
    content: toString(raw.response, ""),
    tokens: {
      prompt: toNumber(raw.prompt_eval_count, 0),
      completion: toNumber(raw.eval_count, 0),
    },
    cost: 0, // Local model = free
  };
}

async function executeViaOmniRoute(
  model: string,
  task: string,
  context: string,
  timeout: number
): Promise<{ content: string; tokens: { prompt: number; completion: number }; cost: number }> {
  const messages: Array<{ role: string; content: string }> = [];
  if (context) {
    messages.push({ role: "system", content: `Context:\n${context}` });
  }
  messages.push({ role: "user", content: task });

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (OMNIROUTE_API_KEY) headers.Authorization = `Bearer ${OMNIROUTE_API_KEY}`;

  const response = await fetch(`${OMNIROUTE_BASE_URL}/v1/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ model, messages, stream: false }),
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "Unknown error");
    throw new Error(`OmniRoute [${response.status}]: ${text}`);
  }

  const raw = toRecord(await response.json());
  const choices = Array.isArray(raw.choices) ? raw.choices : [];
  const firstChoice = toRecord(choices[0]);
  const message = toRecord(firstChoice.message);
  const usage = toRecord(raw.usage);

  return {
    content: toString(message.content, ""),
    tokens: {
      prompt: toNumber(usage.prompt_tokens, 0),
      completion: toNumber(usage.completion_tokens, 0),
    },
    cost: toNumber(raw.cost, 0),
  };
}

async function executeViaOpenRouter(
  model: string,
  task: string,
  context: string,
  timeout: number
): Promise<{ content: string; tokens: { prompt: number; completion: number }; cost: number }> {
  const messages: Array<{ role: string; content: string }> = [];
  if (context) {
    messages.push({ role: "system", content: `Context:\n${context}` });
  }
  messages.push({ role: "user", content: task });

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      "HTTP-Referer": "https://omniroute.online",
      "X-Title": "OmniRoute Delegate",
    },
    body: JSON.stringify({ model, messages, stream: false }),
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "Unknown error");
    throw new Error(`OpenRouter [${response.status}]: ${text}`);
  }

  const raw = toRecord(await response.json());
  const choices = Array.isArray(raw.choices) ? raw.choices : [];
  const firstChoice = toRecord(choices[0]);
  const message = toRecord(firstChoice.message);
  const usage = toRecord(raw.usage);

  return {
    content: toString(message.content, ""),
    tokens: {
      prompt: toNumber(usage.prompt_tokens, 0),
      completion: toNumber(usage.completion_tokens, 0),
    },
    cost: toNumber(raw.cost, 0),
  };
}

// ============ Gateway Executor Map ============

const GATEWAY_EXECUTORS: Record<
  string,
  (
    model: string,
    task: string,
    context: string,
    timeout: number
  ) => Promise<{ content: string; tokens: { prompt: number; completion: number }; cost: number }>
> = {
  ollama: executeViaOllama,
  omniroute: executeViaOmniRoute,
  openrouter: executeViaOpenRouter,
};

// ============ Main Handler ============

export async function handleDelegateTask(args: {
  task: string;
  context?: string;
  preferredGateway?: string;
  maxCost?: number;
  timeout?: number;
}): Promise<{
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}> {
  const start = Date.now();
  const timeout = args.timeout ?? 30000;

  try {
    // Step 1: Classify intent
    const intent = classifyPromptIntent(args.task, args.context);

    // Extend timeout for reasoning tasks
    const effectiveTimeout = intent === "reasoning" ? Math.max(timeout, 60000) : timeout;

    // Step 2: Discover gateways
    const gateways = await discoverGateways();
    const availableGateways = gateways.filter((g) => g.available);

    if (availableGateways.length === 0) {
      const msg = "No gateways available. Ensure OmniRoute, Ollama, or OpenRouter is running.";
      await logToolCall("omniroute_delegate_task", args, null, Date.now() - start, false, msg);
      return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
    }

    // Step 3: Determine gateway priority
    let orderedGateways: string[];
    if (args.preferredGateway) {
      // User override: try preferred first, then fallback chain
      orderedGateways = [
        args.preferredGateway,
        ...GATEWAY_PRIORITY[intent].filter((g) => g !== args.preferredGateway),
      ];
    } else {
      orderedGateways = GATEWAY_PRIORITY[intent];
    }

    // Filter to only available gateways
    const availableNames = new Set(availableGateways.map((g) => g.name));
    const gatewayChain = orderedGateways.filter((g) => availableNames.has(g));

    if (gatewayChain.length === 0) {
      const msg = `No suitable gateway available for intent "${intent}". Available: ${availableGateways.map((g) => g.name).join(", ")}`;
      await logToolCall("omniroute_delegate_task", args, null, Date.now() - start, false, msg);
      return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
    }

    // Step 4: Execute with fallback chain
    let fallbacksUsed = 0;
    let lastError = "";

    for (const gatewayName of gatewayChain) {
      const executor = GATEWAY_EXECUTORS[gatewayName];
      if (!executor) continue;

      const models = GATEWAY_MODELS[gatewayName];
      if (!models) continue;

      const model = models[intent];

      try {
        const execResult = await executor(model, args.task, args.context ?? "", effectiveTimeout);

        // Check budget constraint
        if (args.maxCost !== undefined && execResult.cost > args.maxCost) {
          lastError = `Cost $${execResult.cost} exceeds budget $${args.maxCost}`;
          fallbacksUsed++;
          continue;
        }

        const result: DelegateResult = {
          result: execResult.content,
          gateway: gatewayName,
          model,
          cost: Math.round(execResult.cost * 1000000) / 1000000,
          latencyMs: Date.now() - start,
          tokensUsed: execResult.tokens,
          fallbacksUsed,
          intentDetected: intent,
        };

        await logToolCall(
          "omniroute_delegate_task",
          { task: args.task.slice(0, 100), intent, gateway: gatewayName },
          {
            gateway: result.gateway,
            model: result.model,
            cost: result.cost,
            latencyMs: result.latencyMs,
            fallbacksUsed: result.fallbacksUsed,
          },
          Date.now() - start,
          true
        );

        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        fallbacksUsed++;
        // Continue to next gateway in fallback chain
      }
    }

    // All gateways failed
    const msg = `All gateways exhausted after ${fallbacksUsed} fallbacks. Last error: ${lastError}`;
    await logToolCall("omniroute_delegate_task", args, null, Date.now() - start, false, msg);
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await logToolCall("omniroute_delegate_task", args, null, Date.now() - start, false, msg);
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  }
}

// ============ Discovery Handler ============

export async function handleDiscoverGateways(): Promise<{
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}> {
  const start = Date.now();
  try {
    const gateways = await discoverGateways();

    const result = {
      gateways: gateways.map((g) => ({
        name: g.name,
        available: g.available,
        latencyMs: g.latencyMs,
        costTier: g.costTier,
        capabilities: g.capabilities,
        models: g.available ? GATEWAY_MODELS[g.name] || {} : {},
      })),
      summary: {
        total: gateways.length,
        available: gateways.filter((g) => g.available).length,
        cheapestAvailable:
          gateways
            .filter((g) => g.available)
            .sort((a, b) => {
              const tierOrder = { free: 0, cheap: 1, standard: 2, premium: 3 };
              return tierOrder[a.costTier] - tierOrder[b.costTier];
            })[0]?.name || "none",
      },
    };

    await logToolCall("omniroute_discover_gateways", {}, result.summary, Date.now() - start, true);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await logToolCall("omniroute_discover_gateways", {}, null, Date.now() - start, false, msg);
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  }
}
