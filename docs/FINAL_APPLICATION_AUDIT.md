# TripPivot SmartRoute — Final Application Audit

**Audit date:** 2026-12-08
**Auditor:** Senior full-stack / QA automation / product review pass
**Scope:** Full feature audit, live-data verification, safe bug fixes, Smart Home page, automated tests.
**Rule applied throughout:** nothing is marked "working" on code inspection alone — each claim below was verified through the UI, the HTTP API, and/or the NitroStack MCP tools.

---

## 1. Executive summary

**Verdict: READY WITH LIMITATIONS.**

TripPivot SmartRoute is genuinely demo-able. The core value proposition — multi-modal search on **real live providers** plus an **approval-gated SmartRoute recovery** flow driven by **real NitroStack MCP tool calls** — works end-to-end and was verified against live APIs during this audit. The new professional Home page is functional (not decorative): its search preview runs the real live comparison and every feature card navigates to a real page.

What was verified live during this audit:
- Live transport search (flights/trains/buses) returned real results on all five audit routes.
- SmartRoute recovery ran **9/9 real MCP tool calls** on a real trip and produced a plan with **27 live alternatives**; approving it **replaced the affected segment with a live flight** and marked it `recovered`.
- The **Gemini AI assistant is now fixed and working** (it was broken at the start of this audit — see §4) and correctly called `compare_transport_options` to answer a live Bengaluru→Goa query and returned an interactive route-comparison widget.
- `npm run build` and `npm test` both pass (exit 0).

The main limitations that prevent a "fully READY" rating are: **in-memory persistence** (user trips are lost when the API restarts unless PostgreSQL is configured), **no hotel/activity providers** (correctly shown as NOT CONNECTED), **indicative (not confirmed) airfares**, and **no in-app booking** (handled on external provider sites). None of these are hidden — they are labelled in the UI.

---

## 2. Feature status table

Status legend: **WORKING** · **PARTIAL** · **BROKEN** · **NOT CONNECTED** · **BLOCKED**
Data legend: **LIVE** · **USER DATA** · **DEMO** · **TEST** · **CATALOG** · **NOT CONNECTED** · **PROVIDER UNAVAILABLE**

