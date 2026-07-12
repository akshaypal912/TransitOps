# TransitOps — Smart Transport Operations Platform

A monorepo managed with npm workspaces.

## Structure

```
TransitOps/
├── frontend/            # Vite + React + TypeScript + Tailwind CSS
├── backend/             # Express + TypeScript API
└── packages/
    └── database/        # Prisma + PostgreSQL (shared @transitops/database)
```

## Prerequisites

- Node.js >= 20
- A running PostgreSQL instance

## Setup

```bash
# Install all workspace dependencies
npm install

# Configure environment variables
cp backend/.env.example backend/.env
cp packages/database/.env.example packages/database/.env
# edit DATABASE_URL in both to point at your PostgreSQL

# Generate the Prisma client and run the first migration
npm run db:generate
npm run db:migrate
```

## Development

```bash
npm run dev            # run backend + frontend together
npm run dev:frontend   # http://localhost:5173
npm run dev:backend    # http://localhost:4000
```

## Useful scripts

| Script | Description |
| --- | --- |
| `npm run build` | Build database, backend, and frontend |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create/apply a dev migration |
| `npm run db:studio` | Open Prisma Studio |
