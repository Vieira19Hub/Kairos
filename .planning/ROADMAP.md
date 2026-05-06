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

## Milestone 4: Security & Enterprise ✅

- [x] Phase A: Envelope Encryption (AES-256-GCM)
  - `src/lib/crypto.ts` - Módulo de criptografia
  - `src/lib/providerKeyStore.ts` - Storage SQLite cifrado
  - `scripts/migrate-keys.ts` - Script de migração
  - `scripts/generate-master-key.ts` - Geração de master key
  - `src/lib/secretsFileManager.ts` - Cifração de ficheiros de config externos
- [x] Phase B: Secrets Manager Integration (Doppler/AWS/Vault)
  - `src/lib/secrets/secretsProvider.ts` — interface abstrata
  - `src/lib/secrets/providers/envProvider.ts` — fallback env (read-only)
  - `src/lib/secrets/providers/dopplerProvider.ts` — Doppler REST API
  - `src/lib/secrets/providers/awsProvider.ts` — AWS Secrets Manager SDK v3
  - `src/lib/secrets/providers/vaultProvider.ts` — HashiCorp Vault KV v2
  - `src/lib/secrets/secretsManager.ts` — orchestrator com cache (TTL=60s)
  - `src/app/api/admin/secrets/status/route.ts` — admin status endpoint
- [x] Phase C: Audit Compliance (SOC2, GDPR ready)
  - `src/lib/audit/auditLog.ts` — logAuditEvent(), queryAuditLog(), countAuditLog()
  - `src/lib/keys/keyRotation.ts` — Key TTL management
  - `src/lib/gdpr/userDataExport.ts` — GDPR Art. 15/20 (data export)
  - `src/lib/gdpr/userDataErasure.ts` — GDPR Art. 17 (right to erasure)
  - `src/app/api/admin/audit/route.ts` — audit log query endpoint
  - `src/app/api/admin/keys/ttl/route.ts` — key lifecycle management
  - `src/app/api/admin/gdpr/export/route.ts` — user data export
  - `src/app/api/admin/gdpr/erase/route.ts` — user data erasure
  - `ComplianceTab.tsx` — dashboard compliance panel

---

## 🧭 Status Atual

**Último commit:** `2ba10ddb` — Phase C: Audit Compliance  
**Branch:** 7 commits à frente da origin/main  
**Milestone 4: Security & Enterprise — 100% COMPLETO ✅**

### Commits Recentes

| Commit | Descrição |
|--------|-----------|
| `70660664` | Phase 5 OAuth (AdminUsersTab, HUD, health remediation) |
| `6aa2d421` | Phase B: Secrets Manager Integration (Doppler/AWS/Vault) |
| `2ba10ddb` | Phase C: Audit Compliance (SOC2 + GDPR) |

### 📌 Próximos Passos

1. Push para origin/main quando tiveres acesso
2. Configurar credenciais OAuth no `.env.local`
3. Testar fluxo OAuth no browser
4. Milestone 5: Production Readiness

---

_Status: Milestone 4 — COMPLETO ✅ — Ready for Production_  
_Last updated: 2026-05-07_