| Feature | Status | Data | Test performed | Result | Remaining issue |
|---|---|---|---|---|---|
| Home page (new) | WORKING | USER DATA + LIVE | Rendered in headless Chrome; clicked hero CTAs, search preview, feature cards, final CTA | PASS | — |
| Home → live search preview | WORKING | LIVE | Clicked "Search live transport" (Bengaluru→Goa) | PASS — SmartRoute opened and ran the live comparison, `LIVE PROVIDERS` | — |
| Dashboard | WORKING | USER DATA + DEMO | Loaded; KPI grid, trip list, MCP activity, disruption alert | PASS | — |
| Create Trip — valid data | WORKING | USER DATA | Created Bengaluru→Goa trip | PASS — `trip-3b8c99e6`, `isDemo:false` | — |
| Create Trip — missing city | WORKING | — | Submitted with free-text / empty city | PASS — rejected with clear error | — |
| City autocomplete — partial | WORKING | CATALOG | Typed `Beng` | PASS — suggests Bengaluru (BLR/SBC) | offline dataset, not a live geocoder |
| City autocomplete — aliases/codes | WORKING | CATALOG | `bangalore`, `bombay`, `cochin`, `BLR`, `SBC` | PASS (unit tests + UI) | — |
| City autocomplete — mouse + keyboard | WORKING | CATALOG | Click select + ArrowDown/Enter | PASS | — |
| Free-text city rejection | WORKING | — | Typed unknown city, submitted | PASS — "Pick both origin and destination…" | — |
| Trip Details — correct trip | WORKING | USER DATA | Selected trips, refreshed | PASS — active id preserved across refresh | — |
| Trip Details — segment isolation | WORKING | USER DATA | Switched between trips with/without legs | PASS — no leakage between trips | — |
| Trip Details — empty itinerary | WORKING | USER DATA | Opened a trip with 0 segments | PASS — honest empty state + CTA | — |
| Trip Details — add/remove segment | WORKING | USER DATA | Added flight segment via API/UI | PASS | — |
| Trip Details — route map | WORKING | USER DATA | Rendered for a trip with legs | PASS | map is schematic, not a geographic tile map |
| Hotels & Activities | NOT CONNECTED | NOT CONNECTED | Opened on a real trip | PASS — shows "No live data available", no fake prices | no provider adapter exists |
| Trip Documents | PARTIAL | USER DATA + DEMO | Opened "View Pass" on a segment | PASS — per-segment e-ticket pass modal | **no upload / download**; view-only |
| SmartRoute — live search | WORKING | LIVE | Searched 5 routes via UI + API | PASS — real provider options on all 5 | — |
| SmartRoute — zero/invalid input | WORKING | — | Free-text route, unknown city | PASS — rejected clearly | — |
| SmartRoute — provider unavailable | WORKING | PROVIDER UNAVAILABLE | Bengaluru→Surat | PASS — SerpApi reported `PROVIDER_UNAVAILABLE`, no fake fares | — |
| SmartRoute — provider names/status/fares | WORKING | LIVE | Inspected option metadata | PASS — source, `dataStatus`, `fareType`, `fetchedAt` present | airfares are **indicative** |
| Train catalog (etrain.info) | WORKING | CATALOG | Opened catalog panel | PASS — labelled "catalog discovery only, not live status" | static reference catalog |
| Recovery Center — analyze | WORKING | LIVE + USER DATA | Ran on a real trip | PASS — 9/9 MCP tool calls succeeded | — |
| Recovery Center — plan/approve | WORKING | LIVE | Approved a plan | PASS — segment replaced with live flight, status `recovered` | — |
| Recovery Center — reject | WORKING | USER DATA | Rejected in UI | PASS — widget cleared, **trip unchanged** (client-side only) | no server-side "reject" record |
| Recovery Center — approvals gate | WORKING | — | Inspected apply call | PASS — requires `explicitUserApproval:true` | — |
| AI Assistant (Gemini) | WORKING (was BROKEN) | LIVE | Chat + tool-calling query | PASS after fix — live MCP tool call + widget | requires `GEMINI_API_KEY`; **fixed** this audit |
| Budget | PARTIAL | DEMO + USER DATA | Opened Budget tab | PASS — expenses/budgets associate to the correct trip | "Recovery Cost Impact Simulator" is **client-side only** |
| Group Trip | PARTIAL | DEMO | Opened Group Trip tab | PASS — renders | shows "DEMO COLLABORATION MODE"; invitation/send flows are demo-only |
| Settings | PARTIAL | USER DATA | Opened Settings tab | PASS — "Local Profile" saved to localStorage | **localStorage only**, not server-persisted; no server config exposed |
| MCP server (tools) | WORKING | LIVE | Discovered + invoked tools | PASS — 18 live-engine tools discovered; server runtime tools exercised | two tool-name sets (see §7) |
| API auth guard | BLOCKED | — | Inspected | — | inactive unless `API_AUTH_TOKEN` is set |
| Persistence | PARTIAL | USER DATA | Restarted the API | PASS (honest) — **in-memory store reset** to the 3 demo seeds | needs `DATABASE_URL` for durable trips |

---

## 3. Provider integration status

| Provider | Role | Config required | Tested live this audit | Result |
|---|---|---|---|---|
| **Aviationstack** | Flight schedules | `AVIATIONSTACK_API_KEY` | Yes (Bengaluru→Goa, others) | **LIVE** — real flights; returns no fares (`fareType: unavailable`) |
| **SerpApi Google Flights** | Airfares | `SERPAPI_API_KEY` | Yes | **LIVE** — indicative fares; honestly returns `PROVIDER_UNAVAILABLE` when a route yields nothing (e.g. Bengaluru→Surat) |
| **RailCore** | Indian Railways | `RAIL_API_KEY` | Yes | **LIVE** — real trains (e.g. Vasco da Gama Express 17309) |
| **BusPlease** | Bus routes (remote MCP over HTTP) | `BUS_MCP_URL` | Yes | **LIVE** — real bus options |
| **Gemini (`@google/genai`)** | AI assistant + tool calling | `GEMINI_API_KEY`, `GEMINI_MODEL` | Yes (after fix) | **LIVE** — replies + MCP tool calling + widget |
| **Hotels** | — | none | Yes | **NOT CONNECTED** — no adapter; UI labels it, never fabricates |
| **Activities** | — | none | Yes | **NOT CONNECTED** — same |

