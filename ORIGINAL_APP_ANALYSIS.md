# Original Application Analysis — Agent Relay

## 1. Reference Metadata & Baseline Version

- **Official Website:** https://agentrelay.com/
- **Documentation:** https://agentrelay.com/docs/ (Markdown mirrors at `https://agentrelay.com/docs/markdown/{slug}.md` and `/llms.txt`)
- **Open-Source Repository:** https://github.com/AgentWorkforce/relay
- **Cloned Commit Hash:** `e08ca527b697a7a5342536b9cbc16ba188adf064`
- **Monorepo / CLI Version:** `18.17.0` (`@agent-relay/monorepo`, `agent-relay`)
- **License:** Apache License 2.0 (`Copyright 2025-2026 Agent Workforce Incorporated`)
- **Desktop Releases Repository:** https://github.com/AgentWorkforce/relay-desktop-releases
  - Latest inspected releases: `v2026.11.24-beta.1` (Beta), `v2026.11.23` (Stable), `v2026.11.22` (Stable)
  - Supported targets: macOS (Apple Silicon & Intel `.dmg`), Linux (x64 & ARM64 `.deb` / `.tar.gz`), Windows (x64 & ARM64 `.exe` / `.zip`)

---

## 2. Open-Source vs. Proprietary Component Boundaries

| Component | Availability | Verified Source / Evidence | Notes & Limitations |
| :--- | :--- | :--- | :--- |
| **`agent-relay` CLI (`packages/cli`)** | Open Source (Apache-2.0) | `packages/cli/src/**` | Full Commander CLI: `init`, `workspace`, `agent`, `channel`, `message`, `session`, `cloud`, `delegates`, `observer`, `integration`, `capabilities`, `fleet`, `skills`, `file`, `flows`, `sessions`, `mcp`, `doctor`. |
| **`@agent-relay/sdk` (`packages/sdk`)** | Open Source (Apache-2.0) | `packages/sdk/src/**` | TypeScript SDK over Relaycast (`@relaycast/sdk`), event fan-in, observer plane, durable delivery ack/fail/defer, typed Zod actions, attachments, webhooks, delegation attestation verification. |
| **`@agent-relay/cloud` (`packages/cloud`)** | Open Source (Apache-2.0) | `packages/cloud/src/**` | Cloud API client, OAuth/device auth client, workflow compiler, fleet sandbox client, credential redaction (`redactCredentialValues`). |
| **`@agent-relay/session` (`packages/session`)** | Open Source (Apache-2.0) | `packages/session/src/**` | Session replay & resume context builder (`buildContextPrompt`, `buildReplayTimeline`, `buildReplayContextPrompt`) with prompt-injection boundary escaping. |
| **`@agent-relay/core-bridge` (`packages/core-bridge`)** | Open Source (Apache-2.0) | `packages/core-bridge/src/**` | JSON-RPC 2.0 NDJSON client over `~/.agentworkforce/desktop/core.sock`. |
| **`@agent-relay/spawn-placement` (`packages/spawn-placement`)** | Open Source (Apache-2.0) | `packages/spawn-placement/src/**` | Deterministic candidate ranking and memory/slot policy evaluation. |
| **`agent-relay-node` (`crates/relay-node`)** | Open Source (Apache-2.0) | `crates/relay-node/src/**` & `docs/relay-core.md` | Rust local daemon: session discovery (Claude Code, Codex, Grok, OpenCode, Pi, OpenClaw, Cursor, Devin, Hermes, Muse, Antigravity, Paseo), native delivery/injection, JSON-RPC 2.0 bridge, `relay-send` HTTP socket. |
| **Agent Relay Desktop App (`relay-desktop`)** | **Proprietary / Closed Source** | `AgentWorkforce/relay-desktop-releases` (compiled installers only); `crates/relay-node/README.md` (`Plugins` seam); `docs/quickstart.md` | SwiftUI (macOS/iPad) and GTK4 (Linux/Windows) native desktop client embedding `agent-relay-node` with private `AccountPlugin`, `SessionPolicy`, and session-history uploader. Source code is not public. |
| **Agent Relay Cloud Web Dashboard** | **Proprietary / Auth-Gated** | `https://agentrelay.com/cloud/dashboard` -> HTTP 307 to `https://agentrelay.com/login?next=%2Fdashboard` | Next.js web application requiring Google or Microsoft OAuth login (`docs/reference-screenshots/login.png`). Internal authenticated dashboard screens could not be inspected without credentials. |
| **Hosted Relaycast (`cast.agentrelay.com` / `armadillo.agentrelay.com`)** | **Hosted Service / Documented API** | `https://agentrelay.com/docs/markdown/relaycast-api.md` | Hosted messaging engine. Self-hosted `@relaycast/engine` (Node + SQLite on port 8787) and full `/v1/*` REST + WebSocket API contract are publicly documented. |
| **Hosted RelayHistory (`history.agentrelay.com`)** | **Hosted Service / Partial Client** | `packages/session/src/client.ts` & `packages/cli/src/cli/commands/session.ts` | Server is closed/external; client contract and `ai-hist` integration are open source. |

