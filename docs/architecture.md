# TripPivot SmartRoute — Technical Architecture

> **"When one route fails, find another way."**

## 1. Monorepo Structure

```text
trippivot-smartroute/
├── apps/
│   ├── web/                      # React + TypeScript + Vite + Tailwind CSS frontend
│   │   └── src/
│   │       ├── pages/            # Route-level views (Dashboard, Trips, Search, Recovery, Budget, Collab, Assistant)
│   │       ├── components/       # Layout, navigation, and shared view components
│   │       ├── hooks/            # Custom React hooks (useTrips, useRecovery, useMcpTools, useBudget)
│   │       ├── api/              # Typed HTTP + MCP bridge client
│   │       ├── state/            # Centralized React context / store for active trip & MCP logs
│   │       └── features/         # Feature modules (smartroute-recovery, multimodal-search, budget, collaboration)
│   │
│   └── mcp-server/               # TypeScript Backend + NitroStack MCP Server
│       └── src/
│           ├── config/           # NitroStack @McpApp / @Module config & env validation
│           ├── tools/            # NitroStack @Tool & @Widget controller classes
│           ├── services/         # TripService, TransportService, CollaborationService, AssistantService
│           ├── adapters/         # TransportAdapter interface + DemoTransportAdapter + optional live adapters
│           ├── recovery/         # SmartRoute Recovery Engine (impact analysis + multi-modal plan generator)
│           ├── budget/           # BudgetService & expense aggregation
│           ├── db/               # PostgreSQL pool, migrations, seeds, and memory fallback repository
│           ├── auth/             # Explicit user approval guard & role/permission checks
│           └── widgets/          # NitroStack @Widget static HTML & widget payload builders
│
├── packages/
│   ├── shared/                   # Canonical TypeScript types & Zod validation schemas (zero duplication)
│   │   └── src/schemas.ts        # TransportOption, Trip, ItineraryItem, Disruption, RecoveryPlan, Expense
│   └── ui/                       # Accessible shadcn/ui-style primitives & interactive MCP widget components
│       └── src/
│
└── docs/
    ├── architecture.md
    ├── database-schema.md
    ├── mcp-tools.md
    ├── api-integrations.md
    └── development-plan.md
```

---

## 2. Core Architectural Flows

### 2.1 How the Frontend Communicates with the Backend
1. **Typed API Client (`apps/web/src/api/`)**: The React frontend communicates with `apps/mcp-server` over JSON/HTTP (`/api/*` proxied by Vite in development). All request and response shapes import directly from `@trippivot/shared`.
2. **State & Hooks (`apps/web/src/state/`, `apps/web/src/hooks/`)**: Custom hooks (`useTrips`, `useRecovery`, `useBudget`) manage loading, empty, error, and success states cleanly without leaking backend secrets.
3. **MCP Bridge & Live Trace**: Actions such as route comparison (`POST /api/transport/compare`) and disruption recovery (`POST /api/recovery/disrupt`) invoke the underlying NitroStack MCP tools on the server and return both structured domain data and `widget` payloads (`route-comparison`, `recovery-plan`) alongside live MCP execution logs (`toolName`, `durationMs`, `status`).

### 2.2 How the AI Calls MCP Tools
1. **User Prompt → AssistantService**: When the user asks a question in the AI Travel Assistant (e.g., *"My Paris to Amsterdam flight was cancelled — find recovery routes"*), `apps/web` sends the prompt and `activeTripId` to `POST /api/assistant/chat`.
2. **Tool Discovery & Invocation**: `AssistantService` on the backend inspects the NitroStack tool catalog and invokes registered `@Tool` handlers (`analyze_disruption`, `generate_recovery_plan`, `compare_routes`, `get_budget_summary`) through the NitroStack `McpRuntime`.
3. **Optional LLM + Deterministic Fallback**: When `OPENAI_API_KEY` or `GEMINI_API_KEY` is configured in server environment variables, an LLM planner selects tool calls; when unset, a deterministic intent-to-MCP-tool router guarantees reliable, zero-key hackathon execution.
4. **Inline Widget Rendering**: Tool outputs decorated with `@Widget(...)` are returned to the frontend as structured widget payloads and rendered interactively inside the chat stream.

