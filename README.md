# Expense Approval Queue API

Express + PostgreSQL backend for the Expense Approval Queue app.

Companion frontend: [expense-approval-queue](https://github.com/WanCodes/expense-approval-queue)

## Features

- Create / read / update endpoints for expenses
- Approve / reject shortcuts (pending expenses only)
- Filter by status
- Search by employee name or merchant
- Seed data for local development

## Tech stack

- Node.js + Express + TypeScript
- PostgreSQL (`pg`)
- CORS enabled for the CRA frontend (`http://localhost:3000`)

## Prerequisites

- Node.js 18+
- PostgreSQL 16+ (Homebrew is fine on macOS)

## Setup

```bash
# Start Postgres (Homebrew)
brew services start postgresql@16

# Create the database once
createdb expense_approval_queue

# Install dependencies
npm install

# Copy env, apply schema, then seed (seed truncates expenses)
cp .env.example .env
npm run db:setup
```

`db:setup` runs versioned migrations (`node-pg-migrate`) + seed. Prefer `npm run db:migrate` when you only need schema changes. `db/schema.sql` is a readable snapshot of the desired schema; new changes belong in `migrations/`. Seed/setup refuse to truncate outside `development`/`test` unless you pass `--force` or set `ALLOW_DB_RESET=true`.

## Run

```bash
# Development (auto-reload)
npm run dev

# Production build
npm run build
npm start
```

API base URL: [http://localhost:4001](http://localhost:4001)

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start with `tsx watch` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled server |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:migrate:down` | Roll back the latest migration |
| `npm run db:migrate:create` | Create a new migration file |
| `npm run db:seed` | Truncate + seed expenses (dev/test, or `--force`) |
| `npm run db:setup` | Migrate + seed |
| `npm test` | Run API integration tests (resets `expenses`) |
| `npm run typecheck` | TypeScript check without emit |
| `npm run lint` | ESLint + TypeScript check (pre-commit gate) |
| `npm run precommit` | Lint/typecheck (used by Husky) |

Husky runs `npm run precommit` on every git commit and blocks the commit if ESLint or typechecking fails.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Liveness check (process up) |
| `GET` | `/ready` | Readiness check (database reachable) |
| `GET` | `/api/expenses` | List expenses (filter + pagination + sort) |
| `GET` | `/api/expenses/:id` | Get one expense |
| `POST` | `/api/expenses` | Create expense |
| `PATCH` | `/api/expenses/:id` | Update fields |
| `PATCH` | `/api/expenses/:id/approve` | Approve a **pending** expense (`409` if already decided) |
| `PATCH` | `/api/expenses/:id/reject` | Reject a **pending** expense (`409` if already decided) |

### List query params

| Param | Description |
|-------|-------------|
| `status` | `pending`, `approved`, `rejected`, or `all` |
| `search` | Case-insensitive substring match on `employee_name` or `merchant` (backed by `pg_trgm` GIN indexes) |
| `page` | 1-based page number (default `1`) |
| `pageSize` | Page size (default `10`, max `100`) |
| `sortBy` | `employee_name`, `amount`, `merchant`, `category`, `date`, or `status` (default `date`) |
| `sortDir` | `asc` or `desc` (default `desc`) |

Response shape:

```json
{
  "data": [],
  "page": 1,
  "pageSize": 10,
  "total": 120,
  "totalPages": 12,
  "sortBy": "date",
  "sortDir": "desc"
}
```

Examples:

```bash
curl 'http://localhost:4001/api/expenses?page=2&pageSize=25'
curl 'http://localhost:4001/api/expenses?status=pending&sortBy=amount&sortDir=asc'
curl 'http://localhost:4001/api/expenses?search=uber&page=1'
```

### Example create body

```json
{
  "amount": 19.5,
  "employee_name": "Alex Rivera",
  "merchant": "Uber",
  "category": "Travel",
  "date": "2026-01-28T09:15:00Z",
  "status": "pending"
}
```

## API contract

- **Resources:** create / read / update only. There is **no** `DELETE /api/expenses/:id`.
- **Expense fields:** `id`, `amount`, `employee_name`, `merchant`, `category`, `status`, `date`.
- **Money:** `amount` is a JSON **number** in British pounds (GBP), stored as `NUMERIC(12, 2)`. Values are non-negative and limited to two decimal places. String/minor-unit encodings are intentionally not used so the companion CRA client can keep using JS numbers.
- **Timestamps:** `date` is stored as `TIMESTAMPTZ` and exchanged as an ISO 8601 UTC string (e.g. `2026-01-28T09:15:00.000Z`).
- **Approve / reject:** only `pending` expenses can transition; already decided rows return `409` with `{ "error": "Expense is already <status>" }`.
- **Errors:** failed requests return `{ "error": "<message>" }` with `400`, `404`, `409`, `429`, or `500` as appropriate.
- **Correlation:** responses include `x-request-id` (echoed from the request when provided).

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4001` | HTTP port |
| `DATABASE_URL` | `postgresql://localhost:5432/expense_approval_queue` | Postgres connection string |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed frontend origin |
| `JSON_BODY_LIMIT` | `100kb` | Max JSON request body size |
| `MUTATION_RATE_LIMIT` | `100` | Max write requests per IP per 15 minutes |
| `LOG_LEVEL` | `info` (`silent` in test) | Pino log level |
| `ALLOW_DB_RESET` | unset | Set `true` to allow seed truncate outside development/test |

HTTP responses include an `x-request-id` header (accepted from the client when provided).
