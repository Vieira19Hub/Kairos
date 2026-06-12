/**
 * Crypto Module — AES-256-GCM Envelope Encryption for Provider Keys
 *
 * Uses envelope encryption to protect API keys of LLM providers.
 * Each key is encrypted with a unique IV before storing in the database.
 * The master key is loaded from environment variable KAIROS_MASTER_KEY.
 *
 * Usage:
 *   const { encrypt, decrypt, isMasterKeyConfigured } = await import("./lib/crypto");
 *   const encrypted = await encrypt("sk-ant-...");
 *   const decrypted = await decrypt(encrypted);
 */

import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  type Cipher,
  type Decipher,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const SCHEMA_VERSION = 1;

export class MasterKeyNotConfiguredError extends Error {
  constructor() {
    super("KAIROS_MASTER_KEY environment variable is not configured");
    this.name = "MasterKeyNotConfiguredError";
  }
}

export class DecryptionError extends Error {
  cause: string | undefined;

  constructor(cause?: string) {
    super(`Decryption failed: ${cause || "invalid data"}`);
    this.name = "DecryptionError";
    this.cause = cause;
  }
}

export interface EncryptedValue {
  ciphertext: string;
  iv: string;
  tag: string;
  version: number;
}

let _masterKey: Buffer | null = null;

function getMasterKey(): Buffer {
  if (_masterKey) return _masterKey;

  const keyHex = process.env.KAIROS_MASTER_KEY;
  if (!keyHex) {
    throw new MasterKeyNotConfiguredError();
  }

  if (keyHex.length !== 64) {
    throw new Error(
      `Invalid KAIROS_MASTER_KEY: expected 64 hex characters (32 bytes), got ${keyHex.length}. ` +
        `Run: npx ts-node scripts/generate-master-key.ts`
    );
  }

  const key = Buffer.from(keyHex, "hex");
  if (key.length !== KEY_LENGTH) {
    throw new Error(`Invalid KAIROS_MASTER_KEY: must be exactly ${KEY_LENGTH} bytes`);
  }

  _masterKey = key;
  return _masterKey;
}

export function isMasterKeyConfigured(): boolean {
  return !!process.env.KAIROS_MASTER_KEY && process.env.KAIROS_MASTER_KEY.length === 64;
}

export async function encrypt(plaintext: string): Promise<EncryptedValue> {
  if (!isMasterKeyConfigured()) {
    throw new MasterKeyNotConfiguredError();
  }

  const iv = randomBytes(IV_LENGTH);
  const key = getMasterKey();

  const cipher: Cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);

  const authTag = cipher.getAuthTag();

  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    tag: authTag.toString("base64"),
    version: SCHEMA_VERSION,
  };
}

export async function decrypt(encrypted: EncryptedValue): Promise<string> {
  if (!isMasterKeyConfigured()) {
    throw new MasterKeyNotConfiguredError();
  }

  const iv = Buffer.from(encrypted.iv, "base64");
  const tag = Buffer.from(encrypted.tag, "base64");
  const ciphertext = Buffer.from(encrypted.ciphertext, "base64");
  const key = getMasterKey();

  if (iv.length !== IV_LENGTH) {
    throw new DecryptionError(`invalid IV length: expected ${IV_LENGTH}, got ${iv.length}`);
  }

  if (tag.length !== AUTH_TAG_LENGTH) {
    throw new DecryptionError(
      `invalid auth tag length: expected ${AUTH_TAG_LENGTH}, got ${tag.length}`
    );
  }

  const decipher: Decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  decipher.setAuthTag(tag);

  try {
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString("utf8");
  } catch (err) {
    throw new DecryptionError(err instanceof Error ? err.message : "decryption failed");
  }
}

export function createKeyHint(key: string): string {
  if (key.length <= 8) return "****";
  return key.slice(0, 6) + "...";
}

export function validateKeyFormat(key: string, provider: string): boolean {
  const patterns: Record<string, RegExp> = {
    anthropic: /^sk-ant-[a-zA-Z0-9_-]+$/,
    openai: /^sk-[a-zA-Z0-9_-]+$/,
    gemini: /^AIza[0-9A-Za-z_-]+$/,
    deepseek: /^sk-[a-zA-Z0-9_-]+$/,
    openrouter: /^sk-or-[a-zA-Z0-9_-]+$/,
    google: /^AIza[0-9A-Za-z_-]+$/,
  };

  const pattern = patterns[provider.toLowerCase()];
  if (!pattern) return true;
  return pattern.test(key);
}
