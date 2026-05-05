#!/usr/bin/env npx tsx
/**
 * verify-oauth-env.ts
 * Verifica se todas as variáveis de ambiente necessárias para OAuth estão configuradas.
 * Retorna exit code 0 se tudo OK, 1 se há erros.
 */
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const ENV_PATH = resolve(process.cwd(), ".env.local");

interface Check {
  key: string;
  required: boolean;
  condition?: (val: string) => boolean;
  hint: string;
}

const CHECKS: Check[] = [
  {
    key: "JWT_SECRET",
    required: true,
    condition: (v) => v.length >= 32,
    hint: "Corre: npx tsx scripts/setup-oauth-env.ts",
  },
  {
    key: "NEXT_PUBLIC_APP_URL",
    required: true,
    condition: (v) => v.startsWith("http"),
    hint: "Exemplo: http://localhost:20128",
  },
  {
    key: "ADMIN_SEED_EMAIL",
    required: false,
    condition: (v) => v.includes("@"),
    hint: "Email do primeiro admin (opcional mas recomendado)",
  },
  {
    key: "OMNI_MASTER_KEY",
    required: true,
    condition: (v) => v.length === 64,
    hint: "Corre: npx tsx scripts/generate-master-key.ts",
  },
];

const GOOGLE_CHECKS: Check[] = [
  {
    key: "GOOGLE_CLIENT_ID",
    required: false,
    condition: (v) => v.length > 10,
    hint: "Obtém no Google Cloud Console",
  },
  {
    key: "GOOGLE_CLIENT_SECRET",
    required: false,
    condition: (v) => v.length > 10,
    hint: "Obtém no Google Cloud Console",
  },
  {
    key: "NEXT_PUBLIC_GOOGLE_ENABLED",
    required: false,
    condition: (v) => v === "true",
    hint: "Coloca 'true' após preencher as credenciais",
  },
];

const GITHUB_CHECKS: Check[] = [
  {
    key: "GITHUB_CLIENT_ID",
    required: false,
    condition: (v) => v.length > 10,
    hint: "Obtém em github.com/settings/developers",
  },
  {
    key: "GITHUB_CLIENT_SECRET",
    required: false,
    condition: (v) => v.length > 10,
    hint: "Obtém em github.com/settings/developers",
  },
  {
    key: "NEXT_PUBLIC_GITHUB_ENABLED",
    required: false,
    condition: (v) => v === "true",
    hint: "Coloca 'true' após preencher as credenciais",
  },
];

function parseEnv(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    result[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return result;
}

function runChecks(checks: Check[], env: Record<string, string>, section: string): number {
  let errors = 0;
  console.log(`\n${section}`);
  for (const check of checks) {
    const val = env[check.key] ?? "";
    const present = val.length > 0;
    const valid = present && (!check.condition || check.condition(val));

    if (valid) {
      console.log(`  ✅ ${check.key}`);
    } else if (!present && !check.required) {
      console.log(`  ⏭️  ${check.key} — não configurado (opcional)`);
      console.log(`     → ${check.hint}`);
    } else {
      console.log(`  ❌ ${check.key} — ${present ? "valor inválido" : "em falta"}`);
      console.log(`     → ${check.hint}`);
      if (check.required) errors++;
    }
  }
  return errors;
}

function main() {
  if (!existsSync(ENV_PATH)) {
    console.error("❌ Ficheiro .env.local não encontrado!");
    console.error("   Cria-o e corre: npx tsx scripts/setup-oauth-env.ts");
    process.exit(1);
  }

  const env = parseEnv(readFileSync(ENV_PATH, "utf-8"));
  let totalErrors = 0;

  console.log("🔍 OmniRoute — Verificação de Ambiente OAuth\n");
  console.log(`   Ficheiro: ${ENV_PATH}`);

  totalErrors += runChecks(CHECKS, env, "🔐 Variáveis obrigatórias");
  runChecks(GOOGLE_CHECKS, env, "🔵 Google OAuth");
  runChecks(GITHUB_CHECKS, env, "⚫ GitHub OAuth");

  console.log("\n" + "─".repeat(50));
  if (totalErrors === 0) {
    console.log("✅ Ambiente pronto! Podes arrancar o servidor:\n   npm run dev\n");
  } else {
    console.log(`❌ ${totalErrors} erro(s) crítico(s) encontrado(s). Corrige e corre novamente.\n`);
    process.exit(1);
  }
}

main();
