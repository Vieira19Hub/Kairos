#!/usr/bin/env node
/**
 * Script de migração de provider keys do .env para SQLite cifrado
 *
 * Uso: npx ts-node scripts/migrate-keys.ts
 *
 * Este script:
 * 1. Lê keys existentes do .env
 * 2. Cifra com AES-256-GCM
 * 3. Salva no SQLite
 * 4. Imprime relatório
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { encrypt, isMasterKeyConfigured } from "../src/lib/crypto";
import { saveProviderKey, listProviders, getProviderKeyCount } from "../src/lib/providerKeyStore";

const PROVIDER_ENV_KEYS: Record<string, string> = {
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
  gemini: "GEMINI_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  together: "TOGETHER_API_KEY",
  groq: "GROQ_API_KEY",
  mistral: "MISTRAL_API_KEY",
  fireworks: "FIREWORKS_API_KEY",
  cerebras: "CEREBRAS_API_KEY",
  perplexity: "PERPLEXITY_API_KEY",
  xai: "XAI_API_KEY",
  cloudflare: "CLOUDFLARE_AI_API_KEY",
  huggingface: "HUGGINGFACE_API_KEY",
  nebius: "NEBIUS_API_KEY",
  siliconflow: "SILICONFLOW_API_KEY",
  hyperbolic: "HYPERBOLIC_API_KEY",
};

async function main() {
  console.log("\n🔐 Kairos Key Migration Script\n");

  if (!isMasterKeyConfigured()) {
    console.error("❌ ERRO: KAIROS_MASTER_KEY não configurada!");
    console.log("\nExecute primeiro:");
    console.log("  npx ts-node scripts/generate-master-key.ts");
    process.exit(1);
  }

  const existingCount = await getProviderKeyCount();
  console.log(`📊 Keys já armazenadas no banco: ${existingCount}`);

  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) {
    console.log("⚠️  Arquivo .env não encontrado, pulando migração.");
    process.exit(0);
  }

  const envContent = readFileSync(envPath, "utf-8");
  const envLines = envContent.split("\n");

  const results: Array<{
    provider: string;
    envVar: string;
    status: "migrated" | "skipped" | "failed";
    error?: string;
  }> = [];

  for (const [provider, envVar] of Object.entries(PROVIDER_ENV_KEYS)) {
    const line = envLines.find((l) => l.startsWith(`${envVar}=`));
    if (!line) continue;

    const plainKey = line
      .split("=")[1]
      ?.trim()
      .replace(/^["']|["']$/g, "");
    if (!plainKey || plainKey.startsWith("${")) continue;

    const existingInDb = (await listProviders()).find((p) => p.provider === provider);
    if (existingInDb) {
      results.push({
        provider,
        envVar,
        status: "skipped",
        error: "já existe no banco",
      });
      continue;
    }

    try {
      await saveProviderKey(provider, plainKey);
      results.push({ provider, envVar, status: "migrated" });
    } catch (err) {
      results.push({
        provider,
        envVar,
        status: "failed",
        error: err instanceof Error ? err.message : "erro desconhecido",
      });
    }
  }

  console.log("\n📋 Relatório de Migração:");
  console.log("─".repeat(50));

  const migrated = results.filter((r) => r.status === "migrated");
  const skipped = results.filter((r) => r.status === "skipped");
  const failed = results.filter((r) => r.status === "failed");

  if (migrated.length > 0) {
    console.log("\n✅ Migradas:");
    for (const r of migrated) {
      console.log(`   ${r.provider} (${r.envVar})`);
    }
  }

  if (skipped.length > 0) {
    console.log("\n⏭️  Já existentes (pulado):");
    for (const r of skipped) {
      console.log(`   ${r.provider} - ${r.error}`);
    }
  }

  if (failed.length > 0) {
    console.log("\n❌ Falhas:");
    for (const r of failed) {
      console.log(`   ${r.provider} - ${r.error}`);
    }
  }

  if (migrated.length === 0 && skipped.length === 0 && failed.length === 0) {
    console.log("\n⚠️  Nenhuma key de provider encontrada no .env");
  } else {
    console.log("\n" + "─".repeat(50));
    console.log("\n⚠️  AVISO IMPORTANTE:");
    console.log("Remova manualmente as seguintes linhas do .env:");
    for (const r of [...migrated, ...skipped]) {
      console.log(`   ${r.envVar}`);
    }
    console.log("\nDepois faça commit das alterações.");
  }

  const newCount = await getProviderKeyCount();
  console.log(`\n📊 Total de keys cifradas no banco: ${newCount}`);
}

main().catch((err) => {
  console.error("❌ Erro fatal:", err);
  process.exit(1);
});