Notes:
- All transport adapters extend `BaseLiveTransportProvider`, which returns `PROVIDER_NOT_CONFIGURED` / `PROVIDER_UNAVAILABLE` with empty options rather than mock data. Mock adapters exist but are only used in unit tests — there is **no silent mock fallback in production**.
- Secrets live **only** on the server. The web bundle exposes a single variable, `VITE_API_BASE_URL`. No provider key is shipped to the browser.
- Route results observed: Bengaluru→Goa **27** options; Mumbai→Pune **57**; Delhi→Ahmedabad **32**; Chennai→Kochi **28**; Bengaluru→Surat **6** (with SerpApi `PROVIDER_UNAVAILABLE` reported honestly).

---

## 4. Bugs found

### BUG-1 — Gemini AI Assistant falsely reported "not configured" *(SEVERITY: HIGH — demo blocker)* — **FIXED**
- **Description:** `POST /api/assistant/chat` returned HTTP 503 `{"code":"GEMINI_NOT_CONFIGURED"}` even though a fully valid Gemini key was present in the repo-root `.env` (verified: a direct call to the Google API returned HTTP 200 with a real model list).
- **Root cause:** `apps/server/src/index.ts` started with `import 'dotenv/config'`, which loads `.env` from the process **cwd** (`apps/server/.env`). That file contains an **empty** `GEMINI_API_KEY=`, and `dotenv` never overwrites an already-set variable — so the empty local value permanently shadowed the working root key.
- **File changed:** `apps/server/src/index.ts`
- **Fix:** after `dotenv.config()`, also parse the monorepo root `.env` and fill in **only** the keys the server file left unset or empty. Local non-empty values still win; no secrets are duplicated into the package.
- **Retest:** `POST /api/assistant/chat` → **200** with a Gemini reply; a transport query produced `compare_transport_options:success` and a `route-comparison` widget. **PASS**

### BUG-2 — "Recovery MCP tool-sequence card missing" *(SEVERITY: NONE — test artifact, no code defect)* — **CLOSED**
- **Description:** an earlier UI probe reported the MCP tool-sequence card absent after running recovery.
- **Root cause:** the probe ran recovery against a **demo trip** using a guessed segment id that does not exist (`seg-blr-goa-1`; the real one is `item-blr-goi-flt`). The live engine's tools therefore errored (`check_trip_disruption:error`, `rebuild_itinerary:error`) and returned no plan — so nothing rendered.
- **Retest:** with a real user trip + real segment id, recovery returned **9/9 successful tool calls** and a plan; the card renders. Verified recovery also works on the seeded demo trip when given its correct segment id. **No fix required.**

### BUG-3 — Segment leakage between trips *(SEVERITY: HIGH — fixed in an earlier pass, re-verified)*
- **Description:** opening a trip could show segments belonging to a different trip (e.g. a Goa recovery leg appearing under a Bengaluru→Surat trip).
- **Root cause:** segments were read from the wrong active-trip reference.
- **File changed:** `apps/web/src/lib/tripSelection.ts` (single source of truth) + `App.tsx` consuming it.
- **Retest:** unit tests `tripSelection.test.ts` (8 tests) + UI trip-switching — segments stay isolated. **PASS**

Minor observations (not fixed, low severity):
- When recovery cannot build a plan, the UI shows errored tool badges but no explicit "no plan produced" message. Consider adding a friendly empty/failure note.
- `POST /api/recovery/plan` and `POST /api/transport/search` exist but the UI uses `/api/recovery/smartroute` and `/api/transport/compare` instead. They are not dead code (available for MCP/direct use) but are untested by the frontend.

---

## 5. Buttons and navigation audit

