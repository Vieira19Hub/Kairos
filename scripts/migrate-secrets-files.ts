#!/usr/bin/env node
/**
 * Migrates existing plaintext secrets files to encrypted format
 * Usage: KAIROS_MASTER_KEY=... npx tsx scripts/migrate-secrets-files.ts
 */

import os from "os";
import path from "path";
import fs from "fs/promises";
import { readSecretsFile, writeSecretsFile, isEncrypted } from "../src/lib/secretsFileManager";
import { isMasterKeyConfigured } from "../src/lib/crypto";

const FILES_TO_MIGRATE = [
  {
    path: path.join(os.homedir(), ".cline", "data", "secrets.json"),
    sensitiveKeys: ["apiKey", "openAiApiKey", "anthropicApiKey", "geminiApiKey", "token", "secret"],
    name: "Cline secrets",
  },
  {
    path: path.join(
      process.platform === "win32"
        ? process.env.APPDATA || ""
        : path.join(os.homedir(), "Library", "Application Support"),
      "Claude",
      "claude_desktop_config.json"
    ),
    sensitiveKeys: ["apiKey", "api_key", "token", "ANTHROPIC_AUTH_TOKEN"],
    name: "Claude Desktop config",
  },
];

async function migrate() {
  console.log("🔐 Kairos Secrets Migration\n");

  if (!isMasterKeyConfigured()) {
    console.error("❌ KAIROS_MASTER_KEY not configured. Aborting.");
    console.error("   Set KAIROS_MASTER_KEY in .env.local or environment");
    process.exit(1);
  }

  for (const file of FILES_TO_MIGRATE) {
    console.log(`📄 ${file.name}: ${file.path}`);

    let data: Record<string, unknown> | null;
    try {
      data = await readSecretsFile(file.path, []);
    } catch {
      data = null;
    }

    if (!data) {
      console.log("   ⏭️  File not found, skipping.\n");
      continue;
    }

    let alreadyEncrypted = false;
    const checkEncrypted = (obj: Record<string, unknown>, keys: string[]): boolean => {
      for (const key of keys) {
        if (obj[key] && typeof obj[key] === "string" && isEncrypted(obj[key] as string)) {
          return true;
        }
        if (obj[key] && typeof obj[key] === "object" && obj[key] !== null) {
          if (checkEncrypted(obj[key] as Record<string, unknown>, keys)) {
            return true;
          }
        }
      }
      return false;
    };

    alreadyEncrypted = checkEncrypted(data, file.sensitiveKeys);

    if (alreadyEncrypted) {
      console.log("   ✅ Already encrypted, skipping.\n");
      continue;
    }

    const backupPath = file.path + ".backup." + Date.now();
    try {
      await fs.copyFile(file.path, backupPath);
      console.log(`   📦 Backup created: ${backupPath}`);
    } catch {
      console.log("   ⚠️  Could not create backup, continuing...");
    }

    await writeSecretsFile(file.path, data, file.sensitiveKeys);
    console.log("   ✅ Migrated successfully.\n");
  }

  console.log("✅ Migration complete!");
}

migrate().catch(console.error);
