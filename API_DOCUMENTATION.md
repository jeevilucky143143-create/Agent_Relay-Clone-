# API Documentation — Agent Relay Workspace Server

Base URL (local development): `http://127.0.0.1:8787`

All JSON endpoints use the Relaycast response envelope:
- Success: `{ "ok": true, "data": ... }`
- Error: `{ "ok": false, "error": { "code": "...", "message": "..." } }`

Authentication headers (when `ENABLE_DEMO_MODE=false` or accessing a custom workspace):
- `Authorization: Bearer <workspace_key | session_token>`
- `X-Workspace-Id: <workspace_id>` (optional workspace selector; must match key scope)

---

## 1. Smart Context Transfer API

| Method & Path | Description | Request Body / Params |
| --- | --- | --- |
| `POST /api/context/generate` | Generate a versioned, secret-redacted structured context package from task, session turns, and relay messages. | `{ taskId, sessionId?, sourceAgentId, destinationAgentId, additionalNotes?, maxInputTokens? }` |
| `POST /api/context/transfer` | Deliver a generated context package through the relay messaging + delivery ledger. Supports `Idempotency-Key` header or body `idempotencyKey`. | `{ contextId, idempotencyKey? }` |
| `POST /api/context/:id/retry` | Retry a `failed` context transfer (e.g., after an offline destination agent reconnects). | `—` |
| `POST /api/context/:id/acknowledge` | Record destination agent receipt (`acknowledged`) or continuation start (`processed`). | `{ state: "acknowledged" \| "processed", agentId?, note? }` |
| `GET /api/context/:id` | Retrieve a single context package by ID. | `—` |
| `GET /api/context/history/:taskId` | List all context package versions for a task, newest first. | `—` |
| `PATCH /api/context/:id` | Edit `summary`, `completedWork`, `pendingWork`, `decisions`, `constraints`, or `nextSteps` prior to transfer. | Partial fields |
| `GET /api/context` | List recent context transfers in the authorized workspace. | `—` |

---

## 2. Smart Agent Recommendation API

| Method & Path | Description | Request Body / Params |
| --- | --- | --- |
| `POST /api/agents/recommend` | Analyze a task description, filter eligible workspace agents by permissions/availability/capabilities, score with hybrid weights, and return up to 3 ranked recommendations. | `{ taskId?, taskDescription, requiredPermissions?, preferredCostTier? }` |
| `GET /api/agents/:id/capabilities` | Fetch a registered agent's capability profile and measured performance metrics. | `—` |
| `PUT /api/agents/:id/capabilities` | Update an agent's skills, specializations, tools, languages, frameworks, categories, permissions, cost tier, or workload. | Partial capability profile |
| `GET /api/recommendations/:taskId` | List historical recommendations generated for a task. | `—` |
| `POST /api/recommendations/:id/select` | Record explicit user confirmation of an agent selection (recommended or manual override) and optionally assign the task. | `{ agentId, assignTask?: boolean }` |
| `POST /api/recommendations/:id/feedback` | Submit feedback (`helpful` \| `not_helpful` \| `partial`) and optional `taskOutcome` (`success` \| `failure` \| `cancelled`) to update measured agent stats. | `{ selectedAgentId, feedback, taskOutcome?, completionTimeSeconds? }` |

---

## 3. Core Relay, Sessions, Tasks & Auth API

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`
- **Workspaces:** `GET /api/workspaces`, `POST /api/workspaces`
- **Agents:** `GET /api/agents`, `POST /api/agents`, `PATCH /api/agents/:id`, `DELETE /api/agents/:id`
- **Channels & Messages:** `GET /api/channels`, `POST /api/channels`, `GET /api/channels/:id/messages`, `POST /api/channels/:id/messages`, `GET /api/messages/dm`, `POST /api/messages/dm`, `POST /api/messages/:id/react`
- **Deliveries:** `GET /api/deliveries`, `POST /api/deliveries/:id/ack`
- **Sessions & Replay:** `GET /api/sessions`, `POST /api/sessions`, `PATCH /api/sessions/:id`, `GET /api/sessions/:id/turns`, `POST /api/sessions/:id/turns`, `GET /api/sessions/:id/replay`
- **Tasks & Demo Execution:** `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `POST /api/tasks/:id/simulate-step`
- **Files, Search, Activity & Settings:** `POST /api/files`, `GET /api/files/:id`, `GET /api/search?q=...`, `GET /api/activity`, `GET /api/settings`, `PATCH /api/settings`
- **Relaycast v1 Aliases:** `/v1/health`, `/v1/workspaces`, `/v1/agents`, `/v1/channels`, `/v1/messages/dm`, `/v1/deliveries`
- **Real-time WebSocket:** `ws://127.0.0.1:8787/ws?workspaceId=<id>&since=<seq>` (also `/v1/ws` and `/v1/node/ws`)
