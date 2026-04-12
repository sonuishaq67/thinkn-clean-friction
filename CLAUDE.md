# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Friction** — "The AI that debates your idea, then builds the plan that survives the debate." A judgment-first system: the user describes an idea, an LLM-driven deliberation engine (6 phases, LangGraph) pushes back on it, then generates a dependency-ordered DAG of implementation tickets that agents execute via an MCP server.

## Commands

### Run the full stack (production-like)
```bash
python start.py
```
Builds `frontend/` into `frontend/dist/`, then starts FastAPI on port `3000` (env `PORT` overrides; auto-increments if busy). The dashboard and API are served from the same port. `start.py` will auto-create `backend/.env` from `backend/.env.template` on first run — you must fill in `GEMINI_API_KEY` (and optionally `TAVILY_API_KEY`) before the server will work.

### Backend dev server (hot reload, port 8080)
```bash
python -m backend.run
```
Uses `uvicorn --reload`. Pair with the frontend dev server when iterating on backend.

### Frontend dev server (hot reload, port 5173)
```bash
cd frontend && npm install && npm run dev
```
Vite proxies `/api` and `/ws` to `localhost:8080`, so run the backend dev server in parallel. `npm run build` compiles TypeScript (`tsc -b`) and emits `dist/`.

### End-to-end test
```bash
python test_e2e.py
```
Drives the FastAPI app in-process via `httpx.ASGITransport` — creates a session, sends messages, completes deliberation, generates tickets, claims one, marks it done. No pytest; this is a single runnable script. It requires `GEMINI_API_KEY` to be set (loaded from `backend/.env`).