### 2.3 How NitroStack Is Used
- **Framework**: `@nitrostack/core` provides the NestJS-style decorator and MCP runtime layer:
  - `@McpApp` & `@Module` in `apps/mcp-server/src/config/` define the root MCP application (`trippivot-smartroute-mcp`).
  - `@Tool` in `apps/mcp-server/src/tools/` defines typed MCP tools backed by Zod schemas from `@trippivot/shared`.
  - `@Widget('route-comparison')` and `@Widget('recovery-plan')` link tool responses to interactive UI widget resources (`ui://widget/...`).
- **Dual Transport**:
  - **Stdio (`npm run mcp`)**: Exposes the NitroStack `NitroStackServer` directly over `stdio` for external MCP clients (Claude Desktop, Cursor, NitroStudio, Antigravity).
  - **HTTP Bridge**: Exposes the same registered NitroStack tools over Express `/api/*` and `/api/mcp/invoke` for the React web app.

### 2.4 How Transport Provider Adapters Work
1. **Adapter Contract (`apps/mcp-server/src/adapters/TransportAdapter.ts`)**:
   - Every provider implements `searchRoutes(query: TransportSearchQuery): Promise<TransportOption[]>` and declares `name`, `isDemo`, and `isAvailable()`.
2. **DemoTransportAdapter**:
   - Active by default with zero external API keys required.
   - Produces realistic multi-modal options (`flight`, `train`, `bus`, `mixed`) with legs, duration, cost, transfers, CO2 estimate, and reliability score.
   - Explicitly sets `isDemo: true` and `providerLabel: 'Demo Schedule Provider (Simulated)'` so demo data is never misrepresented as live inventory.
3. **Extensible Real-API Adapters**:
   - Optional adapters (e.g., Amadeus, Rail/Coach APIs) activate only when valid credentials exist in `process.env`, keeping all API keys strictly server-side.

### 2.5 How the Recovery Engine Works
1. **Disruption Ingestion (`analyze_disruption`)**:
   - Accepts a trip ID, disrupted `itineraryItemId`, disruption type (`flight_cancelled`, `flight_delayed`, `missed_connection`, `rail_strike`, `weather_hold`), delay minutes, and reason.
   - Marks the primary item's status (`cancelled`, `delayed`, or `missed_connection`) and transitions the trip status to `disrupted`.
2. **Downstream Impact Analysis**:
   - Walks all subsequent `ItineraryItem`s in `orderIndex` order, comparing `disruptedArrival + delayMinutes` against the next leg's departure minus a 30-minute connection buffer.
   - Classifies each downstream leg as `missed_connection`, `delayed_cascade`, or `unaffected` and computes overall severity (`low` | `medium` | `high` | `critical`).
3. **Multi-Modal Recovery Plan Generation (`generate_recovery_plan`)**:
   - Queries `TransportService` for alternative flights, high-speed trains, express buses, and mixed rail+coach routes on the disrupted corridor.
   - Ranks options by strategy (`eco_rail`, `fastest`, `cheapest`, `balanced`), computes `costDeltaUsd`, `timeDeltaMinutes`, and `co2SavedKg`, and emits a `RecoveryPlan` with `status: 'pending_approval'`.
4. **Explicit Approval Gate (`apply_recovery_plan`)**:
   - Protected by `ApplyRecoveryInputSchema` (`explicitUserApproval: z.literal(true)`).
   - Never books, cancels, or modifies an itinerary unless the user explicitly checks approval and submits `approvedBy`.

### 2.6 How Data Is Stored
1. **Primary Store — PostgreSQL (`pg`)**:
   - Configured via `DATABASE_URL` in `.env`.
   - Relational tables store normalized `trips`, `itinerary_items`, `disruptions`, `recovery_plans` (with `JSONB` payload), `expenses`, `collaborators`, `trip_comments`, and `recovery_votes`.
2. **Automatic In-Memory Fallback**:
   - If `DATABASE_URL` is unset or PostgreSQL is unreachable, `TripPivotRepository` automatically initializes with the seeded demo dataset in memory and reports `storage.backend = 'memory'` via `/api/health`.
   - This guarantees the app and all tests run cleanly in any environment while remaining production-ready with PostgreSQL.
