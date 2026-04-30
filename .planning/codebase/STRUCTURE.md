# Codebase Structure

**Analysis Date:** 2026-04-30

## Overview

OmniRoute is structured as a modern Next.js 16 application with an Electron wrapper. It follows a modular architecture centered around `src/`, separating routing, domain logic, and shared resources.

## Key Directories

### Core Application (`src/`)

- `app/`: Next.js App Router directory. Contains pages, layouts, and API routes.
  - `(dashboard)/`: Grouped routes for the authenticated user dashboard.
  - `api/`: Backend API endpoints.
  - `login/`, `forgot-password/`: Authentication-related routes.
- `domain/`: Business logic and core services. This is where the primary "Route" and "Carrier" logic likely resides.
- `models/`: Data access layers and schemas (SQLite, lowdb).
- `lib/`: Standard utilities, third-party library wrappers (e.g., prisma, mcp-sdk).
- `shared/`: Reusable UI components and shared logic.
- `sse/`: Server-Sent Events implementation for real-time updates.
- `store/`: Client-side state management (Zustand or Redux).
- `types/`: Global TypeScript type definitions.

### Infrastructure & Tooling

- `bin/`: Executable binaries or CLI entry points.
- `electron/`: Main and preload scripts for the Electron desktop application.
- `open-sse/`: Specialized module for SSE communication, including an MCP server.
- `scripts/`: Build, deployment, and maintenance scripts.
- `tests/`: Test suites (unit, integration, e2e).
- `public/`: Static assets (images, fonts, robots.txt).

### Planning & Governance

- `.planning/`: GSD project tracking and codebase documentation (this directory).
- `.agents/`: AI-specific configurations and workflows.
- `.husky/`: Git hooks for linting and formatting.

## Core File Patterns

- `*.tsx`: React components with TypeScript.
- `*.ts`: TypeScript logic/services/types.
- `page.tsx`: Next.js route entry point.
- `layout.tsx`: Next.js shared layout.
- `route.ts`: Next.js API endpoint.
- `*.test.ts`: Unit tests.

## Dependency Management

- `package.json`: Main manifest for dependencies and scripts.
- `package-lock.json`: Locked dependency versions.

---

*Structure analysis: 2026-04-30*
*Update after major refactors*
