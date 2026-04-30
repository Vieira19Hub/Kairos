# Testing Strategy

**Analysis Date:** 2026-04-30

## Test Frameworks

- **E2E Testing:** Playwright for browser-based automation and system-level smoke tests.
- **Unit & Integration:** Vitest for high-speed logic and service validation.

## Test Structure

Tests are organized by their scope in the root `tests/` directory.

- `tests/unit/`: Testing individual functions, utilities, and small components in isolation.
- `tests/integration/`: Validating the interaction between different services (e.g., SSE gateway and data stores).
- `tests/e2e/`:
  - `smoke.spec.ts`: Rapid verification of core application health.
  - `api.spec.ts`: Validation of the OpenAI-compatible gateway endpoints.
  - `providers-*.spec.ts`: Provider-specific integration tests (e.g., Bailian, Claude).
  - `navigation.spec.ts`, `settings-toggles.spec.ts`: UI flow validation.
- `tests/translator/`: Exhaustive tests for the translation engine to ensure payload integrity across providers.
- `tests/security/`: Dedicated tests for API key exposure, MITM resilience, and authentication bypass.
- `tests/load/`: Benchmarking and stress testing for the SSE gateway under high concurrency.

## Coverage Focus

1.  **Protocol Fidelity:** Ensuring the API remains 100% compatible with the OpenAI spec.
2.  **Stream Reliability:** Verifying that SSE connections handle chunking, think tags, and disconnections gracefully.
3.  **Token Refresh Logic:** Ensuring OAuth and API tokens are refreshed before expiry without interrupting active sessions.
4.  **UI Resilience:** Checking accessibility (a11y) and responsive design across different viewports.

## Execution

- **Local:** `npm run test` (Vitest) and `npx playwright test` (E2E).
- **CI:** Automated runs on every PR via GitHub Actions (indicated by `.github/workflows`).

---

*Testing analysis: 2026-04-30*
*Update as new modules or providers require specialized testing*