| Button / nav action | Location | Status |
|---|---|---|
| Home (nav) | Sidebar + mobile nav | **Works** — new default landing tab |
| Dashboard / Create Trip / Trip Details / SmartRoute / Recovery Center / AI Assistant / Budget / Group Trip / Settings | Sidebar + mobile nav | **Works** |
| "Plan My Trip" | Home hero | **Works** → Create Trip |
| "Explore SmartRoute" | Home hero | **Works** → SmartRoute search |
| "Search live transport" | Home search preview | **Works** — opens SmartRoute **and runs the live comparison** |
| SmartRoute Recovery / Live Search / Multi-Modal / Trip Mgmt / Budget / AI Assistant / Group Travel / Travel Documents cards | Home feature cards | **Works** — each navigates to its real page (Travel Documents → Trip Details, labelled "Limited") |
| "Create Your Trip" / "Go to Dashboard" | Home final CTA | **Works** |
| "Create Trip & View Itinerary" | Create Trip | **Works** (validates city selection first) |
| "Search & Compare Routes" | SmartRoute | **Works** (rejects free text) |
| "Search Train Catalog" / "Continue to Booking Website (IRCTC)" | SmartRoute | **Works** — opens IRCTC externally |
| "Simulate Disruption" | Dashboard / Trip Details | **Works** → Recovery Center |
| "Analyze Impact & Generate Recovery" | Recovery Center | **Works** (disabled when no segment) |
| "Approve & Apply" recovery | Recovery Plan widget | **Works** — requires explicit approval |
| "Reject" recovery | Recovery Plan widget | **Partially works** — clears the plan client-side; no server-side reject record |
| "View Pass" | Trip Documents | **Works** — read-only modal |
| Document **upload / download** | — | **Not implemented** |
| Group Trip invitation / share / send | Group Trip | **Partially works** — demo mode; "Share Itinerary" copies static text, no real invite delivery |
| Budget: add expense / set budget | Budget | **Works** |
| "Recovery Cost Impact Simulator" | Budget | **Partially works** — client-side estimate only |
| Settings save / reset | Settings | **Partially works** — localStorage only |

---

## 6. Test scenarios (matrix)

Legend: **LIVE / USER DATA / DEMO / TEST / CATALOG / NOT CONNECTED / PROVIDER UNAVAILABLE**

