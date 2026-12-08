# TripPivot SmartRoute — Deployment Guide

This guide covers production builds, database setup, health checks, and deploying both the **React frontend** and the **NitroStack MCP server**.

---

## 1. Production Build & Verification

Run from the repository root:

```bash
npm install
npm run build
npm test
```

Outputs:
- `packages/shared/dist/` — Compiled shared types & Zod schemas
- `apps/mcp-server/dist/` — Compiled NitroStack MCP server + `dist/widgets/out/*.html`
- `apps/server/dist/` — Compiled Express API + MCP client bridge
- `apps/web/dist/` — Production Vite static bundle

---

## 2. Database Setup & Migrations

Provision a PostgreSQL 16+ database and set `DATABASE_URL` in your production environment:

```bash
npm run db:migrate
npm run db:seed
```

---

## 3. Deploying the Frontend (`apps/web`)

Deploy `apps/web/dist` to any static host (Vercel, Netlify, Cloudflare Pages, or S3 + CloudFront):

1. **Build command**: `npm --workspace=apps/web run build`
2. **Output directory**: `apps/web/dist`
3. **Environment variable**: `VITE_API_BASE_URL=https://<your-api-domain>`
4. Ensure `CORS_ORIGIN` on `apps/server` includes your frontend origin (e.g., `https://trippivot.example.com`).

Alternatively, set `SERVE_STATIC_WEB=true` on `apps/server` to serve `apps/web/dist` and `/api/*` from a single Node service.

---

## 4. Deploying the NitroStack MCP Server (`apps/mcp-server`)

### Option A: NitroCloud / Hosted Container (HTTP + SSE)
1. **Build command**: `npm --workspace=packages/shared run build && npm --workspace=apps/mcp-server run build`
2. **Start command**: `MCP_TRANSPORT=http MCP_HOST=0.0.0.0 MCP_PORT=4001 node apps/mcp-server/dist/index.js`
3. **Endpoints**:
   - Streamable HTTP MCP: `https://<your-mcp-domain>/mcp`
   - Legacy SSE MCP: `https://<your-mcp-domain>/sse`
   - Health check resource: `health://checks`

### Option B: API + Embedded MCP Server (`apps/server`)
Deploy to Railway, Render, Fly.io, or Docker:
1. **Build command**: `npm run build`
2. **Start command**: `npm run start:server`
3. **Health check path**: `/healthz` or `/api/health`
4. **Authentication**: Set `API_AUTH_TOKEN` to require `Authorization: Bearer <token>` on `/api/*` routes (excluding `/api/health`).
5. **Error logging**: All uncaught rejections and Express errors emit structured JSON logs to `stderr`.
