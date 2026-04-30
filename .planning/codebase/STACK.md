# Technology Stack

**Analysis Date:** 2026-04-30

## Languages

**Primary:**
- TypeScript 5.7 - Core application logic, UI components, and API routes.
- JavaScript - Build scripts and configuration files.

## Runtime

**Environment:**
- Node.js 22.x (indicated by package.json engines or modern toolset)
- Browser runtime (React 19, Next.js 16)
- Electron (desktop wrapper)

**Package Manager:**
- npm 11.x
- Lockfile: `package-lock.json` present

## Frameworks

**Core:**
- Next.js 16.x - Full-stack web framework (App Router)
- React 19.x - UI library
- Electron - For desktop application delivery

**Testing:**
- Vitest - Unit and integration testing
- Playwright - End-to-end testing

**Build/Dev:**
- TypeScript - Type checking
- Tailwind CSS 4.x - Styling
- Monaco Editor - Code editor component integration

## Key Dependencies

**Critical:**
- `better-sqlite3` - High-performance SQLite driver for local persistence
- `lowdb` - JSON-based database for lightweight configurations
- `@modelcontextprotocol/sdk` - For building and interacting with MCP servers
- `lucide-react` - Icon set for the UI
- `framer-motion` - Animation library for smooth transitions

**Infrastructure:**
- `next-auth` - Authentication provider
- `axios` - HTTP client for external API communication

## Configuration

**Environment:**
- `.env` files for environment variables
- `next.config.js` - Next.js configuration

**Build:**
- `tsconfig.json` - TypeScript compiler options
- `tailwind.config.ts` - Tailwind CSS configuration
- `electron-builder.yml` - Electron build configuration

## Platform Requirements

**Development:**
- Windows (Current dev environment)
- macOS/Linux (supported by Node/Electron)

**Production:**
- Desktop Application (Electron)
- Web Application (Vercel/Self-hosted)

---

*Stack analysis: 2026-04-30*
*Update after major dependency changes*
