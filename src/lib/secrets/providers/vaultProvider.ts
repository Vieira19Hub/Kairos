import {
  type SecretsProvider,
  type SecretsProviderConfig,
  type SecretValue,
} from "./secretsProvider";

export class VaultSecretsProvider implements SecretsProvider {
  readonly config: SecretsProviderConfig;

  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly mountPoint: string = "secret",
    private readonly namespace?: string
  ) {
    this.config = {
      name: "vault",
      priority: 30,
      enabled: !!url && !!token,
    };
  }

  isConfigured(): boolean {
    return !!this.url && !!this.token;
  }

  private buildPath(key: string): string {
    const cleanKey = key.replace(/^\/+/, "");
    return `${this.url}/v1/${this.mountPoint}/data/${cleanKey}`;
  }

  private buildListPath(prefix?: string): string {
    const path = prefix
      ? `${this.mountPoint}/metadata/${prefix.replace(/^\/+/, "")}`
      : `${this.mountPoint}/metadata/`;
    return `${this.url}/v1/${path}`;
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "X-Vault-Token": this.token,
      "Content-Type": "application/json",
    };
    if (this.namespace) {
      headers["X-Vault-Namespace"] = this.namespace;
    }
    return headers;
  }

  async getSecret(key: string): Promise<string | null> {
    try {
      const url = this.buildPath(key);
      const response = await fetch(url, {
        method: "GET",
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as {
        data?: { data?: { [k: string]: string }; metadata?: { version?: number } };
      };

      return data?.data?.data?.[key] ?? null;
    } catch {
      return null;
    }
  }

  async getSecrets(prefix?: string): Promise<SecretValue[]> {
    try {
      const url = this.buildListPath(prefix);
      const response = await fetch(url, {
        method: "LIST",
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        return [];
      }

      const data = (await response.json()) as {
        data?: {
          keys?: string[];
          metadata?: { version?: number; updated_time?: string };
        };
      };

      const keys = data?.data?.keys ?? [];
      const results: SecretValue[] = [];

      for (const key of keys) {
        const cleanKey = key.replace(/\/$/, "");
        const secretData = await this.getSecret(cleanKey);
        if (secretData !== null) {
          results.push({
            key: cleanKey,
            value: secretData,
            updatedAt: data?.data?.metadata?.updated_time
              ? new Date(data.data.metadata.updated_time).getTime()
              : undefined,
          });
        }
      }

      return results;
    } catch {
      return [];
    }
  }

  async setSecret(key: string, value: string): Promise<void> {
    const url = this.buildPath(key);
    const response = await fetch(url, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ data: { value } }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Vault write failed: HTTP ${response.status}`);
    }
  }

  async deleteSecret(key: string): Promise<void> {
    const url = this.buildPath(key);
    const response = await fetch(url, {
      method: "DELETE",
      headers: this.getHeaders(),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Vault delete failed: HTTP ${response.status}`);
    }
  }

  async healthCheck(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      const healthUrl = `${this.url}/v1/sys/health`;
      const response = await fetch(healthUrl, {
        method: "GET",
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000),
      });

      const latencyMs = Date.now() - start;
      if (response.ok || response.status === 429) {
        return { healthy: true, latencyMs };
      }
      return { healthy: false, latencyMs, error: `HTTP ${response.status}` };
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
