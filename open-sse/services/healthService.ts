import { getOmniConfig } from "./configService.ts";

export interface ProviderHealth {
  name: string;
  status: "online" | "offline" | "missing";
  message?: string;
  installCommand?: string;
}

export async function checkProvidersHealth(): Promise<ProviderHealth[]> {
  const healths: ProviderHealth[] = [];

  // 1. Ollama Check
  try {
    const res = await fetch("http://localhost:11434/api/tags");
    if (res.ok) {
      healths.push({ name: "Ollama", status: "online" });
    } else {
      healths.push({
        name: "Ollama",
        status: "offline",
        message: "Ollama running but service unhealthy",
        installCommand: "ollama serve",
      });
    }
  } catch (e) {
    healths.push({
      name: "Ollama",
      status: "missing",
      message: "Ollama not detected localy",
      installCommand: "winget install Ollama.Ollama",
    });
  }

  // 2. OpenRouter Check (Key validation)
  const orKey = process.env.OPENROUTER_API_KEY;
  if (orKey && orKey.startsWith("sk-or")) {
    healths.push({ name: "OpenRouter", status: "online" });
  } else {
    healths.push({
      name: "OpenRouter",
      status: "missing",
      message: "API Key missing in .env",
      installCommand: "echo OPENROUTER_API_KEY=your_key >> .env",
    });
  }

  // 3. OmniRoute (Gemini) Check
  const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (geminiKey) {
    healths.push({ name: "OmniRoute", status: "online" });
  } else {
    healths.push({
      name: "OmniRoute",
      status: "missing",
      message: "Gemini Key missing in .env",
      installCommand: "setx GOOGLE_GENERATIVE_AI_API_KEY your_key",
    });
  }

  return healths;
}

export async function executeRemediation(providerName: string) {
  const healths = await checkProvidersHealth();
  const provider = healths.find((h) => h.name === providerName);

  if (provider?.installCommand) {
    // In a real scenario, we'd trigger a terminal command here.
    // For safety, we return the command to be confirmed by the agent/user.
    return provider.installCommand;
  }
  return null;
}