| ID | Feature | Input | Expected | Actual | Result | Data |
|---|---|---|---|---|---|---|
| T01 | Home render | GET `/` | All 7 sections render | All present, 0 console errors | PASS | — |
| T02 | Home nav | 10 nav items | Home first, all reachable | 10 items; Home default | PASS | — |
| T03 | Home search → live | Bengaluru → Goa | Opens SmartRoute, live results | LIVE PROVIDERS + options | PASS | LIVE |
| T04 | Home feature card | "Open Recovery Center" | Opens Recovery Center | Opened | PASS | — |
| T05 | Home final CTA | "Create Your Trip" | Opens Create Trip | Opened | PASS | — |
| T06 | Create trip valid | Bengaluru→Goa, future dates | Trip saved & shown | `trip-3b8c99e6`, 0 segments | PASS | USER DATA |
| T07 | Create trip invalid | No city selected | Rejected | Clear error | PASS | — |
| T08 | Autocomplete partial | `Beng` | Suggests Bengaluru | BLR/SBC shown | PASS | CATALOG |
| T09 | Autocomplete alias | `bangalore` | Resolves Bengaluru | PASS (UI + unit) | PASS | CATALOG |
| T10 | Autocomplete keyboard | ArrowDown+Enter | Selects suggestion | Chennai selected | PASS | CATALOG |
| T11 | Free-text rejection | `Nowhereville` | Rejected | Rejected | PASS | — |
| T12 | Trip with 0 segments | new trip | Empty itinerary | Honest empty state | PASS | USER DATA |
| T13 | Trip with 1 segment | add flight | 1 card + map | PASS | PASS | USER DATA |
| T14 | Trip switching | 2 trips | No segment mixing | Isolated | PASS | USER DATA |
| T15 | Refresh persistence | F5 on Trip Details | Data preserved | Preserved | PASS | USER DATA |
| T16 | Live search — BLR→Goa | date 2026-12-20 | Live options | 27 options (all LIVE) | PASS | LIVE |
| T17 | Live search — BLR→Surat | date 2026-12-20 | Honest unavailability | 6 options; SerpApi `PROVIDER_UNAVAILABLE` | PASS | PROVIDER UNAVAILABLE |
| T18 | Live search — Mumbai→Pune | date | Live options | 57 options | PASS | LIVE |
| T19 | Live search — Delhi→Ahmedabad | date | Live options | 32 options | PASS | LIVE |
| T20 | Live search — Chennai→Kochi | date | Live options | 28 options | PASS | LIVE |
| T21 | Live search invalid | free-text route | Rejected | Rejected | PASS | — |
| T22 | Recovery analyze | real trip + segment | Plan generated | 9/9 tools, 27 options | PASS | LIVE + USER DATA |
| T23 | Recovery approve | approve first option | Itinerary updated | Segment → live flight `6E6753`, `recovered` | PASS | LIVE |
| T24 | Recovery reject | reject | Trip unchanged | Trip unchanged | PASS | USER DATA |
| T25 | Recovery on demo trip | correct demo segment | Plan generated | Plan (15 options) | PASS | DEMO |
| T26 | Recovery provider errors | invalid segment id | Honest failure | Tool errors surfaced, no fake plan | PASS | — |
| T27 | AI assistant configured | "help me" | Gemini reply | 200 + reply, 18 tools discovered | PASS | LIVE |
| T28 | AI assistant tool calling | "cheapest BLR→Goa trains/flights" | Real tool call + answer | `compare_transport_options:success` + widget | PASS | LIVE |
| T29 | Assistant not configured | (before fix) | Honest error | 503 `GEMINI_NOT_CONFIGURED` | PASS (then fixed) | — |
| T30 | Hotels & Activities | real trip | NOT CONNECTED | No live data, no fake prices | PASS | NOT CONNECTED |
| T31 | Trip Documents | trip with leg | Pass visible | Read-only pass modal | PASS | USER DATA |
| T32 | Trip Documents upload | — | — | **Not implemented** | BLOCKED | — |
| T33 | Budget | add expense | Saved per trip | Saved | PASS | USER DATA |
| T34 | Settings | change & refresh | Persists locally | localStorage persists | PASS | USER DATA |
| T35 | Restart API | restart server | — | In-memory trips reset to 3 demo seeds | PASS (limitation documented) | DEMO |
| T36 | Build | `npm run build` | All workspaces compile | Exit 0 | PASS | — |
| T37 | Unit tests | `npm test` | All green | mcp-server+server+web all pass | PASS | — |
| T38 | Responsive layout | Home at 390 / 768 / 1440 px | No horizontal overflow, headline+CTA visible | No overflow; content renders at all widths | PASS | — |

No test used mock data to force a live test to pass. Live rows above were produced by real provider calls.

---

## 7. Remaining limitations

- **In-memory persistence (primary limitation).** Without `DATABASE_URL`, the API runs an in-memory store seeded with 3 demo trips. Restarting the server (or the `tsx watch` reload) **discards user trips**. This was observed directly (9 trips → 3 demo seeds after a reload). Durable demo requires PostgreSQL.
- **Two backend runtimes, two tool sets.** `apps/server` has its own in-process NitroStack runtime (e.g. `add_segment`, `search_transport`, `compare_routes`), while the **live** providers + recovery engine live in `apps/mcp-server` (e.g. `update_trip_itinerary`, `search_flights`, `search_trains`, `search_buses`, `compare_transport_options`, `rebuild_itinerary`). The server mirrors trips/itineraries into the live engine on a best-effort basis (mapped via `McpAgentService.callMcpTool`). A **demo/seed trip only recovers correctly when its segment ids match** the live engine's copy.
- **Indicator-only labels on some recovery output.** `RecoveryEngine.rebuildItinerary` and `McpAgentService.runSmartRouteRecovery` hardcode `isDemo:true` / "(DEMO DATA)" strings in their summaries even when the underlying alternatives are live. Alternatives themselves are real; the labels are conservative.
- **Indicative airfares.** SerpApi fares are estimates; Aviationstack provides no fares (`fareType: unavailable`).
- **No external booking.** TripPivot links out (e.g. IRCTC) and does not complete bookings.
- **Hotels & Activities not connected** — no providers; UI states this explicitly.
- **Trip Documents are view-only** — no upload/download.
- **Group Trip is demo-mode** — no real invitations or delivery.
- **Settings are localStorage-only** — not server-persisted (and correctly do not expose API config).
- **API auth is off** unless `API_AUTH_TOKEN` is set (appropriate for a local demo, not for public hosting).
- **No Playwright/E2E framework is configured.** Browser verification in this audit was performed with headless Chrome over CDP; the web workspace has no DOM test libraries, so unit tests are pure-logic by necessity. Responsive layout (390/768/1440 px) was verified manually via CDP, but is not yet an automated test.
- **Not yet covered by automated tests:** responsive layout, real-time recovery approval, and live provider error paths rely on the manual browser pass recorded above.

