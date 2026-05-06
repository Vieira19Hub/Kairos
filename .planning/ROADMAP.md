# Roadmap: OmniRoute

## Milestone 1: Protocol & Stability ✅

- [x] Phase 1: Core SSE Gateway Implementation
- [x] Phase 2: OpenAI Compatibility Layer (Chat/Completions)
- [x] Phase 3: Dashboard V1 (Provider Management)
- [x] Phase 4.1: Rate Limiting por API Key
- [x] Phase 4.2: Circuit Breaker para Providers
- [x] Phase 4.3: Structured Logging (Pino + OpenTelemetry)
- [x] Phase 4.4: Stream Recovery & Error Normalization
- [x] Phase 4.5: OpenAI Compatibility Test Suite

## Milestone 2: Ecosystem Expansion 🟡

- [x] Phase 5: OAuth Centralization (Google/GitHub Login) ✅
- [x] Phase 6: MCP Server Integration (25 tools, 3 transports)
- [x] Phase 7: Electron Desktop App Wrapper
- [x] Phase 8: Advanced Analytics & Token Usage Tracking

## Milestone 3: Intelligence & Optimization 🟡

- [x] Phase 9: Smart Routing (Cost/Latency/Accuracy)
- [x] Phase 10: Automatic Provider Fallback
- [x] Phase 11: Community Plugin System
- [x] Phase 12: Agent Task Delegation via MCP (delegate_task + discover_gateways)

## Milestone 4: Security & Enterprise 🟡

- [x] Phase A: Envelope Encryption (AES-256-GCM)
  - `src/lib/crypto.ts` - Módulo de criptografia
  - `src/lib/providerKeyStore.ts` - Storage SQLite cifrado
  - `scripts/migrate-keys.ts` - Script de migração
  - `scripts/generate-master-key.ts` - Geração de master key
  - `src/lib/secretsFileManager.ts` - Cifração de ficheiros de config externos
- [x] Phase B: Secrets Manager Integration (Doppler/AWS/Vault)
- [ ] Phase C: Audit Compliance (SOC2, GDPR ready)

---

## 🧭 Status Atual

**Último commit:** `70660664` — Phase 5 OAuth  
**Branch:** 6 commits à frente da origin/main  
**Fase atual:** Phase B completa — Secrets Manager Integration

### ✅ Completado Recentemente

- [x] Commit OAuth pendente (AdminUsersTab, APIs, HUD) — `70660664`
- [x] Phase B: Secrets Manager Integration (Doppler/AWS/Vault/Env)
  - `src/lib/secrets/secretsProvider.ts` — interface abstrata
  - `src/lib/secrets/providers/envProvider.ts` — fallback env (read-only)
  - `src/lib/secrets/providers/dopplerProvider.ts` — Doppler REST API
  - `src/lib/secrets/providers/awsProvider.ts` — AWS Secrets Manager SDK v3
  - `src/lib/secrets/providers/vaultProvider.ts` — HashiCorp Vault KV v2
  - `src/lib/secrets/secretsManager.ts` — orchestrator com cache (TTL=60s)
  - `src/app/api/admin/secrets/status/route.ts` — admin status endpoint
  - `tests/unit/secrets-manager.test.mjs` — 15 testes unitários

### 📌 Próximos Passos

1. **Phase C**: Audit Compliance (SOC2, GDPR)
2. Push para origin/main quando tiveres acesso
3. Configurar credenciais OAuth no `.env.local`
4. Testar fluxo OAuth no browser

---

_Status: Phase A & B Security Complete - Ready for Phase C_
_Last updated: 2026-05-06_