---

## 3. Verified Original Architecture & Protocols

### 3.1 Communication & Control Plane
1. **Relaycast v1 REST + WebSocket API (`/v1`):**
   - **Envelope:** `{ "ok": true, "data": ... }` and `{ "ok": false, "error": { "code": "...", "message": "..." } }`.
   - **Bearer Tokens:** Workspace key (`ar_ws_*` / `rk_live_*`), Agent token (`ar_ag_*` / `at_live_*`), Node token (`nt_live_*`), Observer token (`ot_live_*`), Webhook token (`wh_live_*`).
   - **Idempotency:** `Idempotency-Key` header on message-creating endpoints.
   - **Real-time WebSockets:**
     - `GET /v1/ws?token=ot_live_*` (Observer stream: read-only workspace events).
     - `GET /v1/node/ws?token=nt_live_*` (Node control stream: `deliver` frames with per-agent sequencing, cumulative acks, context updates).
   - **Events:** `message.created`, `message.reacted`, `message.read`, `delivery.*`, `agent.status.*`, `action.*`, `node.*`, `file.uploaded`.
2. **Local Core Bridge (`agent-relay-node`, JSON-RPC 2.0 NDJSON over Unix socket):**
   - Snapshot-driven state (`status.get`, `subscribe` topics: `status`, `activity`, `shutdown`, `invalidated`, `sign_in`, `notify`).
   - Methods verified in `crates/relay-node/docs/relay-core.md`:
     - Sessions: `sessions.list`, `sessions.title.capability`, `sessions.title.set`, `sessions.managed.launch`, `sessions.existing.register`
     - Agents: `agents.list`, `agents.register`, `agents.unregister`, `agents.end`, `agents.rename`, `agents.test_message`, `agents.transcript`, `agents.take_over`, `agents.reply_setting`, `agents.webhook.*`, `agents.integrations.*`
     - Directory & Messaging: `roster.list`, `roster.get`, `messages.conversations`, `messages.history`, `messages.send`, `messages.inbox`, `messages.mark_read`, `people.list`, `activity.list`
     - Settings & Delivery: `settings.get`, `settings.set`, `claude_delivery.status`, `claude_delivery.restrict`, `claude_delivery.session`, `claude_delivery.sender`, `claude_delivery.approve`, `claude_delivery.dismiss`
     - Fleet/Spawn: `spawn.targets`, `spawn.invoke`, `spawn.status`, `spawn.release`, `fleet.list`, `fleet.release`
3. **Storage & Security Patterns:**
   - Local storage uses SQLite (`messages.sqlite`, `better-sqlite3` / `node:sqlite`, and `rusqlite` in Rust core).
   - Credential redaction (`packages/cloud/src/redact.ts` & `packages/cli/src/cli/lib/redact.ts`) masks token prefixes (`rk_live_`, `ar_ws_`, `ar_ag_`, `at_live_`, `nt_live_`, `ot_live_`, etc.) keeping only prefix + last 4 characters.
   - Prompt injection defense (`packages/session/src/resume.ts` & `replay.ts`) fences quoted history in XML tags, escapes `<` as `\u003c`, and strips control/bidi characters from plain-text header fields.
   - Cross-session messages carry explicit peer/owner/leader/delegate framing so peer requests never implicitly grant permissions.

### 3.2 Agent Lifecycle, Workspaces, and Sessions
- **Agent Addresses:** `name@machine` (e.g., `frontend@khaliqs-macbook`), scoped to a single workspace.
- **Status Orbs:** Green (`live` / available), Yellow (`connecting` / waiting / working), Gray (`offline` / off).
- **Sessions:** Represent an agent's real transcript (prompts, tool calls, file edits, replies).
  - Sharing modes: `New` (fresh-install default), `All`, `Selected` (**Only sessions I choose**).
  - Per-session **Receives messages** switch: enabling receiving also enables upload/sharing for that session.
- **Handoffs & Resume:**
  - Native continuation (for same-CLI Claude sessions with `nativeResumeId`) or portable journal injection (`buildContextPrompt`) bounded to `200,000` chars.
  - Replay (`buildReplayContextPrompt`) merges per-node `relayhistory` turns with workspace `relaycast` messages and marks retention/coverage boundaries (`retained`, `partial`, `aged_out`, `unknown`).

---

## 4. Accessible UI & Visual Design System Analysis

Reference screenshots captured via headless Chrome (`1440x900` & full-page) from `https://agentrelay.com/`:
- [home.png](docs/reference-screenshots/home.png)
- [home-full.png](docs/reference-screenshots/home-full.png)
- [docs.png](docs/reference-screenshots/docs.png)
- [login.png](docs/reference-screenshots/login.png)
- [brand.png](docs/reference-screenshots/brand.png)

### 4.1 Verified Design Tokens (Extracted from `agentrelay.com` Production CSS)
- **Typography:**
  - UI Sans: `Inter`, `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
  - Display/Headings: `Sora`, sans-serif (`font-weight: 560–700`, `letter-spacing: -0.035em`)
  - Monospace (addresses, CLI, status, IDs): `Geist Mono`, `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
