# Yasta — SmartRoute

### When one route fails, find another way.

Yasta SmartRoute is an intelligent travel recovery platform designed to help travelers recover from transport disruptions. When a train, bus, or flight is delayed or unavailable, Yasta helps users explore alternative routes, compare travel options, and rebuild their itinerary with human approval.

Built for the NitroStack hackathon, Yasta uses the Model Context Protocol (MCP) to connect travel planning workflows with tools and services that can search, analyze, and recover disrupted journeys.

<p align="center">

[![Live Demo](https://img.shields.io/badge/▶️_Live_Demo-Visit_Yasta-0F766E?style=for-the-badge)](https://yatra-6b18fe40-ghetiyas-org-aebdaa37.app.nitrocloud.ai/sse)

[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/maitrikghetiya-png/trip)

[![NitroStack Team](https://img.shields.io/badge/NitroStack-Team-6366F1?style=for-the-badge)](https://cloud.nitrostack.ai/home/settings/6b0fb741d0155887aebdaa3d/access)

</p>

---

## Homepage

<p align="center">
  <img src="docs/images/yasta-homepage.webp" alt="Yasta SmartRoute homepage" width="100%">
</p>

*Yasta SmartRoute — Homepage*

---

## The Problem

Travel disruptions can turn a planned journey into a stressful experience.

A delayed train, cancelled flight, or missed connection can leave travelers searching across multiple websites and apps to find a workable alternative.

Travelers often need to:

- Search different transport providers separately.
- Compare departure times, prices, and journey duration.
- Rebuild their itinerary manually.
- Coordinate changes with other travelers.
- Decide whether an alternative route is actually practical.

The information is fragmented, and making a decision quickly can be difficult.

## The Solution

Yasta SmartRoute brings travel recovery into one workflow.

Instead of starting the journey plan from scratch, users can:

1. Select a trip affected by a disruption.
2. Analyze the impact on the existing itinerary.
3. Search for alternative transport options.
4. Compare recovery plans.
5. Vote on alternatives when traveling as a group.
6. Approve a recovery plan before applying itinerary changes.

Yasta focuses on **recovering a journey**, not simply searching for a ticket.

---

## Key Features

### SmartRoute Recovery

Analyze a disrupted journey and generate alternative recovery plans.

### Multimodal Transport Search

Search supported transport providers and compare available travel options.

### Itinerary Management

Create and manage trip information, itinerary details, and recovery plans.

### Human Approval

Users review recovery options and approve changes before applying them.

### Group Travel

Support collaborative recovery decisions through voting on recovery options.

### Travel Budget

Track expenses, review trip costs, and calculate remaining budget.

### MCP-Powered Tools

Use MCP tools to expose travel planning and recovery capabilities through a structured tool interface.

### PostgreSQL Persistence

Store supported application data in PostgreSQL so trips and approved itineraries can persist across API restarts.

---

## How SmartRoute Works

```mermaid
flowchart TD
    A[Traveler creates a trip] --> B[Trip itinerary]
    B --> C[Transport disruption]
    C --> D[SmartRoute analyzes impact]
    D --> E[Search alternative transport]
    E --> F[Generate recovery options]
    F --> G[Compare routes]
    G --> H{Traveler approval}
    H -->|Approve| I[Apply recovery plan]
    H -->|Reject| J[Review other options]
    J --> G
    I --> K[Updated itinerary]
```

The traveler remains in control of the final decision.

---

## System Architecture

```mermaid
flowchart TB
    User[Traveler]

    subgraph Frontend
        Web[Yasta Web Application]
        UI[Trip Dashboard and SmartRoute UI]
    end

    subgraph Backend
        API[Application API]
        Engine[SmartRoute Recovery Engine]
        Transport[Transport Provider Integrations]
        MCP[MCP Server]
    end

    subgraph Data
        DB[(PostgreSQL)]
    end

    subgraph External
        Providers[Transport Data Providers]
        NitroStack[NitroStack MCP Infrastructure]
    end

    User --> Web
    Web --> UI
    UI --> API
    API --> Engine
    Engine --> Transport
    Transport --> Providers
    API --> DB
    MCP --> Engine
    MCP --> Transport
    MCP --> NitroStack
```

*This diagram represents the logical project architecture. Confirm deployment-specific connections and NitroStack integration details against the deployed configuration.*

---

## MCP Integration

Yasta uses the Model Context Protocol to expose structured travel capabilities to MCP-compatible clients.

MCP is useful for Yasta because travel recovery requires multiple steps and coordinated tools:

- Retrieve trip information.
- Analyze disruption impact.
- Search transport alternatives.
- Compare recovery options.
- Prepare itinerary updates.
- Apply approved changes.

The MCP layer makes these capabilities available through a structured tool interface instead of relying only on manual interaction with the web application.

### MCP Workflow

```mermaid
sequenceDiagram
    participant User
    participant Yasta as Yasta Application
    participant MCP as MCP Server
    participant Tools as SmartRoute Tools
    participant DB as PostgreSQL
    participant Provider as Transport Providers

    User->>Yasta: Request journey recovery
    Yasta->>MCP: Invoke recovery capability
    MCP->>Tools: Analyze trip
    Tools->>DB: Retrieve trip and itinerary
    DB-->>Tools: Trip data
    Tools->>Provider: Search alternatives
    Provider-->>Tools: Transport options
    Tools-->>MCP: Recovery plans
    MCP-->>Yasta: Return options
    Yasta-->>User: Display alternatives
    User->>Yasta: Approve selected plan
    Yasta->>MCP: Apply approved recovery
    MCP->>Tools: Update itinerary
    Tools->>DB: Persist approved changes
    DB-->>Tools: Confirmation
    Tools-->>Yasta: Updated itinerary
```

### NitroStack

The project is designed for the NitroStack hackathon, with NitroStack used for the core MCP server implementation.

The final deployment should clearly demonstrate:

- The NitroStack-based MCP server.
- The MCP tools exposed by the project.
- The MCP request and response workflow.
- Any MCP Apps, widgets, or other capabilities used in the implementation.
- The deployed MCP endpoint and a working demo.

**NitroStack implementation details:** Update this section with the exact NitroStack package names, server entry point, deployment URL, and tool list from the actual source code and deployed configuration.

---

## Technology Stack

The project includes the following technologies. Verify exact versions in the package manifests before publishing.

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript |
| Build tooling | Vite |
| Backend | Node.js, TypeScript |
| API | Application REST API |
| MCP | Model Context Protocol |
| MCP infrastructure | NitroStack |
| Database | PostgreSQL |
| Testing | Vitest, Playwright |
| Deployment | Configured application hosting |

---

## Project Structure

```text
trippivot-smartroute/
├── apps/
│   ├── web/
│   │   └── Frontend application
│   ├── server/
│   │   ├── src/
│   │   │   ├── api/
│   │   │   ├── db/
│   │   │   └── ...
│   │   └── ...
│   └── mcp-server/
│       └── MCP server implementation
├── docs/
│   ├── HACKATHON_DEMO.md
│   └── images/
│       └── yasta-homepage.webp
├── scripts/
├── tests/
├── package.json
├── README.md
└── ...
```

*The directory tree is illustrative. Keep it aligned with the actual repository structure.*

---

## Getting Started

### Prerequisites

- Node.js version supported by the project
- npm
- PostgreSQL
- Git

### 1. Clone the repository

```bash
git clone https://github.com/maitrikghetiya-png/trip.git
cd trip
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a root `.env` file using the project's example:

```bash
cp .env.example .env
```

Configure the required values in `.env`, including the PostgreSQL connection string and any provider API keys needed for live transport search.

Do not commit `.env` or expose API keys in frontend code.

### 4. Configure PostgreSQL

Create a PostgreSQL database and configure the appropriate database connection variable in `.env`.

Run the project's documented database migration or initialization command.

### 5. Start the development server

```bash
npm run dev
```

Use the URLs printed by the development server to access the frontend and API.

### 6. Build the project

```bash
npm run build
```

### 7. Run tests

```bash
npm test
```

---

## Environment Variables

Use `.env.example` as the source of truth for the exact environment variable names.

Typical configuration categories include:

| Configuration | Purpose |
|---|---|
| Database URL | PostgreSQL connection |
| API port | Backend server port |
| Transport provider keys | Live transport search |
| MCP configuration | MCP server transport and deployment |
| Frontend API URL | Frontend-to-backend communication |

Never publish real credentials or production secrets in this README.

---

## Transport Provider Integrations

Yasta can use configured transport data providers to search for alternative journeys.

Provider availability depends on valid credentials, API access, and the provider's supported routes.

Some providers may be unavailable when their API key is not configured.

The application should clearly distinguish between:

- Live provider results.
- Demo or sample data.
- Providers that are not configured.
- Providers that are unavailable.

Yasta does not claim that every transport route in India is currently searchable. Coverage depends on the connected providers and their data.

---

## Database and Persistence

Yasta uses PostgreSQL for persistent application data.

Supported persistent data includes trip and itinerary information used by the application.

Persistence is important for SmartRoute because recovery plans should be associated with the correct trip, and approved itinerary changes should remain available after the API restarts.

---

## Demo

A suggested hackathon demonstration:

### 1. Introduce the problem

Explain how a transport disruption can break a travel itinerary.

### 2. Show the Yasta dashboard

Create or open a trip.

### 3. Trigger SmartRoute recovery

Select a disrupted journey and request alternatives.

### 4. Compare recovery options

Show the available transport alternatives and explain the trade-offs.

### 5. Demonstrate MCP

Show how the MCP server exposes travel recovery capabilities and how the tools are invoked.

### 6. Approve a recovery plan

Select a recovery option and apply it after approval.

### 7. Show persistence

Refresh or restart the API and demonstrate that persisted trip information remains available.

---

## Current Limitations

Yasta is an evolving hackathon project.

Depending on the current deployment and provider configuration:

- Some transport providers may require API keys.
- Flight search may be unavailable until the flight provider is configured.
- Hotel and activity integrations may not be connected.
- Some trip-level editing or sharing features may be limited.
- Some collaboration features may be in demo mode.
- Transport coverage depends on the connected data providers.

The application should clearly communicate unavailable features rather than presenting them as live functionality.

---

## Security

- Keep API keys and database credentials in environment variables.
- Do not commit `.env` files.
- Do not expose provider secrets in frontend bundles.
- Validate API inputs.
- Use appropriate authentication and authorization for production.
- Require user approval before applying itinerary changes.
- Avoid logging sensitive credentials or personal travel data.

---

## Roadmap

Potential future improvements:

- Broader train, bus, and flight coverage.
- More live transport provider integrations.
- Flight disruption monitoring.
- Hotel and activity alternatives.
- Advanced group travel coordination.
- Improved itinerary sharing.
- Notifications for travel disruptions.
- More complete offline and mobile support.

---

## Why MCP?

Travel recovery is not a single search.

It requires several connected operations: understanding the existing trip, analyzing the disruption, searching alternatives, comparing options, and applying a selected plan.

MCP provides a structured way to expose these capabilities as tools that can be composed into a useful workflow.

Yasta demonstrates how MCP can support a practical, user-controlled travel recovery experience.

---

## Hackathon Submission

**Project:** Yasta — SmartRoute

**Tagline:** When one route fails, find another way.

**Repository:**  
https://github.com/maitrikghetiya-png/trip

**Live Demo:**  
YOUR_LIVE_DEMO_URL

**NitroStack Team / Hackathon:**  
YOUR_NITROSTACK_TEAM_URL

---

## License

Add the project's actual license here. If no license has been selected, do not claim that the project is open source under a specific license.nd web
- `npm run mcp` — Run the standalone NitroStack MCP `stdio` server