### MCP server (stdio, separate process)
```bash
python -m backend.mcp_server
```
Standalone process that talks to the running Friction HTTP API via `FRICTION_API_BASE` (default `http://localhost:3001` — note this does NOT match the server's default port 3000/8080, so set it explicitly when wiring up an agent client). Not started automatically by `start.py`.

## Architecture

### Two processes, one database
1. **FastAPI server** (`backend/main.py`) — HTTP + WebSocket + static frontend. Initializes shared singletons in `lifespan()` and attaches them to `app.state` (`engine`, `generator`, `manager`, `llm`, `ws_manager`, `importer`, `analyzer`, `issues_fetcher`, `issue_ticket_generator`). Routers pull these off `request.app.state` — do NOT instantiate them per-request.
2. **MCP stdio server** (`backend/mcp_server/server.py`) — separate process, no shared memory with FastAPI. It calls the HTTP API via `aiohttp`. The `_active_session_id` module global is how it routes tool calls when the user hasn't passed an explicit `session_id`.

Both processes share the **SQLite database** at `db/friction.db` (aiosqlite, WAL mode). Schema is created idempotently in `init_db()` via `CREATE TABLE IF NOT EXISTS` plus defensive `ALTER TABLE … ADD COLUMN` wrapped in try/except for backwards compat with older DBs — when adding a new column, follow this same pattern instead of writing migrations.

### Deliberation engine (LangGraph)
`backend/deliberation/` is a turn-based state graph with 6 phases: `probing → requirements → cognitive_forcing → challenge → premortem → summary`. Each phase is one node in `graph.py` that generates one LLM response, then edges to `END`. The engine (`engine.py`) re-invokes the compiled graph on every new user message — LangGraph is not running a long-lived coroutine between turns.

**State is cached in-memory** (`DeliberationEngine._states: dict[session_id, DeliberationState]`) and can be reconstructed from the DB on server restart via `_restore_state()`. The DB is the source of truth for messages; the in-memory state only holds transient graph fields (turn counts, confidence scores, web_searched flag).

Phase routing is done by `route_deliberation` in `nodes.py` — phase transitions depend on `phase_turn_count` which the engine resets when the phase changes. Each phase has strict word limits enforced in the prompts (100-150 words) to keep deliberation moving.

**Tavily web search** is triggered conditionally inside probe/requirements/challenge nodes based on keyword heuristics. Results are injected into the LLM prompt as grounding context and `web_searched=true` is propagated to the frontend as a "searched the web" badge.

### Tickets + dependency DAG
`backend/tickets/`:
- `generator.py` — `TicketGenerator` uses Gemini to produce layered, dependency-ordered tickets from a completed deliberation session.
- `manager.py` — `TicketManager` is the ticket lifecycle orchestrator: `create_tickets` → `claim_next_ticket` (atomic via `asyncio.Lock`) → `mark_completed` → auto-unlock downstream tickets whose deps are now satisfied. Contains **bug-aware patching**: if a completed ticket's `output_summary` matches `_BUG_KEYWORDS`, dependent ticket descriptions are augmented with warnings.
- `dependency_graph.py` — topological sort + ReactFlow-compatible layout (layer on Y axis, spread on X axis). Converts tickets to the `WorkflowGraph` model the frontend consumes.

Tickets have `status` (blocked/ready/in_progress/completed/failed), `layer` (0-4), `domain` (16 values in `TicketDomain` enum — not just tech: also marketing, design, legal, etc.), `depends_on`, and `source_issue_id` (when generated from a GitHub issue). `active=False` tickets (via deactivated issue groups) are hidden from the agent claim queue.

### Codebase import flow
`backend/codebase/`:
- `importer.py` clones a GitHub URL via GitPython.
- `indexer.py` produces a **pure filesystem text map** (directory tree, entry points, module map) with no LLM call — cheap and deterministic.
- `analyzer.py` runs Gemini on the index to extract `tech_stack`, `architecture_patterns`, `key_files`, `summary`.
- `github_issues.py` hits the unauthenticated GitHub issues API and classifies each issue as bug/feature/enhancement from its labels.
- `issue_ticket_generator.py` generates 1-5 implementation tickets per selected GitHub issue, tagging them with `source_issue_id` for grouping in the UI.

When a codebase is imported into a session, the analysis summary is injected into the deliberation state (`codebase_summary`) so Friction's questions become grounded in the actual stack.

### WebSocket realtime
`backend/services/websocket_manager.py` — `ConnectionManager` broadcasts events (`ticket_claimed`, `ticket_completed`, `workflow_update`, `session_message`, etc.) to all connected clients. Routers call `ws_manager.broadcast(WSEvent(...))` after mutating state; the frontend store (`useFrictionStore`) re-fetches on each event.

### Frontend
`frontend/src/` — React 18 + TS + Vite + Zustand + ReactFlow + Tailwind (dark theme with `friction-amber` accent).
- `store/useFrictionStore.ts` — central Zustand store; all API calls go through `lib/api.ts`.
- `store/useWebSocket.ts` — WebSocket connection hook that dispatches events into the store.
- `components/` is organized by feature: `Deliberation/`, `Tickets/`, `Workflow/`, `Issues/`, `Codebase/`, `Dashboard/`, `Layout/`.
- Import alias `@` → `src/` (configured in `vite.config.ts` and `tsconfig.json`).

### API routes (quick map)
All routes live under `/api`:
- `sessions.py` — `POST/GET /sessions`, `POST /{id}/message`, `POST /{id}/complete`, `POST /{id}/refine`, `POST /{id}/inject-codebase`, `GET /{id}/agent-prompt`
- `tickets.py` — `GET /sessions/{id}/tickets`, `POST /sessions/{id}/tickets/next` (atomic claim), `PATCH /tickets/{id}` (mark done / update), `POST /tickets/{id}/modify` (LLM-edit), `GET /tickets/{id}/context`
- `workflow.py` — `GET /sessions/{id}/workflow`, `GET /sessions/{id}/architecture`
- `codebase.py` — `POST /api/codebase/import`, `GET /{analysis_id}/index`, `GET /{analysis_id}/issues`, `POST /{analysis_id}/generate-tickets`
- `status.py` — `GET /sessions/{id}/status` (board stats)
- The catch-all route `GET /{full_path}` in `main.py` serves the built SPA from `frontend/dist/` — FastAPI matches API routes first, so this only fires for frontend paths.

## Conventions

- **Config** lives in `backend/config.py` as a `pydantic-settings` `BaseSettings` object. Environment variables override `.env`. Prefer reading through `config` instead of `os.environ`. `SettingsConfigDict` sets `extra="ignore"`, so env vars that aren't declared as `Settings` fields (e.g. `TAVILY_API_KEY`, which `backend/services/web_search.py` reads via `os.getenv` directly) are allowed in `.env` without breaking startup.
- **Env files** — `start.py` only loads `backend/.env` (not a project-root `.env`). Put all required vars there. `GEMINI_API_KEY` is mandatory; `TAVILY_API_KEY` is optional (web search silently no-ops without it).
- **LLM access** — all code goes through `LLMClient` (`backend/services/llm.py`), which wraps `google-generativeai`. Default model: `gemini-2.0-flash`. Never instantiate `genai.GenerativeModel` directly outside this class.
- **DB access** — all CRUD goes through `backend/services/db.py`. Each function opens and closes its own connection (short-lived). List/dict fields are stored as JSON text columns; use `_serialise_json` / `_deserialise_json` helpers.
- **Schema evolution** — for new columns, add an `ALTER TABLE ... ADD COLUMN` in `init_db()` wrapped in `try/except` (see existing `agent_prompt`, `codebase_index`, `source_issue_id` additions). When reading rows that may predate a column, guard with `if "colname" in keys` or try/except on `row[...]`.
- **IDs** — Tickets use `FRIC-XXXXXX` format (`_next_ticket_id()`). Sessions and codebase analyses use `uuid4` strings.
- **WebSocket events** — after any state mutation a router touches, broadcast a `WSEvent` so the frontend refreshes. See how `sessions.py::create_session` does it.
