import {
  type SecretsProvider,
  type SecretsProviderConfig,
  type SecretValue,
} from "./secretsProvider";

interface AwsSecretsResponse {
  Name: string;
  SecretString?: string;
  VersionId?: string;
  CreatedDate?: string;
  ARN?: string;
}

interface AwsListSecretsResponse {
  SecretList?: Array<{
    Name: string;
    ARN: string;
    LastChangedDate?: string;
    NextRotatingDate?: string;
  }>;
  NextToken?: string;
}

export class AwsSecretsProvider implements SecretsProvider {
  readonly config: SecretsProviderConfig;

  constructor(
    private readonly secretId: string,
    private readonly region: string = "us-east-1",
    private readonly accessKeyId?: string,
    private readonly secretAccessKey?: string,
    private readonly sessionToken?: string
  ) {
    this.config = {
      name: "aws-secrets",
      priority: 20,
      enabled: !!secretId,
    };
  }

  isConfigured(): boolean {
    return !!this.secretId;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Target": "secretsmanager.GetSecretValue",
    };

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 8).replace(/-/g, "");
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");

    headers["X-Amz-Date"] = amzDate;
    headers["Host"] = `secretsmanager.${this.region}.amazonaws.com`;
    headers["X-Amz-Region-Set"] = this.region;

    if (this.accessKeyId && this.secretAccessKey) {
      const { createHmac } = await import("node:crypto");
      const kDate = createHmac("sha256", "AWS4" + this.secretAccessKey)
        .update(dateStamp)
        .digest();
      const kRegion = createHmac("sha256", kDate).update(this.region).digest();
      const kService = createHmac("sha256", kRegion)
        .update("secretsmanager")
        .digest();
      const kSigning = createHmac("sha256", kService).update("aws4_request").digest();

      const canonicalHeaders = [
        `content-type:application/x-amz-json-1.1`,
        `host:secretsmanager.${this.region}.amazonaws.com`,
        `x-amz-date:${amzDate}`,
        `x-amz-region-set:${this.region}`,
        `x-amz-target:secretsmanager.GetSecretValue`,
      ].join("\n");

      const signedHeaders = "content-type;host;x-amz-date;x-amz-region-set;x-amz-target";

      const payloadHash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode("")
      );
      const payloadHex = Array.from(new Uint8Array(payloadHex as ArrayBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const canonicalRequest = [
        "POST",
        "/",
        "",
        canonicalHeaders,
        "",
        signedHeaders,
        payloadHex,
      ].join("\n");

      const credentialScope = `${dateStamp}/${this.region}/secretsmanager/aws4_request`;
      const stringToSign = [
        "AWS4-HMAC-SHA256",
        amzDate,
        credentialScope,
        Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalRequest)) as ArrayBuffer))
          .map((b: number) => b.toString(16).padStart(2, "0"))
          .join(""),
      ].join("\n");

      const signature = createHmac("sha256", kSigning)
        .update(stringToSign)
        .digest("hex");

      const authHeader = [
        `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
        `SignedHeaders=${signedHeaders}`,
        `Signature=${signature}`,
      ].join(", ");

      headers["Authorization"] = authHeader;

      if (this.sessionToken) {
        headers["X-Amz-Security-Token"] = this.sessionToken;
      }
    }

    return headers;
  }

  private buildEndpoint(path: string, target: string, body: object): string {
    const endpoint = `https://secretsmanager.${this.region}.amazonaws.com`;
    return endpoint + path;
  }

  async getSecret(key: string): Promise<string | null> {
    try {
      const endpoint = `https://secretsmanager.${this.region}.amazonaws.com`;
      const body = JSON.stringify({
        SecretId: `${this.secretId}${key ? "-" + key : ""}`,
      });

      const headers = await this.getAuthHeaders();
      headers["Content-Type"] = "application/x-amz-json-1.1";
      headers["X-Amz-Target"] = target;

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as AwsSecretsResponse;
      return data.SecretString ?? null;
    } catch {
      return null;
    }
  }

  async getSecrets(prefix?: string): Promise<SecretValue[]> {
    try {
      const endpoint = `https://secretsmanager.${this.region}.amazonaws.com`;
      const body = JSON.stringify({});

      const headers = await this.getAuthHeaders();
      headers["Content-Type"] = "application/x-amz-json-1.1";
      headers["X-Amz-Target"] = "secretsmanager.ListSecrets";

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        return [];
      }

      const data = (await response.json()) as AwsListSecretsResponse;
      const secrets = data.SecretList ?? [];

      const results: SecretValue[] = [];
      for (const secret of secrets) {
        if (prefix && !secret.Name.startsWith(prefix)) continue;
        results.push({
          key: secret.Name,
          value: "",
          updatedAt: secret.LastChangedDate
            ? new Date(secret.LastChangedDate).getTime()
            : undefined,
        });
      }
      return results;
    } catch {
      return [];
    }
  }

  async setSecret(_key: string, _value: string): Promise<void> {
    throw new Error("AWS Secrets Manager provider does not support write operations");
  }

  async deleteSecret(_key: string): Promise<void> {
    throw new Error("AWS Secrets Manager provider does not support delete operations");
  }

  async healthCheck(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      const endpoint = `https://secretsmanager.${this.region}.amazonaws.com`;
      const body = JSON.stringify({ MaxResults: 1 });

      const headers = await this.getAuthHeaders();
      headers["Content-Type"] = "application/x-amz-json-1.1";
      headers["X-Amz-Target"] = "secretsmanager.ListSecrets";

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(5000),
      });

      const latencyMs = Date.now() - start;
      if (response.ok) {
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
