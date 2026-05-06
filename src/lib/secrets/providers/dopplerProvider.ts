import {
  type SecretsProvider,
  type SecretsProviderConfig,
  type SecretValue,
} from "./secretsProvider";

interface DopplerSecretsResponse {
  secrets: Record<string, { computed: string; raw: string }>;
}

export class DopplerSecretsProvider implements SecretsProvider {
  readonly config: SecretsProviderConfig;

  constructor(
    private readonly token: string,
    private readonly project?: string,
    private readonly configName: string = "dev"
  ) {
    this.config = {
      name: "doppler",
      priority: 10,
      enabled: !!token,
    };
  }

  isConfigured(): boolean {
    return !!this.token;
  }

  private getBaseUrl(): string {
    return "https://api.doppler.com/v3/configs/config/secrets/download";
  }

  async getSecret(key: string): Promise<string | null> {
    try {
      const params = new URLSearchParams({
        format: "json",
        config: this.configName,
        ...(this.project ? { project: this.project } : {}),
      });

      const url = `${this.getBaseUrl()}?${params.toString()}`;
      const start = Date.now();
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as DopplerSecretsResponse;
      const secret = data.secrets?.[key]?.computed ?? data.secrets?.[key]?.raw;
      return secret ?? null;
    } catch {
      return null;
    }
  }

  async getSecrets(prefix?: string): Promise<SecretValue[]> {
    try {
      const params = new URLSearchParams({
        format: "json",
        config: this.configName,
        ...(this.project ? { project: this.project } : {}),
      });

      const url = `${this.getBaseUrl()}?${params.toString()}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        return [];
      }

      const data = (await response.json()) as DopplerSecretsResponse;
      const secrets = data.secrets ?? {};

      const results: SecretValue[] = [];
      for (const [key, secret] of Object.entries(secrets)) {
        if (prefix && !key.startsWith(prefix)) continue;
        results.push({
          key,
          value: secret.computed ?? secret.raw,
          updatedAt: Date.now(),
        });
      }
      return results;
    } catch {
      return [];
    }
  }

  async setSecret(_key: string, _value: string): Promise<void> {
    throw new Error("Doppler provider does not support write operations via REST API");
  }

  async deleteSecret(_key: string): Promise<void> {
    throw new Error("Doppler provider does not support delete operations via REST API");
  }

  async healthCheck(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      const params = new URLSearchParams({
        format: "json",
        config: this.configName,
        ...(this.project ? { project: this.project } : {}),
      });

      const url = `${this.getBaseUrl()}?${params.toString()}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5000),
      });

      const latencyMs = Date.now() - start;
      if (response.ok) {
        return { healthy: true, latencyMs };
      }
      return {
        healthy: false,
        latencyMs,
        error: `HTTP ${response.status}`,
      };
    } catch (err) {
      const latencyMs = Date.now() - start;
      return {
        healthy: false,
        latencyMs,
        error: err instanceof Error ? err.message : "unknown error",
      };
    }
  }
}
