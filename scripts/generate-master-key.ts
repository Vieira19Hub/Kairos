#!/usr/bin/env node
/**
 * Script de geração de master key para envelope encryption
 *
 * Uso: npx ts-node scripts/generate-master-key.ts
 *
 * Gera 32 bytes aleatórios e imprime em formato hexadecimal.
 */

import { randomBytes } from "node:crypto";

function main() {
  console.log("\n🔑 OmniRoute Master Key Generator\n");

  const key = randomBytes(32);
  const keyHex = key.toString("hex");

  console.log("✅ Master key gerada com sucesso.\n");
  console.log("Adicione ao seu arquivo de ambiente:");
  console.log("(NUNCA commite este valor para o repositório)\n");
  console.log("  .env.local:");
  console.log("  ──────────");
  console.log(`  OMNI_MASTER_KEY=${keyHex}`);
  console.log("\n");
  console.log("⚠️  Para produção, use um secrets manager:");
  console.log("  • Doppler (https://doppler.com)");
  console.log("  • AWS Secrets Manager");
  console.log("  • Google Secret Manager");
  console.log("  • HashiCorp Vault");
  console.log("\n");

  console.log("📋 Próximos passos:");
  console.log("  1. Adicione a key ao .env.local");
  console.log("  2. Execute a migração:");
  console.log("     npx ts-node scripts/migrate-keys.ts");
  console.log("  3. Remova as keys do .env manualmente");
  console.log("  4. Faça commit das alterações\n");
}

main();