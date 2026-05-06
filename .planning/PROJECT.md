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
│   ├── generate-master-key.ts # Master key generator (NEW)
│   ├── setup-oauth-env.ts  # OAuth setup script (NEW)
│   ├── verify-oauth-env.ts  # OAuth verification (NEW)
│   └── test-oauth-endpoints.ts # OAuth test (NEW)
├── .planning/               # Planning documents
└── tests/                   # Test suites
```

## ✅ Milestones Complete

| Milestone               | Status         | Notes                             |
| ----------------------- | -------------- | --------------------------------- |
| 1. Protocol & Stability | ✅ Complete    | Core gateway                      |
| 2. Ecosystem Expansion  | ✅ Complete    | MCP, Electron, Analytics          |
| 3. Intelligence         | ✅ Complete    | Smart Routing, Fallback, Plugins  |
| 4. Security             | 🟡 In Progress | Phase A & B done, Phase C pending |

## 🔐 Security — Phase A (Complete)

```bash
# Generate master key
npx ts-node scripts/generate-master-key.ts

# Migrate existing keys
npx ts-node scripts/migrate-keys.ts

# Verify OAuth environment
npx tsx scripts/verify-oauth-env.ts
```

Environment variables needed:

```
OMNI_MASTER_KEY=<64-char hex>  # From generate-master-key.ts
GOOGLE_CLIENT_ID=<OAuth ID>
GOOGLE_CLIENT_SECRET=<OAuth Secret>
GITHUB_CLIENT_ID=<OAuth ID>
GITHUB_CLIENT_SECRET=<OAuth Secret>
```

## 📋 Key Commands

| Command                  | Description      |
| ------------------------ | ---------------- |
| `npm run dev`            | Start dev server |
| `npm run build`          | Production build |
| `npm run electron:dev`   | Run Electron app |
| `npm run test:unit`      | Run unit tests   |
| `npm run test:vitest`    | Run vitest tests |
| `npm run lint`           | ESLint           |
| `npm run typecheck:core` | TypeScript check |

## 🎯 Next Steps

1. **Phase C**: Audit compliance (SOC2, GDPR)
2. Configure OAuth credentials in .env.local
3. Complete user management UI in dashboard

## 📊 Tech Stack

- **Runtime**: Next.js 16, Node.js 22
- **Database**: SQLite (better-sqlite3)
- **Streaming**: Custom SSE engine (open-sse)
- **Auth**: Password protection + OAuth (Google/GitHub)
- **Encryption**: AES-256-GCM (envelope)
- **Styling**: Tailwind CSS v4
- **Desktop**: Electron

## 🔗 Endpoints

- Gateway: `http://localhost:20128/v1/chat/completions`
- Dashboard: `http://localhost:20128/dashboard`
- MCP SSE: `http://localhost:20128/api/mcp/sse`
- MCP Stream: `http://localhost:20128/api/mcp/stream`

---

_Last updated: 2026-05-06_
_Status: Production Ready (Phase A & B Security Complete)_
