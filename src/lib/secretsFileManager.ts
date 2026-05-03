/**
 * Secrets File Manager — Transparent encryption layer for external tool config files
 *
 * Provides encryption/decryption for sensitive values stored in JSON config files
 * of external CLI tools (Cline, Claude Desktop, Codex, etc.).
 * Uses AES-256-GCM envelope encryption via the crypto module.
 *
 * Usage:
 *   const { readSecretsFile, writeSecretsFile } = await import("./secretsFileManager");
 *   const data = await readSecretsFile("/path/to/secrets.json", ["apiKey", "token"]);
 *   await writeSecretsFile("/path/to/secrets.json", data, ["apiKey"]);
 */

import * as fs from "fs/promises";
import { encrypt, decrypt, isMasterKeyConfigured, type EncryptedValue } from "./crypto";

const ENCRYPTED_PREFIX = "omni_enc:";

export function isEncrypted(value: string): boolean {
  return typeof value === "string" && value.startsWith(ENCRYPTED_PREFIX);
}

export async function encryptSecret(plainValue: string): Promise<string> {
  if (!isMasterKeyConfigured()) return plainValue;
  if (isEncrypted(plainValue)) return plainValue;
  const encrypted: EncryptedValue = await encrypt(plainValue);
  return ENCRYPTED_PREFIX + JSON.stringify(encrypted);
}

export async function decryptSecret(storedValue: string): Promise<string> {
  if (!isMasterKeyConfigured()) return storedValue;
  if (!isEncrypted(storedValue)) return storedValue;
  const json = storedValue.slice(ENCRYPTED_PREFIX.length);
  const encrypted: EncryptedValue = JSON.parse(json);
  return decrypt(encrypted);
}

export async function readSecretsFile(
  filePath: string,
  sensitiveKeys: string[]
): Promise<Record<string, unknown> | null> {
  try {
    const content = await fs.readFile(filePath, "utf-8");
    const data = JSON.parse(content);
    await decryptFields(data, sensitiveKeys);
    return data;
  } catch (error: any) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export async function writeSecretsFile(
  filePath: string,
  data: Record<string, unknown>,
  sensitiveKeys: string[]
): Promise<void> {
  const toWrite = JSON.parse(JSON.stringify(data));
  await encryptFields(toWrite, sensitiveKeys);
  await fs.writeFile(filePath, JSON.stringify(toWrite, null, 2), "utf-8");
}

async function encryptFields(obj: Record<string, unknown>, sensitiveKeys: string[]): Promise<void> {
  for (const key of Object.keys(obj)) {
    if (sensitiveKeys.includes(key) && typeof obj[key] === "string" && obj[key]) {
      obj[key] = await encryptSecret(obj[key] as string);
    } else if (typeof obj[key] === "object" && obj[key] !== null) {
      await encryptFields(obj[key] as Record<string, unknown>, sensitiveKeys);
    }
  }
}

async function decryptFields(obj: Record<string, unknown>, sensitiveKeys: string[]): Promise<void> {
  for (const key of Object.keys(obj)) {
    if (sensitiveKeys.includes(key) && typeof obj[key] === "string") {
      obj[key] = await decryptSecret(obj[key] as string);
    } else if (typeof obj[key] === "object" && obj[key] !== null) {
      await decryptFields(obj[key] as Record<string, unknown>, sensitiveKeys);
    }
  }
}
