#!/usr/bin/env npx tsx
/**
 * setup-oauth-env.ts
 * Garante que todas as variáveis OAuth estão no .env.local.
 * Gera JWT_SECRET automaticamente se não existir.
 * Não sobrescreve valores já preenchidos.
 */
import { randomBytes } from "crypto";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

const ENV_PATH = resolve(process.cwd(), ".env.local");

const REQUIRED_VARS: Record<string, string | null> = {
  JWT_SECRET: null,
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  NEXT_PUBLIC_GOOGLE_ENABLED: "false",
  GITHUB_CLIENT_ID: "",
  GITHUB_CLIENT_SECRET: "",
  NEXT_PUBLIC_GITHUB_ENABLED: "false",
  NEXT_PUBLIC_APP_URL: "http://localhost:20128",
  ADMIN_SEED_EMAIL: "",
};

function parseEnv(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    result[key] = value;
  }
  return result;
}

function main() {
  let content = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, "utf-8") : "";
  const existing = parseEnv(content);
  const added: string[] = [];
  const skipped: string[] = [];

  for (const [key, defaultValue] of Object.entries(REQUIRED_VARS)) {
    if (existing[key] !== undefined && existing[key] !== "") {
      skipped.push(key);
      continue;
    }

    let value: string;
    if (key === "JWT_SECRET") {
      value = randomBytes(64).toString("hex");
      console.log(`✅ JWT_SECRET gerado: ${value.slice(0, 8)}...`);
    } else {
      value = defaultValue ?? "";
    }

    if (existing[key] !== undefined) {
      content = content.replace(new RegExp(`^${key}=.*$`, "m"), `${key}=${value}`);
    } else {
      if (!content.endsWith("\n") && content.length > 0) content += "\n";
      content += `${key}=${value}\n`;
    }
    added.push(key);
  }

  writeFileSync(ENV_PATH, content, "utf-8");

  console.log("\n📋 Resumo:");
  if (added.length > 0) console.log(`  Adicionadas/actualizadas: ${added.join(", ")}`);
  if (skipped.length > 0) console.log(`  Já existentes (não alteradas): ${skipped.join(", ")}`);
  console.log("\n⚠️  Ainda por preencher manualmente no .env.local:");
  console.log("  - GOOGLE_CLIENT_ID");
  console.log("  - GOOGLE_CLIENT_SECRET");
  console.log("  - GITHUB_CLIENT_ID");
  console.log("  - GITHUB_CLIENT_SECRET");
  console.log("  - ADMIN_SEED_EMAIL");
  console.log("\n  Após preencher, altera NEXT_PUBLIC_GOOGLE_ENABLED e/ou");
  console.log("  NEXT_PUBLIC_GITHUB_ENABLED para 'true'.\n");
}

main();
