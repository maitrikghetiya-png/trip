# Yatra SmartRoute — Hackathon Demo Guide

> **"When one route fails, find another way."**
>
> A 3-minute live demo of topology-aware, MCP-driven travel disruption recovery.

This guide is written against the **verified** application state (see `docs/FINAL_APPLICATION_AUDIT.md`). Everything described here has been executed and confirmed. Nothing claims a feature that is not wired to real data.

---

## 1. The problem (the 20-second hook)

Travel is multi-modal: a flight, then a shuttle, then a hotel check-in. When one leg fails — a cancellation, a 4-hour delay, a rail strike — the traveler is stranded, and every downstream booking is at risk. Existing tools show you a replacement flight; they don't understand that **the whole itinerary is now broken**.

**Yatra solves the recovery problem end-to-end:** it detects the disruption, computes the downstream impact, searches every transport mode through live providers, generates ranked alternative plans, lets the group vote, and only then rewrites the itinerary — with an explicit human approval gate.

---

## 2. Exact commands to start the stack

Run from the repository root: `/Users/maitrik/Documents/Codex/trippivot-smartroute`

```bash
# 1. Install dependencies (first run only)
npm install

# 2. (First run only) Configure env + set up PostgreSQL
cp .env.example .env          # then fill in DATABASE_URL and provider keys locally (never commit .env)
npm run db:migrate            # create schema
npm run db:seed               # load the three demo trips

# 3. Start BOTH the API/MCP bridge (port 4000) and the web app (port 5173)
npm run dev
```

Expected output: server listening on `http://localhost:4000`, Vite serving `http://localhost:5173`.

Optional (only if you want to show the standalone MCP server over stdio):

```bash
npm run mcp                   # runs apps/mcp-server via stdio (18 live-engine tools)
```

Useful one-off commands:

```bash
npm run build                 # build shared + mcp-server + server + web
npm test                      # run all Vitest suites
npm run db:seed               # re-seed demo trips (safe, non-destructive upserts)
```

> **Security:** `.env` holds the database URL and provider/AI keys. Never print it on screen or commit it. If a live-provider key is missing, that provider degrades gracefully and is reported honestly (see §6).

---

## 3. Pre-demo checklist (run T-5 minutes before you present)

Open a terminal and confirm each item. All four must be green.

| # | Check | Command | Expected |
|---|-------|---------|----------|
| 1 | **PostgreSQL** reachable | `npm run db:migrate` | completes without error |
| 2 | **API health** + DB backend | `curl -s http://localhost:4000/api/health` | `"status":"ok"`, `"storage":{"backend":"postgresql","connected":true}` |
| 3 | **MCP tools loaded** | `curl -s http://localhost:4000/api/mcp/tools` | 14 tools listed |
| 4 | **Frontend up** | `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173` | `200` |

Optional live-provider sanity check (proves transport search is live, not mocked):

```bash
curl -s -X POST http://localhost:4000/api/transport/compare \
  -H 'Content-Type: application/json' \
  -d '{"origin":"Bengaluru","destination":"Goa","date":"2026-12-20"}' | head -c 400
```

Expected: HTTP 200 with `providerStatuses` showing per-provider `LIVE`/`PROVIDER_UNAVAILABLE` and result counts.

Ring checklist:

- [ ] `npm run dev` running in a visible terminal (both server + web lines present)
- [ ] Browser open at `http://localhost:5173`, zoom ~110%, no other tabs/notifications
- [ ] The **Bengaluru to Goa Tech Retreat** trip is visible under **Trip Details**
- [ ] One dry run of the full click path (§4) completed with no errors

---

## 4. The 3-minute demo script

Open `http://localhost:5173`. Navigation tabs: **Home · Dashboard · Create Trip · Trip Details · SmartRoute · Route Coverage · Recovery Center · AI Assistant · Budget · Group Trip · Settings**.

### 0:00–0:20 — Frame the problem
Stay on **Home**. One sentence: *"A traveler's journey is a chain — a flight, a shuttle, a hotel. When one link breaks, the whole trip breaks. Yatra repairs the chain."*

