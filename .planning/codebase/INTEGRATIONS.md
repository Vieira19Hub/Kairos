# External Integrations

**Analysis Date:** 2026-04-30

## AI Providers

OmniRoute integrates with a wide array of AI model providers through its `open-sse` gateway.

### Core Providers (OAuth & API Key)

- **Anthropic (Claude):** Supports models from Claude 3 to the experimental 4.6 series. Uses advanced features like interleaved thinking and tool streaming.
- **Google (Gemini):** Deep integration with Gemini 2.5 and 3.x models, including custom tool support and high-context windows (1M+ tokens).
- **OpenAI (GPT):** Full support for GPT-4 and GPT-5 (Codex/Standard) via standard and specialized backends (Codex/Responses).
- **GitHub (Copilot):** Leverages Copilot integration IDs to provide access to GPT and Claude models within the GitHub ecosystem.

### Specialized & Third-Party Providers

- **OpenRouter:** Gateway for accessing a vast collection of models through a single API.
- **Regional Providers:** Kimi (Moonshot), Qwen (Alibaba), GLM (Zhipu), Big Pickle, and more.
- **Code-Focused:** Integration with Cursor, Cline, and Kiro for development-centric workflows.

## System Integrations

### Model Context Protocol (MCP)

- **MCP SDK:** Used to build and expose tool-calling capabilities to connected models.
- **Local Tools:** Integration with local file systems, web search, and image generation tools via MCP servers.

### Real-time Communication (SSE)

- **SSE Gateway:** Provides real-time event streaming to the dashboard.
- **Streaming Handlers:** Disconnection-aware controllers for reliable long-running model outputs.

## Authentication & Security

- **OAuth 2.0:** Centralized handling for major providers (Google, Anthropic, GitHub, OpenAI).
- **Credential Management:** Automated token refreshing using `tokenRefresh.ts`.
- **Environment Driven:** Configuration via `.env` variables for sensitive keys and client IDs.

## Data Persistence

- **SQLite:** Integrated via `better-sqlite3` for high-performance local storage.
- **lowdb:** For persistent application and session settings.

---

*Integrations analysis: 2026-04-30*
*Update when adding new providers or protocols*
