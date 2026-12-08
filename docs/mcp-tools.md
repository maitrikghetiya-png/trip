# NitroStack MCP Tools & Widgets Specification

Server Name: `trippivot-smartroute-mcp`  
Framework: `@nitrostack/core` (`@McpApp`, `@Module`, `@Tool`, `@Widget`, `createServer`, `buildTools`)

## Tool Catalog

| Tool Name | Module | Widget | Description |
| --- | --- | --- | --- |
| `list_trips` | `TripTools` | — | List all trips and ordered `ItineraryItem`s |
| `get_trip` | `TripTools` | — | Retrieve a single trip by `tripId` |
| `create_trip` | `TripTools` | — | Create a new multi-modal trip (`CreateTripInputSchema`) |
| `add_segment` | `TripTools` | — | Add a flight, train, bus, or mixed leg |
| `search_transport` | `TransportTools` | — | Search multi-modal routes via active adapter (`SearchTransportInputSchema`) |
| `compare_routes` | `TransportTools` | `route-comparison` | Compare routes on time, cost, CO2, transfers, reliability |
| `analyze_disruption` | `RecoveryTools` | — | Report disruption & compute downstream missed connections |
| `generate_recovery_plan` | `RecoveryTools` | `recovery-plan` | Generate ranked multi-modal recovery options |
| `apply_recovery_plan` | `RecoveryTools` | — | **Approval-gated**: requires `explicitUserApproval: true` |
| `get_budget_summary` | `BudgetTools` | — | Budget cap, spent, remaining, and category breakdown |
| `add_expense` | `BudgetTools` | — | Record an expense (`AddExpenseInputSchema`) |
| `list_collaborators` | `CollaborationTools` | — | List trip travelers and discussion comments |
| `add_comment` | `CollaborationTools` | — | Post a comment on a trip or recovery option |
| `vote_recovery_option` | `CollaborationTools` | — | Cast a group vote on a recovery option |

## Interactive MCP Widgets

### 1. `route-comparison` (`ui://widget/route-comparison`)
- **Trigger**: `@Widget('route-comparison')` on `compare_routes`
- **Capabilities**: Mode filtering (`all | flight | train | bus | mixed`), sorting (`recommended | fastest | cheapest | eco`), `DEMO DATA` badge, and one-click **Add to Trip**.

### 2. `recovery-plan` (`ui://widget/recovery-plan`)
- **Trigger**: `@Widget('recovery-plan')` on `generate_recovery_plan`
- **Capabilities**: Downstream Impact Analysis summary, multi-modal recovery option cards with cost/time deltas and group voting, plus the **Human-in-the-Loop Explicit Approval Gate** before invoking `apply_recovery_plan`.