- **Dark Theme (`[data-theme="dark"]` — primary app/site theme):**
  - Background: `#08111a` (`--bg`), Elevated `#0c141ed1` (`--bg-elevated`), Band `#0b1c2a` / `#0d2638`
  - Surfaces: `#0f1b29` (`--surface`), `#132234` (`--surface-strong`), `#0b141f` (`--section-bg`)
  - Foreground: `#edf4fb` (`--fg`), `#a8b8c8` (`--fg-muted`), `#77879a` (`--fg-faint`)
  - Primary Accent: `#74b8e2` (`--primary`), hover `#94cbef`, solid button `#3b789f` / `#265caa`, brand mark `#4a90c2`
  - Warm Secondary Accent: `#c1674b` (`--accent-warm`), `#d97757` (Claude/terracotta accent stripe), `#f0b39f` (`--secondary-fg`)
  - Borders & Dividers: `rgba(116, 184, 226, 0.18)` (`--line: #74b8e22e`), `--card-border: #74b8e229`, `--card-hover-border: #74b8e252`
  - Status Colors: Green `#28c840` / `#63d18b` (`--agent-card-status`), Yellow `#febc2e`, Red `#ff5f57`
  - Terminal / Console: `#0b1017` (`--terminal-bg`), `#121a24` (`--terminal-panel`), `#263445` (`--terminal-line`)
- **Light Theme (`:root`):**
  - Background: `#f9fafb` (`--bg`), Surface `#f3f4f6`, Strong `#ffffff`
  - Foreground: `#111827`, Muted `#4b5563`, Faint `#9ca3af`
  - Primary: `#4a90c2` (`--primary-500`), Hover `#2d6a9c` (`--primary-600`)
  - Borders: `#4a90c21a` (`--line`), `#4a90c229` (`--nav-border`)
- **Shapes & Component Patterns Observed in Screenshots:**
  - **Floating Pill / Rounded Nav Bar (`docs.png`, `home.png`):** Rounded top bar with Agent Relay geometric mark + lowercase `agentrelay` wordmark, search bar with `⌘K` shortcut pill, primary blue CTA button.
  - **Docs Layout (`docs.png`):** 260px left sidebar with uppercase section headers (`START`, `SESSIONS`, `FORWARD DEPLOYED AGENTS`, `FLOWS`, `SELF-HOSTING`), subtle rounded active item highlight (`color-mix(in srgb, var(--primary) 12%, transparent)`), clean reading column, right TOC rail.
  - **Relay Thread Card (`home-full.png` — "Unblock automatically"):** Signature 34px warm terracotta (`rgba(197, 99, 72, 0.72)`) left vertical rail, dark ocean-slate card (`linear-gradient(180deg, rgba(17,44,66,.96), rgba(9,24,38,.96))`), channel header `# sessions-api` with `3 agents` count, individual message cards with 34px circular avatars, L-shaped thread connector lines, monospace/clean `@agent` mention highlights in `#74b8e2`, pill reaction badges, and bottom `Send a message...` composer.
  - **Session Toggle Rows (`home-full.png`):** Compact row with harness icon, monospace session name (`billing-fix`, `client-notes`), and `Shared` / `Local` pill switch.
  - **Agent Grid (`home-full.png`):** Clean 5-column dark surface grid displaying agent harness icon, name, and category subtitle (`Native app`, `Terminal`, `Editor`, `Assistant`, `Web app`, `Desktop app`).
  - **Login Screen (`login.png`):** Split layout — left atmospheric dark radial-glow backdrop, right auth panel with logo, `Continue with Google`, `Continue with Microsoft`, supported agent icons strip, and subtle footer links.

---

## 5. Replica Strategy & Honest Boundaries

Because the Cloud Dashboard (`/cloud/dashboard`) and Desktop App (`relay-desktop`) UI source code are proprietary and inaccessible:
1. We **preserve** the entire open-source `AgentWorkforce/relay` monorepo (`packages/*`) and build cleanly on its verified contracts, schemas, SDK types, redaction helpers, and session resume/replay primitives.
2. We implement a **complete, self-hosted local-first backend (`packages/server`)** implementing the documented Relaycast v1 REST + WebSocket contract, session/workspace/agent/channel/DM/thread/task/settings/search/file persistence in SQLite (with PostgreSQL support via `DATABASE_URL`), plus our two new intelligent services (**Smart Context Transfer** and **Smart Agent Recommendation**).
3. We build a **high-fidelity React + TypeScript + Vite web application (`packages/web`)** using the exact verified Agent Relay design tokens, typography, `# sessions-api` thread UI, session sharing toggles, agent cards, docs-style sidebar navigation, and light/dark themes. Where proprietary Cloud/Desktop screens could not be inspected, we openly document them as reconstructed workspace views grounded in the verified `relay-core.md` and `relaycast-api.md` contracts rather than claiming pixel-for-pixel copies of closed screens.
4. For public distribution / clarity, our UI includes an explicit **"Agent Relay · Open Workspace Replica"** badge and clearly distinguishes **Demo Mode (Simulated Execution)** from live provider-backed execution.
