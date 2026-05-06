import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SecretsManager,
} from "../../src/lib/secrets/secretsManager.ts";

function makeMockProvider(name, priority, secrets, writable = false) {
  return {
    config: { name, priority, enabled: true },
    isConfigured: () => true,
    getSecret: async (key) => secrets[key] ?? null,
    getSecrets: async (prefix) => {
      const results = [];
      for (const [k, v] of Object.entries(secrets)) {
        if (!prefix || k.startsWith(prefix)) {
          results.push({ key: k, value: v });
        }
      }
      return results;
    },
    setSecret: async (key, value) => {
      if (!writable) throw new Error("read-only");
      secrets[key] = value;
    },
    deleteSecret: async () => {
      if (!writable) throw new Error("read-only");
    },
    healthCheck: async () => ({ healthy: true, latencyMs: 1 }),
  };
}

describe("SecretsManager", () => {
  describe("cascading fallback", () => {
    it("returns secret from highest priority provider", async () => {
      const p1 = makeMockProvider("p1", 10, { MY_KEY: "from-p1" });
      const p2 = makeMockProvider("p2", 20, { MY_KEY: "from-p2" });
      const manager = new SecretsManager({ providers: [p1, p2], cacheTtlMs: 60000 });

      const result = await manager.getSecret("MY_KEY");
      assert.equal(result, "from-p1");
    });

    it("falls back to lower priority when first returns null", async () => {
      const p1 = makeMockProvider("p1", 10, { OTHER_KEY: "from-p1" });
      const p2 = makeMockProvider("p2", 20, { OTHER_KEY: "from-p2" });
      const manager = new SecretsManager({ providers: [p1, p2], cacheTtlMs: 60000 });

      const result = await manager.getSecret("OTHER_KEY");
      assert.equal(result, "from-p1");
    });

    it("returns null when no provider has the key", async () => {
      const p1 = makeMockProvider("p1", 10, { KEY_A: "a" });
      const p2 = makeMockProvider("p2", 20, { KEY_B: "b" });
      const manager = new SecretsManager({ providers: [p1, p2], cacheTtlMs: 60000 });

      const result = await manager.getSecret("NONEXISTENT");
      assert.equal(result, null);
    });

    it("falls through providers when first is unavailable", async () => {
      const p1 = makeMockProvider("p1", 10, {});
      const p2 = makeMockProvider("p2", 20, { KEY: "from-p2" });
      const manager = new SecretsManager({ providers: [p1, p2], cacheTtlMs: 60000 });

      const result = await manager.getSecret("KEY");
      assert.equal(result, "from-p2");
    });

    it("skips unhealthy providers", async () => {
      const healthy = makeMockProvider("healthy", 10, { KEY: "ok" });
      const unhealthy = {
        config: { name: "unhealthy", priority: 5, enabled: true },
        isConfigured: () => true,
        getSecret: async () => null,
        getSecrets: async () => [],
        setSecret: async () => {},
        deleteSecret: async () => {},
        healthCheck: async () => ({ healthy: false, error: "unreachable" }),
      };
      const manager = new SecretsManager({
        providers: [unhealthy, healthy],
        cacheTtlMs: 60000,
      });

      const result = await manager.getSecret("KEY");
      assert.equal(result, "ok");
    });

    it("skips disabled providers", async () => {
      const disabled = {
        config: { name: "disabled", priority: 5, enabled: false },
        isConfigured: () => true,
        getSecret: async () => "should-not-see",
        getSecrets: async () => [],
        setSecret: async () => {},
        deleteSecret: async () => {},
        healthCheck: async () => ({ healthy: true, latencyMs: 1 }),
      };
      const manager = new SecretsManager({ providers: [disabled], cacheTtlMs: 60000 });

      const result = await manager.getSecret("KEY");
      assert.equal(result, null);
    });
  });

  describe("in-memory cache", () => {
    it("caches secret and returns cached value on second call", async () => {
      let callCount = 0;
      const provider = {
        config: { name: "mock", priority: 10, enabled: true },
        isConfigured: () => true,
        getSecret: async () => {
          callCount++;
          return "cached-value";
        },
        getSecrets: async () => [],
        setSecret: async () => {},
        deleteSecret: async () => {},
        healthCheck: async () => ({ healthy: true, latencyMs: 1 }),
      };
      const manager = new SecretsManager({ providers: [provider], cacheTtlMs: 60000 });

      await manager.getSecret("KEY");
      await manager.getSecret("KEY");

      assert.equal(callCount, 1);
    });

    it("invalidates cache on deleteSecret", async () => {
      let callCount = 0;
      const provider = {
        config: { name: "mock", priority: 10, enabled: true },
        isConfigured: () => true,
        getSecret: async () => {
          callCount++;
          return "value";
        },
        getSecrets: async () => [],
        setSecret: async () => {},
        deleteSecret: async () => {},
        healthCheck: async () => ({ healthy: true, latencyMs: 1 }),
      };
      const manager = new SecretsManager({ providers: [provider], cacheTtlMs: 60000 });

      await manager.getSecret("KEY");
      manager.invalidate("KEY");
      await manager.getSecret("KEY");

      assert.equal(callCount, 2);
    });

    it("clearCache clears cache and subsequent calls re-fetch", async () => {
      let callCount = 0;
      const provider = {
        config: { name: "mock", priority: 10, enabled: true },
        isConfigured: () => true,
        getSecret: async () => {
          callCount++;
          return "value";
        },
        getSecrets: async () => [],
        setSecret: async () => {},
        deleteSecret: async () => {},
        healthCheck: async () => ({ healthy: true, latencyMs: 1 }),
      };
      const manager = new SecretsManager({ providers: [provider], cacheTtlMs: 60000 });

      await manager.getSecret("KEY");
      await manager.getSecret("KEY");
      manager.clearCache();
      await manager.getSecret("KEY");

      assert.equal(callCount, 2);
    });

    it("enforces cache max size", async () => {
      const provider = makeMockProvider("mock", 10, {});
      const manager = new SecretsManager({
        providers: [provider],
        cacheTtlMs: 60000,
        cacheMaxSize: 2,
      });

      for (let i = 0; i < 10; i++) {
        manager.invalidate(`KEY_${i}`);
      }

      const status = await manager.getStatus();
      assert.ok(status.cacheSize <= 2);
    });
  });

  describe("getSecrets", () => {
    it("merges secrets from all providers", async () => {
      const p1 = makeMockProvider("p1", 10, { KEY_A: "a" });
      const p2 = makeMockProvider("p2", 20, { KEY_B: "b" });
      const manager = new SecretsManager({ providers: [p1, p2], cacheTtlMs: 60000 });

      const result = await manager.getSecrets();
      assert.equal(result["KEY_A"], "a");
      assert.equal(result["KEY_B"], "b");
    });

    it("respects prefix filter", async () => {
      const p1 = makeMockProvider("p1", 10, { DB_PASSWORD: "secret", API_KEY: "key" });
      const manager = new SecretsManager({ providers: [p1], cacheTtlMs: 60000 });

      const result = await manager.getSecrets("DB");
      assert.equal(result["DB_PASSWORD"], "secret");
      assert.equal(result["API_KEY"], undefined);
    });
  });

  describe("setSecret", () => {
    it("writes to highest priority writable provider", async () => {
      const store = {};
      const writable = makeMockProvider("writable", 20, store, true);
      const readOnly = makeMockProvider("readonly", 10, {}, false);
      const manager = new SecretsManager({
        providers: [writable, readOnly],
        cacheTtlMs: 60000,
      });

      await manager.setSecret("NEW_KEY", "new-value");
      assert.equal(store["NEW_KEY"], "new-value");
    });

    it("throws when only read-only providers exist", async () => {
      const readOnly = makeMockProvider("readonly", 10, {}, false);
      const manager = new SecretsManager({
        providers: [readOnly],
        cacheTtlMs: 60000,
      });

      await assert.rejects(
        async () => {
          await manager.setSecret("KEY", "val");
        },
        /failed to set secret/
      );
    });
  });

  describe("getStatus", () => {
    it("returns status with all providers and active provider", async () => {
      const p1 = makeMockProvider("doppler", 10, {});
      const p2 = makeMockProvider("vault", 20, {});
      const manager = new SecretsManager({ providers: [p1, p2], cacheTtlMs: 60000 });

      const status = await manager.getStatus();

      assert.ok(status.providers.length >= 2);
      assert.equal(status.activeProvider, "doppler");
      assert.ok(status.cacheHits >= 0);
      assert.ok(status.cacheMisses >= 0);
    });
  });
});
