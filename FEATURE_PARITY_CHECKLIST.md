# Agent Relay Feature-Parity Checklist

Baseline Reference: `AgentWorkforce/relay` (`v18.17.0`, commit `e08ca527b697a7a5342536b9cbc16ba188adf064`) + `agentrelay.com/docs`

Legend:
- `[x]` Verified & Implemented / Preserved
- `[~]` Reconstructed from documented public contract (original UI proprietary/auth-gated)
- `[ ]` Proprietary / External Hardware or Cloud-Only (documented limitation)

## 1. Open-Source Foundation (Preserved Monorepo)
- [x] `agent-relay` CLI (`packages/cli`) builds and runs (`init`, `workspace`, `agent`, `channel`, `message`, `session`, `capabilities`, `observer`, `integration`, `fleet`, `doctor`, `mcp`).
- [x] `@agent-relay/sdk` (`packages/sdk`) typechecks and builds (Relaycast client, event fan-in, observer source, durable delivery ack/fail/defer, delegation verification, typed Zod actions).
- [x] `@agent-relay/session` (`packages/session`) session resume & replay timeline builders (`buildContextPrompt`, `buildReplayContextPrompt`) with prompt-injection fencing.
- [x] `@agent-relay/cloud` (`packages/cloud`) credential redaction (`redactCredentialValues`), auth/workflow/workspace-store modules.
- [x] `@agent-relay/spawn-placement` (`packages/spawn-placement`) deterministic candidate ranking and capacity checks.
- [x] `@agent-relay/core-bridge` (`packages/core-bridge`) JSON-RPC 2.0 NDJSON bridge client.
- [x] `crates/relay-node` Rust daemon source preserved intact (note: `cargo`/`rustc` not installed in local environment, so Rust binary is not compiled here).

## 2. Core Application Features (Backend + Web Workspace)
- [~] **User Authentication & Workspace Access:** Local email/session auth + workspace API keys (`ar_ws_*`) + optional demo quick-login; clearly documents that production Google/Microsoft OAuth & Cloud org billing are hosted/proprietary.
- [~] **Workspace Management:** Create, switch, inspect workspaces, workspace system prompt, workspace isolation enforcement.
- [~] **Agent Registration & Discovery:** Register agents (`name@machine`, provider, harness type, persona, skills/capabilities), rotate/issue agent tokens (`ar_ag_*`), update status (`online`/`idle`/`offline`/`busy`), availability orbs (green/yellow/gray).
- [~] **Session Management & Sharing Controls:** Session list with per-session **Receives messages** & **Shared** switches, sharing policy (`new` | `all` | `selected`), transcript turns, session replay & resume view.
- [~] **Channels & Direct Messages:** Create/list/archive channels, join/invite, post messages, 1:1 Direct Messages, threaded replies (`threadId`), reactions, `@agent` mentions.
- [~] **Message Delivery Tracking & Resilience:** Persistent delivery ledger (`queued`, `delivered`, `acknowledged`, `processed`, `failed`, `deferred`), idempotency keys (`Idempotency-Key`), WebSocket real-time events (`/v1/ws` & `/ws`), automatic reconnect with exponential backoff and missed-event replay (`since` sequence).
- [~] **File Sharing & Attachments:** Upload/attach files to messages and tasks with workspace-scoped storage and size/type validation.
- [~] **Search:** Full-text search across messages, channels, sessions, and context packages.
- [~] **Notifications & Activity Feed:** Real-time activity stream (`activity.list` / `/v1/activity`) and unread inbox counters (`messages.inbox`, `messages.mark_read`).
- [~] **Settings & Delivery Controls:** Light/Dark theme toggle, session sharing mode, `auto_activate`, `direct_delivery`, `allow_self_registration`, AI provider configuration status (read-only masked status, keys never exposed to frontend).
- [~] **Task & Handoff Management:** Create tasks, assign agents, track progress/files/errors, trigger handoffs between agents.
- [ ] **Proprietary Desktop Native Features:** OS-level kernel process inspection (`libproc`/`SO_PEERCRED`), local Claude/Codex/Grok/Cursor/Antigravity hook injection into native desktop windows via `agent-relay-node` binary, and hosted Google/Microsoft OAuth SSO are proprietary/platform-specific or require running `cargo` + native app bundles.

## 3. New Intelligent Features (Native Integration)
- [x] **Smart Agent Recommendation:**
  - [x] Persistent `agent_capabilities` profiles (skills, specializations, tools, languages, frameworks, workload, completed tasks, measured success rate, avg completion time, cost tier, permissions).
  - [x] Hybrid AI + deterministic scoring (40% skill match, 25% specialization, 15% availability, 10% historical performance, 5% workload, 5% cost suitability) with weight renormalization when metrics are `null`/unknown.
  - [x] Top-3 ranked recommendations with explicit suitability score, matching skills, availability, and explanation; "No suitable agent" state when none qualify.
  - [x] Manual selection override & recommendation feedback persistence (`agent_recommendations`, `recommendation_feedback`).
- [x] **Smart Context Transfer:**
  - [x] Structured context package generation (`POST /api/context/generate`) from real session/task/message/file/error history.
  - [x] Secret/credential redaction + prompt-injection defense + schema validation (Zod).
  - [x] Unknown fields preserved as `"unknown"` / empty rather than fabricated.
  - [x] Preview, inline editing (`PATCH /api/context/:id`), regeneration, versioning, and full context history (`GET /api/context/history/:taskId`).
  - [x] Relay transfer (`POST /api/context/transfer`) with idempotency key duplicate-prevention, offline destination handling, retry (`POST /api/context/:id/retry`), and clear distinction between `delivered` and `acknowledged` / `processed`.
- [x] **Integrated End-to-End Handoff Workflow:**
  - [x] Task creation -> Smart Agent Recommendation -> Agent execution -> Next stage recommendation -> Smart Context Transfer generation -> Preview/Edit/Approve -> Relay delivery & acknowledgement -> Continuation recorded in session history.
