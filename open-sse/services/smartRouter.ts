/**
 * OmniRoute Global Smart Router Service
 *
 * Centralizes intelligence for dynamic model selection and multi-layered fallback.
 * Integrates Intent Classification and Gateway Discovery.
 */

import { classifyPromptIntent, type IntentType } from "./intentClassifier.ts";
import { getOmniConfig } from "./configService.ts";

// ============ Gateway Configuration ============

// These could eventually come from DB/Settings, but for V1 we use the constants from delegateTools pattern
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";

export interface SmartRouteTarget {
  provider: string;
  model: string;
  intent: IntentType;
}

// ============ Routing Tables ============

const GATEWAY_MODELS: Record<string, Record<IntentType, string>> = {
  ollama: {
    code: "qwen2.5-coder:7b",
    reasoning: "llama3.1:8b",
    simple: "llama3.2:3b",
    medium: "llama3.1:8b",
  },
  omniroute: {
    code: "gemini/gemini-2.0-flash", // Fast and reliable for code snippets
    reasoning: "gemini/gemini-2.0-pro-exp-02-05",
    simple: "gemini/gemini-2.0-flash-lite-preview-02-05",
    medium: "gemini/gemini-2.0-flash",
  },
  openrouter: {
    code: "deepseek/deepseek-chat",
    reasoning: "google/gemini-2.0-pro-exp-02-05:free",
    simple: "google/gemma-2-9b-it:free",
    medium: "google/gemini-2.0-flash-001",
  },
};

// Priority chain based on intent
const GATEWAY_PRIORITY: Record<IntentType, string[]> = {
  simple: ["omniroute", "openrouter", "ollama"],
  medium: ["omniroute", "openrouter", "ollama"],
  code: ["omniroute", "openrouter", "ollama"],
  reasoning: ["omniroute", "openrouter", "ollama"],
};

// ============ Logic ============

/**
 * Extracts text content from a standard chat messages array.
 */
export function extractTextFromPayload(payload: any): string {
  const messages = payload?.messages || payload?.contents || [];
  if (!Array.isArray(messages)) return "";

  return messages
    .map((m: any) => {
      // OpenAI/Ollama format
      if (typeof m.content === "string") return m.content;
      if (Array.isArray(m.content)) {
        return m.content.map((c: any) => c.text || "").join("\n");
      }
      // Gemini format
      if (Array.isArray(m.parts)) {
        return m.parts.map((p: any) => p.text || "").join("\n");
      }
      return "";
    })
    .join("\n");
}

/**
 * Builds an ordered list of (provider, model) targets to try for a given payload.
 */
export async function buildSmartRoutingPlan(payload: any): Promise<SmartRouteTarget[]> {
  const promptText = extractTextFromPayload(payload);

  // Check for routing override
  const config = getOmniConfig();
  if (config.routingOverride) {
    return [
      {
        provider: config.routingOverride,
        model: "default",
        intent: "medium",
      },
    ];
  }

  const intent = classifyPromptIntent(promptText);

  const priorities = GATEWAY_PRIORITY[intent] || GATEWAY_PRIORITY["medium"];
  const plan: SmartRouteTarget[] = [];

  for (const gateway of priorities) {
    const modelTarget = GATEWAY_MODELS[gateway]?.[intent];
    if (!modelTarget) continue;

    let targetProvider = gateway;
    let targetModel = modelTarget;

    // Normalize 'omniroute' gateway to specific internal providers
    if (gateway === "omniroute") {
      if (modelTarget.includes("/")) {
        const parts = modelTarget.split("/");
        targetProvider = parts[0];
        targetModel = parts[1];
      }
    }

    plan.push({
      provider: targetProvider,
      model: targetModel,
      intent,
    });
  }

  return plan;
}