### 0:20–0:45 — Open a trip (the real itinerary)
- Click **Trip Details**.
- Select the **Bengaluru to Goa Tech Retreat** trip.
- Point out the two connected legs: `IndiGo 6E-512` (Bengaluru → Goa) and the downstream `Goa Coastal Shuttle` to Calangute. This is the chain the demo will break.

> Prefer to start from scratch instead? Click **Create Trip**, create a Bengaluru → Goa trip with a flight leg. It is saved to PostgreSQL and registered with the live engine immediately.

### 0:45–1:10 — Show live transport options
- Click **SmartRoute**.
- Origin `Bengaluru`, destination `Goa`, pick a date, click **Search live transport**.
- Show the side-by-side comparison (duration / cost / transfers / CO₂ / reliability). Note the provider status row: **SerpApi (flights), RailCore (trains), BusPlease (buses)** are returning **LIVE** results.
- Say: *"These aren't hardcoded — they come from live providers through MCP tools."*

### 1:10–1:50 — Trigger SmartRoute recovery
- Back on **Trip Details**, on the `IndiGo 6E-512` flight leg click **Simulate Disruption** (flight cancelled, ~4h). Equivalently open **Recovery Center** and trigger it there.
- Watch the **MCP tool trace** appear — the agent runs a sequence of NitroStack MCP tools live. This is the heart of the product.
- The **Trip Impact Analysis** panel shows: estimated delay, number of **missed downstream connections**, severity, and the disruption reason.
- Say: *"It didn't just re-book the flight — it detected that the shuttle to Calangute is now unreachable and rebuilt the entire itinerary around it."*

### 1:50–2:20 — Show alternative plans
- In the **recovery-plan** widget, show the ranked multi-modal alternatives (flight / train / bus / mixed) with cost and time deltas. The badge shows **LIVE PROVIDERS**.
- Point out the recommended option is preselected.
- Click **Vote** on an alternative — the vote is recorded through `vote_recovery_option`.

### 2:20–2:45 — Apply the recovery (human-in-the-loop)
- Tick **I explicitly approve this change** and enter the approving traveler's name.
- Click **Approve & Apply**.
- Say: *"Nothing is changed without explicit human approval — the approval gate is enforced by the `apply_recovery_plan` MCP tool itself."*
- The widget flips to **Approved & Applied**.

### 2:45–3:00 — Show the updated itinerary
- Return to **Trip Details**.
- The cancelled `IndiGo 6E-512` leg is replaced by the recovered leg (e.g. a new carrier/flight number) and the trip status reads **recovered**.
- Reload the page to show it survived — the change is persisted in **PostgreSQL**, not held in memory.
- Close: *"Detect → analyze impact → search every mode live → plan → vote → approved rewrite. All orchestrated by MCP."*

---

## 5. Architecture & the role of MCP

```
┌─────────────────────────────┐        HTTP /api        ┌──────────────────────────────────────────┐
│  Web app (React + Vite)     │  ───────────────────▶   │  API server (Express + TS, port 4000)     │
│  localhost:5173             │   (Vite proxy /api,     │  Zod-validated REST + in-process MCP run  │
│  · Trips · SmartRoute       │    /mcp → :4000)        │  · REST endpoints                         │
│  · Recovery Center          │  ◀───────────────────   │  · In-process NitroStack MCP runtime (14) │
│  · AI Assistant             │     widgets (JSON)      │  · Gemini assistant (tool calling)        │
└─────────────────────────────┘                         └───────────────┬──────────────────────────┘
                                                                         │  MCP (StdioClientTransport)
                                                                         ▼
                                                        ┌──────────────────────────────────────────┐
                                                        │  Live MCP engine (apps/mcp-server)        │
                                                        │  NitroStack @McpApp — 18 @Tool endpoints  │
                                                        │  check_trip_disruption · calculate_impact │
                                                        │  search_flights/trains/buses              │
                                                        │  compare_transport_options · rebuild_...  │
                                                        │  save_recovery_plan · update_itinerary    │
                                                        └───────┬───────────────────────┬──────────┘
                                                                │                       │
                                                     Live providers            PostgreSQL (pg Pool)
                                        Aviationstack · SerpApi · RailCore · BusPlease
```

