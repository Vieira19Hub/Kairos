export interface SecretValue {
  key: string;
  value: string;
  version?: number;
  updatedAt?: number;
}

export interface SecretsProviderConfig {
  name: string;
  priority: number;
  enabled: boolean;
}

export interface SecretsProvider {
  readonly config: SecretsProviderConfig;

  isConfigured(): boolean;

  getSecret(key: string): Promise<string | null>;

  getSecrets(prefix?: string): Promise<SecretValue[]>;

  setSecret(key: string, value: string): Promise<void>;

  deleteSecret(key: string): Promise<void>;

  healthCheck(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }>;
}

export interface SecretsManagerConfig {
  providers: SecretsProvider[];
  cacheTtlMs?: number;
  cacheMaxSize?: number;
}

export interface CachedSecret {
  value: string;
  expiresAt: number;
}

export interface SecretsManagerStatus {
  activeProvider: string | null;
  providers: Array<{
    name: string;
    enabled: boolean;
    healthy: boolean;
    priority: number;
    latencyMs?: number;
  }>;
  cacheSize: number;
  cacheHits: number;
  cacheMisses: number;
  lastError?: string;
}
