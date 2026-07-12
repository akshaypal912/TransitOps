# TransitOps — Smart Transport Operations Platform

An end-to-end transport operations platform: vehicle registry, driver management,
dispatching, maintenance, fuel & expense tracking, and analytics — with
role-based access control and enforced business rules.

Monorepo managed with npm workspaces.

## Structure

```
TransitOps/
├── frontend/            # Vite + React + TypeScript + Tailwind v4 + shadcn/ui + Recharts
├── backend/             # Express 5 + TypeScript REST API (JWT auth, RBAC)
└── packages/
    └── database/        # Prisma + PostgreSQL (shared @transitops/database) + seed
```

## Prerequisites

- Node.js >= 20
- A running PostgreSQL instance

## Setup

```bash
# 1. Install all workspace dependencies
npm install

# 2. Configure environment variables
cp backend/.env.example backend/.env
cp packages/database/.env.example packages/database/.env
# edit DATABASE_URL in both files to point at your PostgreSQL

# 3. Create tables and seed demo data
npm run db:migrate      # applies migrations
npm run db:seed         # loads demo users, vehicles, drivers, trips, etc.
```

## Development

```bash
npm run dev            # backend (:4000) + frontend (:5173) together
npm run dev:frontend   # http://localhost:5173
npm run dev:backend    # http://localhost:4000
```

The Vite dev server proxies `/api/*` to the backend, so the frontend talks to
the API with no CORS setup during development.

## Demo accounts

All demo users share the password **`password123`**:

| Email | Role |
| --- | --- |
| admin@transitops.dev | Admin (full access) |
| fleet@transitops.dev | Fleet Manager |
| driver@transitops.dev | Driver |
| safety@transitops.dev | Safety Officer |
| finance@transitops.dev | Financial Analyst |

## Features

- **Auth + RBAC** — JWT login; reads open to any authenticated user, writes gated per role.
- **Dashboard** — KPI cards (active/available/in-maintenance vehicles, active/pending trips,
  drivers on duty, fleet utilization %, expiring licenses) with charts and filters.
- **Vehicle Registry** — CRUD with search, filters, sorting; unique registration numbers.
- **Driver Management** — CRUD with license-expiry warnings and safety scores.
- **Trip Management** — draft → dispatched → completed / cancelled, with all mandatory
  business rules enforced (capacity, availability, license validity) and automatic
  vehicle/driver status transitions.
- **Maintenance** — opening a record moves the vehicle to In Shop; closing restores it.
- **Fuel & Expenses** — logging plus per-vehicle operational cost.
- **Reports & Analytics** — fuel efficiency, operational cost, and ROI per vehicle, with
  charts and CSV export.
- **Dark mode**, responsive layout.

## Useful scripts

| Script | Description |
| --- | --- |
| `npm run build` | Build database, backend, and frontend |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create/apply a dev migration |
| `npm run db:seed` | Reset & seed demo data |
| `npm run db:studio` | Open Prisma Studio |
