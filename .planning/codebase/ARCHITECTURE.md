# Architecture Overview

**Analysis Date:** 2026-04-30

## System Design

OmniRoute is designed as a high-performance AI orchestration gateway and management dashboard. It bridges multiple AI providers while providing a unified API (OpenAI-compatible) and a desktop-first management experience.

### Layered Architecture

1.  **Presentation Layer (Next.js + Electron):**
    *   Responsive dashboard built with React 19 and Next.js 16.
    *   Electron wrapper provides local system access and desktop integration.
    *   State management handled via client-side stores (Zustand/Redux).

2.  **API Gateway Layer (`open-sse`):**
    *   Acts as a sophisticated proxy between the client and upstream AI providers.
    *   **Translation Engine:** Dynamically converts request/response payloads (e.g., OpenAI format to Anthropic format).
    *   **Token Refresh Service:** Background service managing OAuth lifecycles and API credentials for providers like Claude, Google, and GitHub.
    *   **Streaming Orchestrator:** Manages SSE connections with advanced features like "think" tag extraction and disconnection handling.

3.  **Domain & Service Layer (`src/domain`):**
    *   Core business logic for route management, carrier selection, and project workflows.
    *   Standardized service abstractions for data manipulation.

4.  **Data Access Layer (`models`):**
    *   **SQLite (`better-sqlite3`):** Primary database for high-concurrency local data storage.
    *   **lowdb:** JSON-based storage for lightweight application configurations.

## Data Flow

1.  **Request Flow:** Client -> Next.js API Route -> `open-sse` Handler -> Translator -> Upstream AI Provider.
2.  **Response Flow:** Upstream Provider -> `open-sse` Translator -> SSE Transform Stream -> Client.
3.  **Real-time Updates:** System events -> SSE Service -> Client Dashboard.

## Key Architectural Decisions

- **OpenAI Compatibility:** The system exposes an OpenAI-compatible interface to allow seamless integration with existing tools and SDKs.
- **Provider Agnosticism:** Upstream providers are registered in registries (`audioRegistry`, `imageRegistry`, etc.), making it easy to add new services.
- **Local-First Persistence:** Data is stored locally in SQLite to ensure speed, privacy, and offline capability.
- **Process Decoupling:** Long-running tasks (like video or music generation) are handled by specialized executors to avoid blocking the main API thread.

---

*Architecture analysis: 2026-04-30*
*Update after major infrastructure changes*
