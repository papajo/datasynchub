# DataSyncHub API

A real, running TypeScript backend for the duplicate-detection / master-data
flow you saw in the frontend prototype: ingest records → compute duplicate
clusters live → review & merge into a golden record → everything logged to
an audit trail.

This is scoped as a genuine starting point you can extend, not a mockup —
it has a layered architecture, input validation, centralized error handling,
and a tested matching engine.

## Quickstart

```bash
npm install
npm run build
npm run seed     # loads the same 14-record messy demo dataset from the frontend
npm run start    # or `npm run dev` for hot-reload during development
```

Server listens on `http://localhost:4000` (override with `PORT`).
Database file lives at `./data/datasynchub.db` (override with `DATASYNCHUB_DB_PATH`).

Run the matching-engine test suite any time with `npm test`.

## API

| Method | Path                     | Purpose                                                        |
|--------|--------------------------|------------------------------------------------------------------|
| GET    | `/api/health`            | Liveness check                                                   |
| GET    | `/api/records`           | List all raw records (active + merged)                           |
| POST   | `/api/records`           | Ingest new records: `{ records: [{source, name, email, phone, company}] }` |
| GET    | `/api/clusters?threshold=58` | Live-computed duplicate clusters at a given sensitivity (0–100) |
| POST   | `/api/clusters/merge`    | `{ recordIds: [...], fieldChoices?: {name, email, phone, company}, actor? }` → creates a golden record |
| POST   | `/api/clusters/dismiss`  | `{ recordIds: [...], actor? }` → remembers "not a duplicate" so it won't resurface |
| GET    | `/api/golden-records`    | List merged golden records                                       |
| GET    | `/api/audit?limit=100`   | Audit trail, newest first                                        |

Errors are always `{ "error": { "code": "...", "message": "..." } }` with an
appropriate HTTP status (400 validation, 404 not found, 409 conflict, 500
unexpected).

## Architecture

```
src/
  matching/engine.ts       pure functions: pairScore, nameSimilarity, computeClusters
  matching/engine.test.ts  unit tests (10), incl. the intentional borderline case
  services/                one file per concern — all SQL lives here, not in routes
  routes/                  thin Express routers; validate with zod, delegate to services
  middleware/               asyncHandler + centralized errorHandler
  db/                       schema.sql, connection.ts, seed.ts
  types/                    shared TS types + AppError
```

The matching engine has zero dependencies on Express or the database — it's
pure functions over plain objects, which is why it's unit-testable in
isolation and why it's the safest piece to swap out later (see below).

## Design choices worth knowing about

- **SQLite via better-sqlite3, not Postgres.** This keeps the project
  zero-config to run and download — no external database to stand up. The
  schema (`src/db/schema.sql`) was written to translate directly: swap
  `TEXT PRIMARY KEY` / `datetime('now')` for Postgres equivalents, point a
  `pg` or Prisma client at it, and the service layer (`src/services/*`) is
  the only code that touches SQL — routes and the matching engine don't
  change at all.
- **Merges always require an explicit call, never automatic.** Even a
  100%-confidence cluster sits there until someone (or an authorized
  automation) calls `/merge`. That mirrors how real MDM tools handle this
  for audit/compliance reasons.
- **Dismissals are remembered** (`dismissed_clusters` table) so a
  "not a duplicate" decision doesn't reappear on the next scan.
- **O(n²) pairwise comparison.** Fine for the low thousands of active
  records typical of an incremental pass. Documented in `engine.ts` — for
  bulk/first-run scans over hundreds of thousands of records, add blocking
  (group by normalized email domain or phone prefix before comparing).

## Extending this later

Things this intentionally does *not* do yet, since you mentioned wanting to
extend it:

- **Auth / multi-tenancy** — no auth middleware yet; every request is
  currently trusted. Add a bearer-token or session check in `app.ts` before
  the route mounts, and a `tenant_id` column on every table.
- **Real connector syncs** — `POST /api/records` is the ingestion point;
  a Shopify/Salesforce/Stripe/NetSuite sync job would call it on a schedule
  or via webhook instead of a human posting JSON.
- **Async/background dedup** — clusters are computed synchronously on
  request today. At larger record volumes, move `computeClusters` into a
  queued job (e.g. BullMQ) that writes results to a `cluster_candidates`
  table instead of recomputing on every GET.
- **Postgres migration** — see above; the service layer is the seam.
