/**
 * @vitest-environment node
 */

import {
  encrypt,
  decrypt,
  isMasterKeyConfigured,
  createKeyHint,
  validateKeyFormat,
  MasterKeyNotConfiguredError,
  DecryptionError,
} from "../crypto";
import { describe, it, expect, beforeEach, afterEach } from "vitest";

const TEST_KEY_HEX = "a".repeat(64);

describe("crypto", () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = process.env;
    process.env = { ...originalEnv, OMNI_MASTER_KEY: TEST_KEY_HEX };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("encrypts and decrypts back to original value", async () => {
    const plaintext = "sk-ant-test123456789";
    const encrypted = await encrypt(plaintext);
    const decrypted = await decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it("generates unique ciphertext for same plaintext", async () => {
    const plaintext = "sk-ant-same-value";
    const encrypted1 = await encrypt(plaintext);
    const encrypted2 = await encrypt(plaintext);
    expect(encrypted1.ciphertext).not.toBe(encrypted2.ciphertext);
  });

  it("throws error when key not configured", async () => {
    delete process.env.OMNI_MASTER_KEY;
    await expect(encrypt("test")).rejects.toThrow(MasterKeyNotConfiguredError);
  });

  it("isMasterKeyConfigured returns true when key is valid", () => {
    expect(isMasterKeyConfigured()).toBe(true);
  });

  it("isMasterKeyConfigured returns false when key is not set", () => {
    delete process.env.OMNI_MASTER_KEY;
    expect(isMasterKeyConfigured()).toBe(false);
  });

  it("createKeyHint creates 6-char prefix with ellipsis", () => {
    expect(createKeyHint("sk-ant-abcdef")).toBe("sk-ant...");
  });

  it("validateKeyFormat validates Anthropic key format", () => {
    expect(validateKeyFormat("sk-ant-api123", "anthropic")).toBe(true);
  });
});