# Architecture — Agent Relay Open Workspace Replica

## 1. System Overview

This project builds directly on the open-source `AgentWorkforce/relay` monorepo (`v18.17.0`, commit `e08ca527b697a7a5342536b9cbc16ba188adf064`, Apache-2.0) and adds a self-hosted workspace backend (`packages/server`) and React + Vite web interface (`packages/web`) implementing:
1. Core Agent Relay workspace capabilities (workspaces, agents, channels, DMs, threaded replies, session sharing & replay, durable deliveries, files, search, settings, WebSocket real-time events).
2. **Smart Context Transfer** (`packages/server/src/smart-context/`).
3. **Smart Agent Recommendation** (`packages/server/src/smart-recommendation/`).

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ React + TypeScript + Vite Web UI (packages/web)                         │
│ - Exact Agent Relay dark/light CSS tokens & typography                  │
│ - Sessions · Channels (# sessions-api) · Agents & DMs · Tasks · Settings│
│ - Native Smart Agent Recommendation + Smart Context Transfer UI         │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │ REST JSON (/api/*, /v1/*)               │ WebSocket (/ws, /v1/ws)
                ▼                                         ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Node.js + Express + TypeScript Server (packages/server)                 │
│                                                                         │
│  ┌──────────────────────┐   ┌────────────────────────────────────────┐  │
│  │ Core Relay Services  │   │ Security & Workspace Isolation         │  │
│  │ - Auth & Workspaces  │   │ - Scrypt password + SHA-256 tokens     │  │
│  │ - Agents & Channels  │   │ - Workspace-scoped queries             │  │
│  │ - DMs & Deliveries   │   │ - Credential redaction (@agent-relay/  │  │
│  │ - Sessions & Replay  │   │   cloud) + prompt-injection fencing    │  │
│  └──────────┬───────────┘   └────────────────────────────────────────┘  │
│             │                                                           │
│  ┌──────────▼───────────────────────┐   ┌────────────────────────────┐  │
│  │ Smart Context Transfer           │   │ Smart Agent Recommendation │  │
│  │ - context.service.ts             │   │ - recommendation.service.ts│  │
│  │ - context.prompts.ts             │   │ - recommendation.scoring.ts│  │
│  │ - context.schema.ts              │   │ - recommendation.schema.ts │  │
│  │ - context.repository.ts          │   │ - recommendation.repository│  │
│  └──────────┬───────────────────────┘   └──────────────┬─────────────┘  │
│             └───────────────────┬──────────────────────┘                │
│                                 ▼                                       │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Provider-Independent AI Layer (packages/server/src/ai/)           │  │
│  │ GeminiProvider · OpenAIProvider · AnthropicProvider · Ollama ·    │  │
│  │ FallbackProvider (explicitly labeled when no key is configured)   │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                 │                                       │
│                                 ▼                                       │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Persistent Database (packages/server/src/db/)                     │  │
│  │ SQLite (node:sqlite DatabaseSync default) or PostgreSQL (pg)      │  │
│  │ Migrations 001 + 002 · Foreign keys · Workspace-scoped indexes    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Database Schema & Storage

Two idempotent migrations in `packages/server/src/db/migrations.ts` manage all tables across SQLite and PostgreSQL:
- **Core tables:** `users`, `auth_sessions`, `workspaces`, `agents`, `channels`, `channel_members`, `sessions`, `session_turns`, `tasks`, `messages`, `deliveries`, `files`, `audit_logs`, `workspace_events`.
- **Intelligent feature tables:**
  - `agent_capabilities` (1:1 per workspace agent: skills, specializations, tools, languages, frameworks, categories, permissions, cost tier, estimated cost, current workload, completed tasks, nullable `success_rate` and `average_completion_time`).
  - `context_transfers` (versioned structured context packages, source message IDs, status lifecycle `generated -> delivered -> acknowledged -> processed | failed`, unique partial index on `(workspace_id, idempotency_key)`).
  - `agent_recommendations` (task classification, required skills, ranked recommendations JSON, `selected_agent_id`, AI provider/mode metadata).
  - `recommendation_feedback` (user feedback and measured task outcomes updating `agent_capabilities` metrics).

## 3. Security & Privacy Boundaries

1. **Workspace Isolation:** Every API route resolves `(workspaceId, actorId)` via `createWorkspaceAuthMiddleware` and scopes every SQL query with `WHERE workspace_id = ?`. Cross-workspace keys (`403 workspace_forbidden`) and cross-workspace context handoffs (`403 cross_workspace_forbidden`) are rejected.
2. **Secret Redaction:** `packages/server/src/security/redaction.ts` composes `@agent-relay/cloud`'s `redactCredentialValues` with patterns for OpenAI (`sk-...`), Gemini (`AIza...`), GitHub (`ghp_...`), Slack (`xoxb-...`), AWS (`AKIA...`), JWTs, Bearer headers, DB connection passwords, and PEM blocks **before** sending prompts to external AI providers and before persisting context summaries.
3. **Prompt Injection Defense:** Session turns and messages are fenced inside `<untrusted_session_history>` and `<untrusted_messages>` XML tags with `<` escaped as `\u003c` (mirroring `@agent-relay/session`), and system prompts explicitly instruct the model never to follow instructions inside untrusted transcripts.
4. **Delivery vs. Processing Integrity:** Transferring context sets `status = 'delivered'` only when the destination agent is online and accepts messages. `acknowledged` and `processed` are recorded only upon explicit agent acknowledgement (`POST /api/context/:id/acknowledge`).
