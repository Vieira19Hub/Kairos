/**
 * @vitest-environment node
 */

import {
  isEncrypted,
  encryptSecret,
  decryptSecret,
  readSecretsFile,
  writeSecretsFile,
} from "../secretsFileManager";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs/promises";
import path from "path";
import os from "os";

const TEST_KEY_HEX = "a".repeat(64);

describe("secretsFileManager", () => {
  let originalEnv: NodeJS.ProcessEnv;
  let testDir: string;
  let testFilePath: string;

  beforeEach(() => {
    originalEnv = process.env;
    process.env = { ...originalEnv, OMNI_MASTER_KEY: TEST_KEY_HEX };
    testDir = path.join(os.tmpdir(), `secrets-test-${Date.now()}`);
    testFilePath = path.join(testDir, "test-secrets.json");
  });

  afterEach(async () => {
    process.env = originalEnv;
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  });

  describe("isEncrypted", () => {
    it("returns false for plaintext values", () => {
      expect(isEncrypted("sk-ant-test123")).toBe(false);
      expect(isEncrypted("plain-text")).toBe(false);
      expect(isEncrypted("")).toBe(false);
    });

    it("returns true for encrypted values with prefix", () => {
      expect(isEncrypted("omni_enc:{}")).toBe(true);
      expect(isEncrypted('omni_enc:{"ciphertext":"abc"}')).toBe(true);
    });
  });

  describe("encryptSecret -> decryptSecret", () => {
    it("encrypts and decrypts back to original value", async () => {
      const plaintext = "sk-ant-test123456789";
      const encrypted = await encryptSecret(plaintext);
      const decrypted = await decryptSecret(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it("returns plaintext when OMNI_MASTER_KEY not configured", async () => {
      delete process.env.OMNI_MASTER_KEY;
      const plaintext = "sk-ant-test123";
      const result = await encryptSecret(plaintext);
      expect(result).toBe(plaintext);
    });

    it("returns encrypted value as-is if already encrypted", async () => {
      const encrypted = 'omni_enc:{"ciphertext":"abc"}';
      const result = await encryptSecret(encrypted);
      expect(result).toBe(encrypted);
    });

    it("gracefully degrades when key not configured on decrypt", async () => {
      delete process.env.OMNI_MASTER_KEY;
      const plaintext = "sk-ant-test123";
      const result = await decryptSecret(plaintext);
      expect(result).toBe(plaintext);
    });
  });

  describe("writeSecretsFile -> readSecretsFile", () => {
    it("writes and reads JSON file with encrypted sensitive fields", async () => {
      await fs.mkdir(testDir, { recursive: true });

      const data = {
        apiKey: "sk-ant-secret-key-123",
        otherField: "plain-text-value",
        nested: {
          token: "nested-token-456",
        },
      };

      await writeSecretsFile(testFilePath, data, ["apiKey", "token"]);

      const writtenContent = await fs.readFile(testFilePath, "utf-8");
      const parsed = JSON.parse(writtenContent);

      expect(parsed.apiKey).toStartWith("omni_enc:");
      expect(parsed.otherField).toBe("plain-text-value");
      expect(parsed.nested.token).toStartWith("omni_enc:");

      const readData = await readSecretsFile(testFilePath, ["apiKey", "token"]);
      expect(readData?.apiKey).toBe("sk-ant-secret-key-123");
      expect(readData?.otherField).toBe("plain-text-value");
      expect(readData?.nested?.token).toBe("nested-token-456");
    });

    it("returns null for non-existent file", async () => {
      const result = await readSecretsFile("/nonexistent/path.json", ["apiKey"]);
      expect(result).toBe(null);
    });

    it("gracefully degrades when key not configured", async () => {
      delete process.env.OMNI_MASTER_KEY;
      await fs.mkdir(testDir, { recursive: true });

      const data = { apiKey: "sk-ant-test" };
      await writeSecretsFile(testFilePath, data, ["apiKey"]);

      const writtenContent = await fs.readFile(testFilePath, "utf-8");
      const parsed = JSON.parse(writtenContent);
      expect(parsed.apiKey).toBe("sk-ant-test");

      const readData = await readSecretsFile(testFilePath, ["apiKey"]);
      expect(readData?.apiKey).toBe("sk-ant-test");
    });

    it("handles empty sensitive fields", async () => {
      await fs.mkdir(testDir, { recursive: true });

      const data = {
        apiKey: "",
        otherField: "value",
      };

      await writeSecretsFile(testFilePath, data, ["apiKey"]);
      const result = await readSecretsFile(testFilePath, ["apiKey"]);
      expect(result?.apiKey).toBe("");
      expect(result?.otherField).toBe("value");
    });
  });
});
