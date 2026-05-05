#!/usr/bin/env npx tsx
/**
 * test-oauth-endpoints.ts
 * Testa os endpoints OAuth enquanto o servidor está a correr.
 */

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:20128";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true, detail: "OK" });
    console.log(`  ✅ ${name}`);
  } catch (e: any) {
    results.push({ name, passed: false, detail: e.message });
    console.log(`  ❌ ${name}: ${e.message}`);
  }
}

async function main() {
  console.log(`\n🧪 OmniRoute — Teste de Endpoints OAuth`);
  console.log(`   Base URL: ${BASE_URL}\n`);

  await test("Servidor acessível", async () => {
    const r = await fetch(`${BASE_URL}/api/auth/status`, { redirect: "manual" });
    if (r.status === 0) throw new Error("Servidor não responde");
  });

  await test("GET /api/auth/status responde", async () => {
    const r = await fetch(`${BASE_URL}/api/auth/status`);
    if (!r.ok && r.status !== 401) throw new Error(`Status inesperado: ${r.status}`);
  });

  await test("GET /api/auth/google — responde (redirect ou erro controlado)", async () => {
    const r = await fetch(`${BASE_URL}/api/auth/google`, { redirect: "manual" });
    if (r.status !== 302 && r.status !== 200 && r.status !== 400 && r.status !== 500) {
      throw new Error(`Status inesperado: ${r.status}`);
    }
    if (r.status === 302) {
      const location = r.headers.get("location") ?? "";
      if (!location.includes("accounts.google.com") && !location.includes("error")) {
        throw new Error(`Redirect inesperado: ${location}`);
      }
    }
  });

  await test("GET /api/auth/github — responde (redirect ou erro controlado)", async () => {
    const r = await fetch(`${BASE_URL}/api/auth/github`, { redirect: "manual" });
    if (r.status !== 302 && r.status !== 200 && r.status !== 400 && r.status !== 500) {
      throw new Error(`Status inesperado: ${r.status}`);
    }
    if (r.status === 302) {
      const location = r.headers.get("location") ?? "";
      if (!location.includes("github.com") && !location.includes("error")) {
        throw new Error(`Redirect inesperado: ${location}`);
      }
    }
  });

  await test("GET /api/admin/users — exige autenticação (401 ou 403)", async () => {
    const r = await fetch(`${BASE_URL}/api/admin/users`);
    if (r.status !== 401 && r.status !== 403) {
      throw new Error(`Esperava 401/403, recebeu ${r.status} — endpoint pode estar sem protecção!`);
    }
  });

  await test("GET /login — página de login acessível", async () => {
    const r = await fetch(`${BASE_URL}/login`);
    if (!r.ok) throw new Error(`Status ${r.status}`);
    const text = await r.text();
    if (!text.includes("login") && !text.includes("Login") && !text.includes("password")) {
      throw new Error("Página de login parece não ter conteúdo esperado");
    }
  });

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;
  console.log(`\n${"─".repeat(50)}`);
  console.log(`📊 Resultado: ${passed}/${total} testes passaram`);

  if (passed === total) {
    console.log("✅ Todos os endpoints respondem correctamente!\n");
    console.log("📋 Próximo passo: testar o fluxo completo no browser");
    console.log("   Consulta o ficheiro CHECKLIST_OAuth_Manual.md\n");
  } else {
    console.log(
      "❌ Alguns testes falharam. Verifica se o servidor está a correr:\n   npm run dev\n"
    );
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Erro fatal:", e.message);
  console.error("Confirma que o servidor está a correr em:", BASE_URL);
  process.exit(1);
});
