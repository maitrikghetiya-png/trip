# TripPivot SmartRoute

> **"When one route fails, find another way."**

TripPivot SmartRoute is an AI-powered multi-modal travel planning and disruption recovery application built with **React, TypeScript, Vite, Tailwind CSS**, and a **NitroStack MCP (`@nitrostack/core`)** backend with **PostgreSQL** support.

> **Demo Data Notice:** Simulated schedules, fares, and booking references are clearly labeled `DEMO DATA` and served by `DemoTransportAdapter`. No real bookings, cancellations, or payments are ever executed without explicit user approval.

## Features Implemented
1. **Trip Dashboard** — Active/disrupted trip KPIs, quick disruption simulator, and live NitroStack MCP tool trace.
2. **Trip Creation & Itinerary Management** — Create trips, add/remove flight/train/bus/mixed segments, and simulate disruptions per leg.
3. **Multi-Modal Transport Search** — Search flights, trains, buses, and mixed itineraries with mode & budget filters.
4. **Multi-Modal Route Comparison** — Side-by-side comparison of duration, cost, transfers, CO2, and reliability via the `route-comparison` MCP widget.
5. **AI Travel Assistant** — Natural-language assistant backed by NitroStack MCP tools with inline interactive widgets.
6. **SmartRoute Disruption Recovery** — Analyze cancellations, delays, missed connections, or rail strikes and generate ranked recovery alternatives.
7. **Trip Impact Analysis** — Downstream connection risk, delay estimates, and severity classification.
8. **Revised Itinerary with Explicit Approval** — Human-in-the-loop approval gate (`explicitUserApproval: true`) before modifying any itinerary.
9. **Trip Budget & Expense Tracking** — Budget utilization, over-budget alerts, category breakdown, and expense ledger.
10. **Group Trip Collaboration** — Traveler roster, invite flow, group comments, and voting on recovery options.
11. **Interactive MCP Widgets** — `route-comparison` and `recovery-plan` widgets rendered both in-app and as NitroStack `@Widget` resources.
12. **NitroStack MCP Server** — 14 `@Tool` endpoints across `TripTools`, `TransportTools`, `RecoveryTools`, `BudgetTools`, and `CollaborationTools`, runnable via HTTP bridge or `stdio` (`npm run mcp`).

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure PostgreSQL & secrets
cp .env.example .env
# If PostgreSQL is running, run migrations & seed:
npm run db:migrate && npm run db:seed

# 3. Start both API/MCP Bridge (port 4000) and Vite Frontend (port 5173)
npm run dev
```

## Useful Commands
- `npm run build` — Build both server (`tsc` + NitroStack widgets) and web (`tsc -b && vite build`)
- `npm test` — Run Vitest suites across server and web
- `npm run mcp` — Run the standalone NitroStack MCP `stdio` server
