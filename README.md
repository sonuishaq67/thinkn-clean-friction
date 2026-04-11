# Friction

```text
Friction — Complete Project Summary

One-Liner

"The AI that debates your idea, then builds the plan that survives the debate."

---
The Problem

When developers (or anyone) have an idea, they jump straight to coding. No one challenges the idea  
first. The result: wasted effort on poorly-scoped projects, wrong tech stacks, missed risks, and    
abandoned repos.

Existing tools (Jira, Linear, Notion) help you manage tasks but never ask: "Should you even build   
this?"

---
The Solution: Friction

A judgment-first AI system that:
1. Debates your idea before any work begins (deliberation)
2. Generates dependency-ordered implementation tickets
3. Orchestrates AI coding agents to execute the plan via MCP

---
Architecture

┌─────────────────────────────────────────────────────────┐
│                    FRICTION SYSTEM                        │
│                                                          │
│  ┌──────────┐    ┌──────────┐    ┌───────────────────┐  │
│  │ React UI │◄──►│ FastAPI  │◄──►│  Gemini LLM       │  │
│  │ Dashboard │ WS │ Backend  │    │  (google-genai)   │  │
│  └──────────┘    └────┬─────┘    └───────────────────┘  │
│                       │                                  │
│  ┌──────────┐    ┌────┴─────┐    ┌───────────────────┐  │
│  │ Cursor / │◄──►│   MCP    │    │  Tavily Search    │  │
│  │ Claude   │stdio│  Server  │    │  (web grounding)  │  │
│  └──────────┘    └──────────┘    └───────────────────┘  │
│                                                          │
│  SQLite + LangGraph + ReactFlow + Zustand + Tailwind    │
└─────────────────────────────────────────────────────────┘

---
Feature 1: AI Deliberation Engine (LangGraph)

Research Foundation

┌─────────────────────────────┬─────────────────────────────────────────────────────────────────┐   
│        Paper/Concept        │                          How We Use It                          │   
├─────────────────────────────┼─────────────────────────────────────────────────────────────────┤   
│ Kahneman — System 1/2       │ Force slow, deliberate thinking before fast action              │   
│ Thinking                    │                                                                 │   
├─────────────────────────────┼─────────────────────────────────────────────────────────────────┤   
│ Croskerry — Cognitive       │ User rates confidence BEFORE seeing AI's scores (prevents       │   
│ Forcing                     │ anchoring bias)                                                 │   
├─────────────────────────────┼─────────────────────────────────────────────────────────────────┤   
│ Klein — Premortem Analysis  │ "Imagine it failed — why?" before building                      │   
├─────────────────────────────┼─────────────────────────────────────────────────────────────────┤   
│ Schweiger — Devil's         │ AI explicitly pushes back on assumptions                        │   
│ Advocacy                    │                                                                 │   
├─────────────────────────────┼─────────────────────────────────────────────────────────────────┤   
│ Lichtenstein — Calibration  │ Confidence scoring reveals over/under-confidence                │   
└─────────────────────────────┴─────────────────────────────────────────────────────────────────┘   

6 Deliberation Phases (1 turn each, keeps it fast)

┌────────────────┬─────────────────────────────────────────────────────────────────┬────────────┐   
│     Phase      │                          What Happens                           │ Word Limit │   
├────────────────┼─────────────────────────────────────────────────────────────────┼────────────┤   
│ 1. Probing     │ "Why use this over X? Who's the first user? Timeline?"          │ 100 words  │   
├────────────────┼─────────────────────────────────────────────────────────────────┼────────────┤   
│ 2.             │ Scope (MVP vs full), tech stack, auth, integrations,            │            │   
│ Requirements   │ deployment. Adapts for non-technical projects (asks about       │ 120 words  │   
│                │ deliverables, budget, resources instead)                        │            │   
├────────────────┼─────────────────────────────────────────────────────────────────┼────────────┤   
│ 3. Cognitive   │ User rates confidence 1-10 on tech fit, market demand,          │            │   
│ Forcing        │ timeline. AI reveals its own counter-ratings AFTER. Prevents    │ 100 words  │   
│                │ anchoring bias.                                                 │            │   
├────────────────┼─────────────────────────────────────────────────────────────────┼────────────┤   
│                │ Devil's advocate — surfaces hidden assumptions, names real      │            │   
│ 4. Challenge   │ competitors, base-rate reality checks. Changes its mind if user │ 150 words  │   
│                │ argues well.                                                   │            │   
├────────────────┼─────────────────────────────────────────────────────────────────┼────────────┤   
│ 5. Premortem   │ "It's 6 months out and this failed. Why?" — 3 specific failure  │ 100 words  │   
│                │ scenarios.                                                      │            │   
├────────────────┼─────────────────────────────────────────────────────────────────┼────────────┤   
│                │ Structured JSON: refined idea, key insights, risks with         │            │   
│ 6. Summary     │ severity + mitigation, recommended scope, what to cut,          │ Structured │   
│                │ suggested tech stack/approach, confidence delta                 │            │   
└────────────────┴─────────────────────────────────────────────────────────────────┴────────────┘   

Web Search Integration (Tavily)

- Auto-triggers during probing, requirements, and challenge phases
- Keyword heuristics detect when search adds value (competitor names, tech comparisons, "vs",       
"alternative to")
- Results injected into LLM prompt as grounding context
- Frontend shows "Searched the web" badge on enriched messages

Non-Technical Support

- Works for ANY project type: marketing campaigns, design sprints, research, operations, legal,     
business strategy
- Prompts adapt automatically — asks about deliverables/budget/resources instead of tech stack      
- 16 ticket domains: backend, frontend, database, auth, api, testing, infra, docs, marketing,       
design, research, operations, content, legal, business, general

---
Feature 2: GitHub Codebase Import + Issue Pipeline

Import Flow

1. User pastes a GitHub repo URL
2. Backend clones the repo, runs LLM analysis (tech stack, architecture patterns, key files)        
3. Codebase Indexer generates a structured text map (directory tree, entry points, config files,    
module/feature map) — no LLM needed, pure filesystem analysis
4. GitHub Issues fetched from public API (no auth key needed)
5. Issues classified by type (bug/feature/enhancement) from labels
6. Analysis + index + issues persisted to SQLite

Issue → Ticket Generation

1. User selects issues in the Issues panel
2. Gemini generates 1-5 implementation tickets per issue
3. Tickets tagged with source_issue_id for grouping
4. Issue groups can be toggled active/inactive — only active tickets get served to agents

Codebase-Aware Deliberation

- When a repo is imported into a session, the analysis is injected into the deliberation engine     
- Friction asks questions grounded in the actual codebase: "You're using FastAPI + React — are you  
extending this or starting fresh?"
- Generated tickets reference real files from the repo

---
Feature 3: Ticket Orchestration + Dependency DAG

Ticket Generation

- Gemini generates layered, dependency-ordered tickets from the deliberation output
- Each ticket has: description, acceptance criteria, files to create/modify, domain, priority,      
layer, dependencies
- Tickets form a DAG (Directed Acyclic Graph) — topologically sorted

Dependency Unlocking

Layer 0: [DB Schema] [Auth Setup]     ← READY (no deps)
Layer 1: [API Routes] [User Model]    ← BLOCKED until Layer 0 done
Layer 2: [Frontend Pages]             ← BLOCKED until Layer 1 done
- When a ticket completes, all downstream tickets that had ALL deps met → auto-unlock to READY      
- Atomic locking prevents two agents from claiming the same ticket

Bug-Aware Patching

- If a completed ticket's output_summary mentions bugs/workarounds, downstream ticket descriptions  
are automatically patched with warnings

Manual Completion

- Users can click a checkbox on any ticket to manually mark it complete/incomplete
- Triggers dependency unlocking just like agent completion

Workflow Visualization (ReactFlow)

- Interactive dependency graph with nodes colored by status and domain
- Detailed view (individual tickets) and high-level view (domain clusters)
- Real-time updates via WebSocket

---
Feature 4: MCP Server — Agent Integration

11 MCP Tools via stdio transport

┌────────────────────┬───────────────────────────────────────────┐
│        Tool        │                  Purpose                  │
├────────────────────┼───────────────────────────────────────────┤
│ start_deliberation │ Send idea to server + open dashboard      │
├────────────────────┼───────────────────────────────────────────┤
│ get_agent_prompt   │ Fetch generated prompt after deliberation │
├────────────────────┼───────────────────────────────────────────┤
│ list_sessions      │ See all projects                          │
├────────────────────┼───────────────────────────────────────────┤
│ use_session        │ Set active project                        │
├────────────────────┼───────────────────────────────────────────┤
│ get_next_ticket    │ Claim next ready ticket (atomic)          │
├────────────────────┼───────────────────────────────────────────┤
│ mark_done          │ Complete ticket with output_summary       │
├────────────────────┼───────────────────────────────────────────┤
│ fail_ticket        │ Mark ticket as failed                     │
├────────────────────┼───────────────────────────────────────────┤
│ list_tickets       │ View all tickets by status                │
├────────────────────┼───────────────────────────────────────────┤
│ get_ticket_context │ Read ticket + dependency outputs          │
├────────────────────┼───────────────────────────────────────────┤
│ get_status         │ Board progress stats                      │
├────────────────────┼───────────────────────────────────────────┤
│ get_workflow       │ Dependency graph                          │
└────────────────────┴───────────────────────────────────────────┘

Cursor Integration

- .cursor/rules/friction-agent.mdc — always-applied rule that instructs the LLM:
  - New idea → call start_deliberation → user debates in browser → come back → agent implements     
  - Claim → implement → mark_done → repeat loop
- .cursor/mcp.json configured for auto-start

Agent Prompt Generation

- Universal prompt: teaches any LLM the workflow + tools (session-agnostic)
- Session-specific prompt: adds project context (refined idea, insights, risks, codebase info,      
ticket overview)
- Auto-shown as modal after ticket generation with copy button

End-to-End Flow

User in Cursor: "I want to build a habit tracker"
  → start_deliberation fires → dashboard opens
  → User debates with Friction AI in browser
  → Clicks Complete → tickets generated → prompt generated
  → User returns to Cursor: "ready"
  → get_agent_prompt → get_next_ticket → implement → mark_done → repeat
  → Dashboard updates live via WebSocket

---
Feature 5: Real-Time Dashboard

Views

- Deliberation Chat — left panel with message bubbles, phase badges, web search indicators
- Ticket Board — kanban-style columns by layer or grouped by GitHub issue, with domain/status       
filters
- Workflow Graph — ReactFlow DAG visualization, detailed or high-level mode
- Issues Panel — GitHub issues with type badges, selection checkboxes, bulk ticket generation       
- Codebase Summary — tech stack, architecture patterns, expandable codebase map with copy button    

Real-Time Updates

- WebSocket connection pushes events: ticket_claimed, ticket_completed, ticket_failed,
workflow_update, session_message
- Dashboard auto-refreshes tickets, workflow, and stats on every event

---
Tech Stack

┌────────────────────┬─────────────────────────────────────────┐
│     Component      │               Technology                │
├────────────────────┼─────────────────────────────────────────┤
│ Backend            │ FastAPI + Python 3.11                   │
├────────────────────┼─────────────────────────────────────────┤
│ LLM                │ Google Gemini (google-generativeai SDK) │
├────────────────────┼─────────────────────────────────────────┤
│ Deliberation Graph │ LangGraph                               │
├────────────────────┼─────────────────────────────────────────┤
│ Database           │ SQLite (aiosqlite)                      │
├────────────────────┼─────────────────────────────────────────┤
│ Web Search         │ Tavily API                              │
├────────────────────┼─────────────────────────────────────────┤
│ Frontend           │ React 18 + TypeScript + Vite            │
├────────────────────┼─────────────────────────────────────────┤
│ State              │ Zustand                                 │
├────────────────────┼─────────────────────────────────────────┤
│ Visualization      │ ReactFlow                               │
├────────────────────┼─────────────────────────────────────────┤
│ Styling            │ Tailwind CSS (dark + amber theme)       │
├────────────────────┼─────────────────────────────────────────┤
│ Agent Protocol     │ MCP (Model Context Protocol) via stdio  │
├────────────────────┼─────────────────────────────────────────┤
│ IDE Integration    │ Cursor (.cursorrules + MCP config)      │
└────────────────────┴─────────────────────────────────────────┘

---
What Makes This Different

1. Judgment before productivity — the AI actively tries to kill your bad ideas before you waste time
building them
2. Research-backed phases — not random questioning, but structured cognitive debiasing (premortem,  
cognitive forcing, devil's advocacy)
3. End-to-end pipeline — idea → debate → tickets → agent execution → live dashboard, all connected  
4. Works for anything — not just code. Marketing campaigns, research projects, business plans       
5. Web-grounded — Tavily search gives the AI real-world data during deliberation (competitors,      
pricing, tech comparisons)
6. Codebase-aware — import a GitHub repo and the AI asks questions grounded in your actual tech     
stack and architecture
```

