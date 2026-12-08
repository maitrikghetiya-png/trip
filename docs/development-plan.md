# Development Plan — TripPivot SmartRoute

## Current Workspace State
- `packages/shared/` — Created with canonical TypeScript types and Zod validation schemas (`TransportOption`, `Trip`, `ItineraryItem`, `Disruption`, `RecoveryPlan`, `Expense`).
- `packages/ui/` — Scaffolded for shared accessible UI primitives and interactive MCP widgets.
- `apps/mcp-server/` — Scaffolded directory structure (`config/`, `tools/`, `services/`, `adapters/`, `recovery/`, `budget/`, `db/`, `auth/`, `widgets/`).
- `apps/server/` & `apps/web/` — Existing prototype modules preserved for incremental migration upon architecture sign-off.

## Phased Rollout (Pending Review)

### Phase 1: Consolidate Shared & UI Packages
- Wire `apps/web` and `apps/mcp-server` to import all domain types and Zod schemas from `@trippivot/shared` (eliminating any duplicated interfaces).
- Move reusable primitives (`Button`, `Card`, `Badge`, `Modal`, `Alert`) and MCP widgets (`RouteComparisonWidget`, `RecoveryPlanWidget`) into `@trippivot/ui`.

### Phase 2: Complete `apps/mcp-server` Modular Refactor
- Migrate `apps/server` modules into `apps/mcp-server/src/` following the documented layout (`config/`, `tools/`, `services/`, `adapters/`, `recovery/`, `budget/`, `db/`, `auth/`, `widgets/`).
- Retire `apps/server` only after `apps/mcp-server` passes all unit, integration, and `stdio` MCP tests.

### Phase 3: Upgrade `apps/web` Feature Modules & State
- Organize `apps/web/src/` into `pages/`, `components/`, `hooks/`, `api/`, `state/`, and `features/`.
- Ensure every primary action has loading, empty, error, and success states.

### Phase 4: PostgreSQL & End-to-End Verification
- Run `npm run db:migrate && npm run db:seed` against PostgreSQL 16.
- Run `npm run build`, `npm test`, and live MCP + UI smoke tests.
