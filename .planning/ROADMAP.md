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

## Milestone 4: Security & Enterprise

- [x] Phase A: Envelope Encryption (AES-256-GCM)
  - `src/lib/crypto.ts` - Módulo de criptografia
  - `src/lib/providerKeyStore.ts` - Storage SQLite cifrado
  - `scripts/migrate-keys.ts` - Script de migração
  - `scripts/generate-master-key.ts` - Geração de master key
- [ ] Phase B: Secrets Manager Integration (Doppler/AWS/Vault)
- [ ] Phase C: Audit Compliance (SOC2, GDPR ready)

---

## 🧭 Próximos Passos

### Imediato

1. Configurar credenciais OAuth (Google + GitHub) no .env.local
2. Testar fluxo OAuth no browser
3. Completar UI de gestão de utilizadores no dashboard

### Proximo Milestone

1. Iniciar Phase B: Secrets Manager Integration
2. Implementar Phase C: Audit Compliance (SOC2, GDPR)

---

_Status: Phase 5 (OAuth) complete - awaiting credentials configuration_
_Last updated: 2026-05-05_
