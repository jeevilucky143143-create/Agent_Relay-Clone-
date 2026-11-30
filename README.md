# Agent Relay — Open Workspace Replica with Smart AI Features

An open-source, full-stack replica of **Agent Relay** built directly on [`AgentWorkforce/relay`](https://github.com/AgentWorkforce/relay) (`v18.17.0`, commit `e08ca527b697a7a5342536b9cbc16ba188adf064`, Apache-2.0), introducing two native intelligent features:

1. **Smart Context Transfer** — Automatically summarizes an agent's progress, decisions, files, errors, and next steps into a redacted, versioned structured handoff package and delivers it through the relay with explicit `delivered` vs `acknowledged` vs `processed` tracking.
2. **Smart Agent Recommendation** — Analyzes incoming tasks, matches required skills/tools/permissions against registered agent capability profiles using a hybrid weighted suitability scorer, and ranks up to 3 eligible agents with transparent explanations and manual override.

> **Attribution & Scope Notice:** Built on Apache-2.0 open-source `AgentWorkforce/relay` packages (`@agent-relay/sdk`, `@agent-relay/cloud`, `@agent-relay/session`, `agent-relay` CLI). Proprietary closed-source components (the native SwiftUI/GTK4 `relay-desktop` app and hosted OAuth `cloud/dashboard`) are documented in [`ORIGINAL_APP_ANALYSIS.md`](./ORIGINAL_APP_ANALYSIS.md) and [`FEATURE_PARITY_CHECKLIST.md`](./FEATURE_PARITY_CHECKLIST.md).

---

## Documentation Index

- [`ORIGINAL_APP_ANALYSIS.md`](./ORIGINAL_APP_ANALYSIS.md) — Baseline analysis, commit hash, open-source vs proprietary boundary, and extracted design tokens.
- [`FEATURE_PARITY_CHECKLIST.md`](./FEATURE_PARITY_CHECKLIST.md) — Original feature parity checklist.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — System architecture, database schema, and security boundaries.
- [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md) — REST & WebSocket API specification.
- [`TEST_REPORT.md`](./TEST_REPORT.md) — Verification results across unit, integration, regression, and Playwright E2E suites.

---

## Prerequisites

- **Node.js 22+** (verified on `v26.13.1`, using built-in `node:sqlite`)
- **npm 10+**
- Optional: PostgreSQL 16+ (only if configuring `DATABASE_URL=postgres://...` instead of default local SQLite)
- Optional: Google Gemini, OpenAI, Anthropic Claude API key, or local Ollama instance (for live LLM mode; works out of the box in explicitly labeled deterministic fallback + demo mode without external keys)

---

## Installation

```bash
npm ci
npm run build
npm --prefix packages/server run build
npm --prefix packages/web run build
```

---

## Configuration

Copy `.env.example` to `.env` at the repository root and set any credentials you want to enable:

```bash
cp .env.example .env
```

### Database Configuration
- **SQLite (default):** Leave `DATABASE_URL=` blank. Data persists to `SQLITE_PATH=./data/agent-relay.sqlite`.
- **PostgreSQL:** Set `DATABASE_URL=postgres://user:pass@localhost:5432/agent_relay`. Migrations (`001_core_agent_relay_schema`, `002_smart_context_and_recommendation_tables`) run automatically on startup.

### AI Provider Configuration
Set `AI_PROVIDER` to `gemini`, `openai`, `anthropic`, `ollama`, or `fallback`, and provide the matching key in `.env`:
- `GEMINI_API_KEY` / `GEMINI_MODEL` (default `gemini-2.5-flash`)
- `OPENAI_API_KEY` / `OPENAI_MODEL` (default `gpt-4o-mini`)
- `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` (default `claude-sonnet-4-20250514`)
- `OLLAMA_BASE_URL` / `OLLAMA_MODEL`

API keys are read strictly server-side and are **never** exposed to frontend JavaScript. When no key is configured, the server operates in an explicitly labeled `fallback` mode and never pretends deterministic outputs are live LLM responses.

---

## Running the Application

### Production / Full-Stack Single Server (Recommended)
Serves both the API/WebSocket backend and the built React frontend on `http://127.0.0.1:8787`:

```bash
npm --prefix packages/server run start
```

### Development Mode (Two Terminals)
- **Backend API & WebSocket (`:8787`):**
  ```bash
  npm --prefix packages/server run dev
  ```
- **Frontend Vite Dev Server (`:5173`, proxied to `:8787`):**
  ```bash
  npm --prefix packages/web run dev
  ```

---

## Connecting Real Agents

1. Use the existing `agent-relay` CLI or `@agent-relay/sdk` pointed at the local Relaycast-compatible `/v1` API:
   ```bash
   export RELAY_BASE_URL=http://127.0.0.1:8787
   export RELAY_WORKSPACE_KEY=ar_ws_demo_local_0001
   ```
2. Register an agent via UI (**Agents & DMs → Register Agent**) or API (`POST /api/agents` / `POST /v1/agents`) to receive an `ar_ag_*` token, then stream real-time events via `ws://127.0.0.1:8787/ws?workspaceId=ws_acme_demo` or `/v1/node/ws`.

---

## How Smart Context Transfer Works

1. From **Sessions** or **Tasks & Handoffs**, click **Smart Context Transfer**.
2. Select Source and Destination agents (or click **Recommend Next Agent**).
3. Click **Generate Context** (`POST /api/context/generate`): retrieves workspace-scoped task state, session turns, and messages; deduplicates; redacts credentials (`@agent-relay/cloud` + key/JWT patterns); fences untrusted history against prompt injection; summarizes (incrementally chunking long histories); validates with Zod; and saves version `v1` (`status: generated`).
4. Preview, optionally **Edit Context** (`PATCH /api/context/:id`), or **Regenerate** (`v2`).
5. Click **Transfer Context** (`POST /api/context/transfer`): delivers through the relay messaging + delivery ledger with `Idempotency-Key` deduplication. Offline or muted destinations fail cleanly and allow **Retry Transfer** (`POST /api/context/:id/retry`). Delivery marks `delivered` — never `processed` — until the destination agent acknowledges (`POST /api/context/:id/acknowledge`).

---

## How Smart Agent Recommendation Works

1. In **Tasks & Handoffs**, enter a task description and click **Recommend Agent** (`POST /api/agents/recommend`).
2. The service extracts the task category, required skills, and tools, then evaluates all eligible agents in the workspace using their real `agent_capabilities` profiles.
3. Offline agents, muted agents, and agents missing required permissions or capabilities are filtered out.
4. Remaining candidates are scored with configurable weights (`40%` skill match, `25%` specialization, `15%` availability, `10%` historical performance, `5%` workload, `5%` cost suitability) — automatically renormalizing weights when performance (`successRate === null`) or cost metrics are unknown.
5. Up to 3 ranked candidates are returned with suitability scores and explanations; the top match displays a `Recommended` indicator. Users can confirm **Select Agent** or choose any agent manually.

---

## Using Demo Mode

With `ENABLE_DEMO_MODE=true` (default), the workspace seeds **Acme Demo Workspace** (`ar_ws_demo_local_0001`), 7 demo agents (`Frontend Developer`, `Backend Developer`, `Database Agent`, `Testing Agent`, `Debugging Agent`, `Documentation Agent`, `Data Analysis Agent`), `# sessions-api`, `# general`, `# handoffs`, active sessions, and a starter e-commerce task. Simulated steps (**Simulate Agent Step**, **Simulate Agent Acknowledge/Processed**) are explicitly labeled as simulated demo execution.

---

## Running Tests

```bash
# 1. Build server & web
npm --prefix packages/server run build
npm --prefix packages/web run build

# 2. Run Smart Context Transfer, Smart Agent Recommendation, Integration & Regression suites
npx vitest run tests/context-transfer tests/agent-recommendation tests/integration tests/regression

# 3. Run Playwright Browser UI & Visual E2E suite (uses local Google Chrome)
node tests/e2e/ui.e2e.mjs

# 4. Run preserved original monorepo package tests
npx vitest run packages/sdk packages/session packages/spawn-placement packages/cloud packages/config packages/core-bridge
```

---

## Known Limitations

- **Proprietary Desktop App & Cloud Dashboard:** Native SwiftUI/GTK4 `relay-desktop` binaries and hosted `agentrelay.com/cloud/dashboard` (behind Google/Microsoft OAuth) are closed-source; the web UI reproduces documented surfaces and open-source workflows rather than decompiling proprietary UI code.
- **Rust `agent-relay-node` Daemon:** `crates/relay-node` source is preserved intact, but `cargo`/`rustc` is not installed in the current environment, so native OS-process hook injection is not compiled locally.
- **AI Keys:** No external LLM API keys are bundled; live Gemini/OpenAI/Anthropic/Ollama completions activate once configured in `.env`.