---

## 8. Demo readiness

**Rating: READY WITH LIMITATIONS.**

Why it is demo-ready:
- The headline flow — *live multi-modal search → disruption → SmartRoute recovery → user approval → updated itinerary* — is fully functional on real data and was executed successfully during this audit.
- The Gemini assistant is fixed and demonstrably calls real MCP tools and returns a live widget.
- The new Home page gives an immediate, honest product story and routes straight into real features.

Why not a full "READY":
- **Restarting the backend wipes user trips** (in-memory store). Run the demo against PostgreSQL, or avoid restarting the API mid-demo.
- Hotel/activity data and document uploads are absent (correctly labelled NOT CONNECTED / Limited).
- Airfares are indicative and there is no in-app booking.

**Demo-day guidance:** create the trip you will demo **during** the session (so it exists in memory), then trigger the disruption from the Recovery Center (or Dashboard "Simulate Disruption"). Prefer a route with strong live coverage (Bengaluru→Goa, Mumbai→Pune, Chennai→Kochi).

---

## 9. Recommended next actions

**1. Critical bugs — none outstanding.** BUG-1 (Gemini) is fixed; BUG-3 (segment leakage) was fixed earlier and re-verified.

**2. Demo blockers (do before presenting):**
- Configure `DATABASE_URL` (PostgreSQL) and run `npm run db:migrate && npm run db:seed` so trips survive restarts; otherwise do not restart the API during the demo.
- Confirm all four transport keys + `GEMINI_API_KEY` are present in the environment the demo runs against (the new root-`.env` fallback covers the server, but the keys must exist).
- Rehearse one full recovery on the exact trip you will show.

**3. Important improvements:**
- Add a clear "no recovery plan produced" empty state in the Recovery Center when the affected segment cannot be analysed.
- Make demo-trip segment ids deterministically mirrored to the live engine so demo-trip recovery is guaranteed.
- Add a lightweight E2E layer (Playwright) for the Home→search, create-trip, trip-switch, and recovery-approval flows.
- Replace the conservative hardcoded `isDemo`/DEMO-DATA labels in the recovery engine with real data-mode values derived from the underlying options.

**4. Optional enhancements:**
- Trip Documents upload/download.
- Real group invitations and per-trip comments persistence.
- Server-persisted user settings.
- Geographic tile map for the route map.
- Server-side "reject recovery" record for auditability.

---

## Appendix — What was changed in this audit

| File | Change |
|---|---|
| `apps/server/src/index.ts` | Load the repo-root `.env` as a fallback for any key the package `.env` leaves empty (fixes Gemini "not configured"). |
| `apps/web/src/pages/HomePage.tsx` | **New** professional Home page (hero, live search preview, SmartRoute flow, transport comparison, feature cards, data-transparency legend, final CTA). |
| `apps/web/src/App.tsx` | Added the `home` tab (default landing), `HomeSearchPrefill` wiring, and `onSearchLive`. |
| `apps/web/src/pages/SearchComparePage.tsx` | Support `prefill.auto` so the Home search preview runs the live comparison on arrival. |
| `apps/web/src/__tests__/homeSearchLogic.test.ts` | **New** — 12 tests for Indian city suggestions, alias/code matching, free-text rejection, and audit route resolution. |

**Verification at the end of the audit:** `npm run build` → exit 0. `npm test` → all workspaces green (mcp-server + server + web). Browser pass over the new Home page and its flows → 0 console errors.
