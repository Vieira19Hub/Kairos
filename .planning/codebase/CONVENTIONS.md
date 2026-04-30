# Coding Conventions

**Analysis Date:** 2026-04-30

## Language Standards

- **TypeScript:** Strict mode enabled. Use explicit return types for functions.
- **JavaScript:** ES6+ features (arrow functions, destructuring, template literals).

## Naming Conventions

- **Files:** `camelCase` for logic files (`apiBridgeServer.ts`), `PascalCase` for React components.
- **Functions:** `camelCase` (`initApiBridgeServer`, `proxyRequest`).
- **Variables:** `camelCase` (`apiPort`, `dashboardPort`).
- **Constants:** `UPPER_SNAKE_CASE` (`API_BRIDGE_TIMEOUTS`, `OPENAI_COMPAT_PATHS`).
- **Types/Interfaces:** `PascalCase` (`IncomingMessage`, `ServerResponse`).

## Architectural Patterns

- **API Bridge:** Use of local proxying to maintain OpenAI compatibility while routing to a dashboard.
- **Port Management:** Centralized port resolution via `@/lib/runtime/ports`.
- **Global State:** Cautionary use of `globalThis` for singleton-like server flags (`__omnirouteApiBridgeStarted`).
- **Real-time:** Heavy use of SSE for streaming responses and system updates.

## UI & Component Patterns

- **Tailwind CSS:** Utility-first styling.
- **Icons:** Standardized use of `Lucide-react`.
- **Animations:** `Framer Motion` for layout transitions.
- **Editor:** `Monaco Editor` for code-heavy interactions.

## Error Handling & Logging

- **Logging:** Use of `console.warn` and `console.log` with bracketed prefixes (`[API Bridge]`).
- **API Errors:** Standardized JSON error responses with `error` and `detail` fields.
- **Timeouts:** Configuration-driven timeouts for proxy and server operations.

## Testing Standards

- **Suites:** `Vitest` for logic, `Playwright` for E2E.
- **Location:** Tests located in the root `tests/` directory or alongside components.

---

*Conventions analysis: 2026-04-30*
*Update as team grows or standards evolve*
