import {
  type SecretsProvider,
  type SecretsProviderConfig,
} from "./secretsProvider";

const ENV_PREFIX = "OMNI_SECRETS_";

export class EnvSecretsProvider implements SecretsProvider {
  readonly config: SecretsProviderConfig = {
    name: "env",
    priority: 999,
    enabled: true,
  };

  isConfigured(): boolean {
    return true;
  }

  async getSecret(key: string): Promise<string | null> {
    const envKey = ENV_PREFIX + key.toUpperCase().replace(/-/g, "_");
    return process.env[envKey] ?? null;
  }

  async getSecrets(prefix?: string): Promise<
    Array<{ key: string; value: string; version?: number; updatedAt?: number }>
  > {
    const results: Array<{ key: string; value: string }> = [];
    const searchPrefix = prefix
      ? ENV_PREFIX + prefix.toUpperCase().replace(/-/g, "_")
      : ENV_PREFIX;

    for (const [envKey, value] of Object.entries(process.env)) {
      if (!envKey.startsWith(searchPrefix)) continue;
      if (value === undefined) continue;
      const key = envKey.slice(ENV_PREFIX.length).replace(/_/g, "-").toLowerCase();
      results.push({ key, value });
    }
    return results;
  }

  async setSecret(_key: string, _value: string): Promise<void> {
    throw new Error("EnvSecretsProvider is read-only");
  }

  async deleteSecret(_key: string): Promise<void> {
    throw new Error("EnvSecretsProvider is read-only");
  }

  async healthCheck(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }> {
    return { healthy: true, latencyMs: 0 };
  }
}