**Why MCP is central (not a side feature):** the recovery workflow *is* a chain of MCP tool calls. The API server spawns the standalone MCP engine over stdio and drives it through a fixed sequence — detect disruption → calculate downstream impact → search each mode against live providers → rebuild the itinerary → persist the recovery plan. The chat assistant uses the same MCP tools for tool calling, and the UI renders MCP **widgets** (`route-comparison`, `recovery-plan`) produced by the engine. Remove MCP and the recovery feature does not exist.

- **Two runtimes, by design:** the API server also embeds an in-process NitroStack runtime (14 tools) for fast CRUD/budget/collaboration calls; the heavier live-provider recovery runs in the standalone engine (18 tools).
- **Persistence:** trips, segments, expenses, collaborators, comments, disruptions, and recovery plans are stored in PostgreSQL via non-destructive upserts.
- **Human-in-the-loop:** `apply_recovery_plan` refuses to mutate an itinerary unless `explicitUserApproval: true` is passed.

---

## 6. Known limitations (state these honestly if asked)

| Area | Reality |
|------|---------|
| **Live providers** | Flights (SerpApi), trains (RailCore) and buses (BusPlease) are live. **Aviationstack can return `PROVIDER_UNAVAILABLE` (HTTP 429 rate limit)** — the UI reports this honestly and still returns results from the other providers. Not all providers are guaranteed at demo time; use the pre-demo provider check. |
| **Trip-level edit / delete** | **Not implemented.** You can add/remove itinerary segments, but there is no rename/delete-trip endpoint or UI. Create a fresh trip instead of deleting one. |
| **Hotels & activities** | **Not connected to any provider.** The UI clearly labels them `NOT CONNECTED` for real trips (and `DEMO EXAMPLE` on the seed trips). No hotel/activity search exists. |
| **Group voting (Group Trip page)** | The group "alternative transport & activity" vote options are seeded **only for the EuroTech Summit trip**; user-created trips show "No voting options active for this trip yet". **Recovery-option voting works for every trip** and is what the demo uses. |
| **Itinerary sharing** | The **Share Itinerary** button copies a demo string to the clipboard (labeled `DEMO MODE`). There is no real share link. The Shared Itinerary card itself displays the live persisted segments. |
| **Seed data** | The three seeded trips (`trip-euro-summit`, `trip-sf-la-coast`, `trip-blr-goa`) are labeled `DEMO DATA`. A trip you create yourself is real (`isDemo: false`) and persisted. |
| **Booking** | No real bookings/payments. "Book" links open external provider URLs; `bookingRef: PROPOSED-*` is a placeholder until approval. |

---

## 7. Troubleshooting / fallback

- **Transport search shows all providers unavailable** → you are likely rate-limited or offline. The recovery flow still works using the engine's ranked fallback options; re-run `npm run db:seed` and retry, or narrate the impact analysis and plan generation which do not depend on external calls.
- **Recovery returns no plan for an old trip** → the live engine's trip mirror is refreshed automatically at the start of each `/recovery/smartroute` call, so any persisted trip works. If in doubt, use the **Bengaluru to Goa** backend trip, which is pre-seeded.
- **Frontend can't reach the API** → confirm both `npm run dev` processes are alive and that `curl http://localhost:4000/api/health` returns `"status":"ok"`.
- **Port already in use** → stop the stale process on 4000/5173 and re-run `npm run dev`.
- **Reset to a clean demo state** → `npm run db:migrate && npm run db:seed` (non-destructive upserts; your created trips remain).

---

## 8. Post-demo verification (optional)

```bash
npm run build       # should exit 0
npm test            # server 25 passed / 5 skipped · web 30 passed · mcp-server suite passed
```

Persistence-across-restart proof (uses a separate test database):

```bash
TEST_DATABASE_URL="<your-db-url-with-/trippivot_test>" npm test
```
