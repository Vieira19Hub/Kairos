import {
  type SecretsProvider,
  type SecretsManagerConfig,
  type SecretsManagerStatus,
  type CachedSecret,
} from "./secretsProvider";
import { EnvSecretsProvider } from "./providers/envProvider";
import { DopplerSecretsProvider } from "./providers/dopplerProvider";
import { AwsSecretsProvider } from "./providers/awsProvider";
import { VaultSecretsProvider } from "./providers/vaultProvider";

const DEFAULT_CACHE_TTL_MS = 60_000;
const DEFAULT_CACHE_MAX_SIZE = 500;

class SecretsManager {
  private providers: SecretsProvider[];
  private cache: Map<string, CachedSecret> = new Map();
  private cacheTtlMs: number;
  private cacheMaxSize: number;
  private cacheHits = 0;
  private cacheMisses = 0;
  private lastError: string | undefined;

  constructor(config: SecretsManagerConfig) {
    this.providers = config.providers.filter((p) => p.isConfigured());
    this.cacheTtlMs = config.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.cacheMaxSize = config.cacheMaxSize ?? DEFAULT_CACHE_MAX_SIZE;

    const hasEnv = this.providers.some((p) => p.config.name === "env");
    if (!hasEnv) {
      this.providers.push(new EnvSecretsProvider());
    }

    this.providers.sort((a, b) => a.config.priority - b.config.priority);
  }

  async getSecret(key: string): Promise<string | null> {
    const cacheKey = key;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      this.cacheHits++;
      return cached.value;
    }

    this.cacheMisses++;

    for (const provider of this.providers) {
      if (!provider.config.enabled) continue;

      try {
        const value = await provider.getSecret(key);
        if (value !== null) {
          this.setCache(cacheKey, value);
          this.lastError = undefined;
          return value;
        }
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : String(err);
      }
    }

    return null;
  }

  async getSecrets(prefix?: string): Promise<Record<string, string>> {
    const result: Record<string, string> = {};

    for (const provider of this.providers) {
      if (!provider.config.enabled) continue;

      try {
        const secrets = await provider.getSecrets(prefix);
        for (const secret of secrets) {
          if (!(secret.key in result)) {
            result[secret.key] = secret.value;
          }
        }
      } catch {
      }
    }

    return result;
  }

  async setSecret(key: string, value: string): Promise<void> {
    const writableProviders = this.providers.filter((p) => p.config.name !== "env");

    if (writableProviders.length === 0) {
      throw new Error("No writable secrets provider configured");
    }

    for (const provider of writableProviders) {
      try {
        await provider.setSecret(key, value);
        this.invalidate(key);
        return;
      } catch {
      }
    }

    throw new Error("All writable providers failed to set secret");
  }

  async deleteSecret(key: string): Promise<void> {
    const writableProviders = this.providers.filter((p) => p.config.name !== "env");

    if (writableProviders.length === 0) {
      throw new Error("No writable secrets provider configured");
    }

    for (const provider of writableProviders) {
      try {
        await provider.deleteSecret(key);
        this.invalidate(key);
        return;
      } catch {
      }
    }

    throw new Error("All writable providers failed to delete secret");
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }

  clearCache(): void {
    this.cache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  private setCache(key: string, value: string): void {
    if (this.cache.size >= this.cacheMaxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
  }

  async getStatus(): Promise<SecretsManagerStatus> {
    this.cleanupExpired();

    const providerStatuses = await Promise.all(
      this.providers.map(async (provider) => {
        const health = await provider.healthCheck().catch(() => ({
          healthy: false,
          latencyMs: undefined,
          error: "health check failed",
        }));

        return {
          name: provider.config.name,
          enabled: provider.config.enabled,
          healthy: health.healthy,
          priority: provider.config.priority,
          latencyMs: health.latencyMs,
        };
      })
    );

    const activeProvider = providerStatuses.find(
      (p) => p.enabled && p.healthy
    )?.name ?? null;

    return {
      activeProvider,
      providers: providerStatuses,
      cacheSize: this.cache.size,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      lastError: this.lastError,
    };
  }
}

let instance: SecretsManager | null = null;

export function initSecretsManager(
  overrides?: Partial<SecretsManagerConfig>
): SecretsManager {
  const providers: SecretsProvider[] = [];

  if (process.env.DOPPLER_TOKEN) {
    providers.push(
      new DopplerSecretsProvider(
        process.env.DOPPLER_TOKEN,
        process.env.DOPPLER_PROJECT,
        process.env.DOPPLER_CONFIG ?? "dev"
      )
    );
  }

  if (process.env.AWS_SECRETS_ID) {
    providers.push(
      new AwsSecretsProvider(
        process.env.AWS_SECRETS_ID,
        process.env.AWS_REGION ?? "us-east-1",
        process.env.AWS_ACCESS_KEY_ID,
        process.env.AWS_SECRET_ACCESS_KEY,
        process.env.AWS_SESSION_TOKEN
      )
    );
  }

  if (process.env.VAULT_ADDR && process.env.VAULT_TOKEN) {
    providers.push(
      new VaultSecretsProvider(
        process.env.VAULT_ADDR,
        process.env.VAULT_TOKEN,
        process.env.VAULT_MOUNT ?? "secret",
        process.env.VAULT_NAMESPACE
      )
    );
  }

  instance = new SecretsManager({
    providers,
    cacheTtlMs: overrides?.cacheTtlMs,
    cacheMaxSize: overrides?.cacheMaxSize,
  });

  return instance;
}

export function getSecretsManager(): SecretsManager {
  if (!instance) {
    return initSecretsManager();
  }
  return instance;
}

export { SecretsManager };
