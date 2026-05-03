# Phase 12: Agent Task Delegation via MCP

**Status:** 🟡 Em Progresso
**Milestone:** 3 — Intelligence & Optimization
**Criado:** 2026-04-30
**Autor:** Claude Opus 4.6 (via Antigravity)

---

## 🎯 Objetivo

Criar o MCP tool `omniroute_delegate_task` que permite ao agente orquestrador (Antigravity) delegar tarefas para sub-agentes ativos no ambiente de trabalho do usuário, otimizando custos de tokens.

## 🧠 Conceito Central

Quando um usuário envia uma tarefa ao Antigravity, o agente orquestrador:

1. **Classifica** a tarefa usando o `intentClassifier` + `taskAwareRouter` já existentes
2. **Seleciona** o gateway/agente mais econômico disponível
3. **Delega** a tarefa via MCP tool com retry automático
4. **Retorna** o resultado consolidado ao usuário

## 🔌 Gateways Suportados

| Gateway                 | Protocolo                   | Custo Relativo                 | Melhor Para        |
| ----------------------- | --------------------------- | ------------------------------ | ------------------ |
| **OmniRoute** (local)   | HTTP `/v1/chat/completions` | ⬇️ Baixo (usa contas próprias) | Coding, análise    |
| **OpenRouter** (cloud)  | HTTP OpenAI-compatible      | ⬆️ Médio (pay-per-token)       | Fallback universal |
| **KiloCode** (extensão) | VS Code Extension API       | ⬇️ Baixo (modelo free-tier)    | Código rápido      |
| **Ollama** (local)      | HTTP `/api/generate`        | 🟢 Zero (local)                | Tarefas simples    |

## 📐 Áreas de Design Discutidas

### 1. Classificação de Complexidade (Scoring)

O scoring de complexidade usa o `intentClassifier.ts` existente como base, estendido com um cálculo de tokens estimado:

```
complexityScore = (intentType weight) × (tokenEstimate factor) × (context depth)
```

- **`simple`** (score < 0.3) → Ollama/Modelo gratuito
- **`medium`** (0.3–0.6) → OmniRoute com combo econômico
- **`code`** (0.6–0.8) → OmniRoute/KiloCode
- **`reasoning`** (> 0.8) → OpenRouter com modelo premium

### 2. Protocolo de Delegação

```typescript
interface DelegateTaskInput {
  task: string; // Descrição da tarefa
  context?: string; // Contexto adicional (arquivo aberto, etc.)
  preferredGateway?: string; // Gateway preferido (override manual)
  maxCost?: number; // Limite de custo em USD
  timeout?: number; // Timeout em ms (default: 30000)
}

interface DelegateTaskOutput {
  result: string; // Resposta do sub-agente
  gateway: string; // Gateway que executou
  model: string; // Modelo utilizado
  cost: number; // Custo estimado em USD
  latencyMs: number; // Latência total
  tokensUsed: {
    prompt: number;
    completion: number;
  };
  fallbacksUsed: number; // Quantos fallbacks foram acionados
}
```

### 3. Cadeia de Fallback

```
Ollama (local, custo zero)
  ↓ falha?
OmniRoute combo econômico (free-tier accounts)
  ↓ falha?
OmniRoute combo padrão (paid accounts)
  ↓ falha?
OpenRouter (cloud, pay-per-token)
```

### 4. Descoberta de Gateways

O tool detecta automaticamente quais gateways estão disponíveis via health check:

- **OmniRoute:** `GET http://localhost:20128/api/monitoring/health`
- **Ollama:** `GET http://localhost:11434/api/version`
- **OpenRouter:** Verifica se `OPENROUTER_API_KEY` está configurada
- **KiloCode:** Verifica se a extensão está ativa no VS Code

---

## ✅ Decisões Tomadas

1. O tool será registrado como `omniroute_delegate_task` no MCP server existente
2. Reutiliza o `intentClassifier.ts` e `taskAwareRouter.ts` já implementados
3. A cadeia de fallback prioriza custo zero (Ollama → free-tier → paid → cloud)
4. O timeout padrão é 30s, mas tarefas de `reasoning` recebem 60s
5. O scope MCP necessário é `execute:delegate` (novo scope)

---

_Gerado por Antigravity AI — Claude Opus 4.6_
