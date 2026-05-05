# OmniRoute — Project Summary

## 📁 Project Structure

```
OmniRoute/
├── src/                          # Main source code
│   ├── app/                     # Next.js App Router pages
│   │   ├── (dashboard)/dashboard/  # Dashboard pages
│   │   └── api/               # API routes
│   ├── lib/                  # Core libraries
│   │   ├── crypto.ts         # AES-256-GCM encryption (NEW)
│   │   ├── providerKeyStore.ts # Encrypted key storage (NEW)
│   │   └── db/              # SQLite database modules
│   ├── open-sse/             # SSE engine workspace
│   │   ├── handlers/        # Request handlers
│   │   ├── services/       # Business logic
│   │   ├── executors/       # Provider executors
│   │   └── mcp-server/     # MCP server (25 tools)
│   ├── middleware/         # Middleware
│   └── shared/             # Shared utilities
├── electron/                # Electron desktop app
├── scripts/                  # Scripts
│   ├── migrate-keys.ts     # Key migration (NEW)
│   └── generate-master-key.ts # Master key generator (NEW)
├── .planning/               # Planning documents
└── tests/                   # Test suites
```

## ✅ Milestones Complete

<<<<<<< Updated upstream
| Milestone | Status | Notes |
| ----------------------- | -------------- | -------------------------------- |
| 1. Protocol & Stability | ✅ Complete | Core gateway |
| 2. Ecosystem Expansion | ✅ Complete | MCP, Electron, Analytics |
| 3. Intelligence | ✅ Complete | Smart Routing, Fallback, Plugins |
| 4. Security | 🟡 In Progress | Phase A done |
=======
| Milestone | Status | Notes |
|-----------|--------|-------|
| 1. Protocol & Stability | ✅ Complete | Core gateway |
| 2. Ecosystem Expansion | ✅ Complete | MCP, Electron, Analytics |
| 3. Intelligence | ✅ Complete | Smart Routing, Fallback, Plugins |
| 4. Security | 🟡 In Progress | Phase A done |

> > > > > > > Stashed changes

## 🔐 Security — Phase A (Complete)

```bash
# Generate master key
npx ts-node scripts/generate-master-key.ts

# Migrate existing keys
npx ts-node scripts/migrate-keys.ts
```

Environment variables needed:

```
OMNI_MASTER_KEY=<64-char hex>  # From generate-master-key.ts
```

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Development
npm run dev

# Build
npm run build

# Electron (desktop app)
npm run electron:dev
npm run electron:build
```

## 📋 Key Commands

<<<<<<< Updated upstream
| Command | Description |
| ------------------------ | ---------------- |
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run electron:dev` | Run Electron app |
| `npm run test:unit` | Run unit tests |
| `npm run test:vitest` | Run vitest tests |
| `npm run lint` | ESLint |
=======
| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run electron:dev` | Run Electron app |
| `npm run test:unit` | Run unit tests |
| `npm run test:vitest` | Run vitest tests |
| `npm run lint` | ESLint |

> > > > > > > Stashed changes
> > > > > > > | `npm run typecheck:core` | TypeScript check |

## 🎯 Next Steps (From Phase 4)

1. **Phase B**: Integrate secrets manager (Doppler/AWS/Vault)
2. **Phase C**: Audit compliance (SOC2, GDPR)
3. Continue adding providers
4. Improve documentation

## 📊 Tech Stack

- **Runtime**: Next.js 16, Node.js 22
- **Database**: SQLite (better-sqlite3)
- **Streaming**: Custom SSE engine (open-sse)
- **Auth**: Password protection + OAuth (providers)
- **Encryption**: AES-256-GCM
- **Styling**: Tailwind CSS v4
- **Desktop**: Electron

## 🔗 Endpoints

- Gateway: `http://localhost:20128/v1/chat/completions`
- Dashboard: `http://localhost:20128/dashboard`
- MCP SSE: `http://localhost:20128/api/mcp/sse`
- MCP Stream: `http://localhost:20128/api/mcp/stream`

---

<<<<<<< Updated upstream
_Last updated: 2026-05-03_
_Status: Production Ready_
=======
_Last updated: 2026-05-03_
_Status: Production Ready_

> > > > > > > Stashed changes
