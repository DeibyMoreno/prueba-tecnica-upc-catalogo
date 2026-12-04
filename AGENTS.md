# AGENTS.md

## What this repo is

Technical-test scaffold for a "Catálogo de Productos UPC". It is **not** a finished app: the API must still be built.

- Full requirements, user stories, and evaluation criteria are in `PruebaTecnica_Productos_UPC.pdf` (Spanish). Read it before implementing.
- `README.md` only explains how to start PostgreSQL; it does not describe the deliverable.
- If the PDF cannot be read as model input, extract it with `pdftotext -layout PruebaTecnica_Productos_UPC.pdf -`.

## Current state (important)

- `api/` is a working NestJS 12 + Prisma 7 API on port 3000.
- `web/` is a Next.js 16.5 app (pnpm, App Router, `src/`, Tailwind 4, ESLint) on port 3001.
- `docker compose up -d --build` builds `db`, `api` and `web`.
- `docker-compose (copy).yml` is stale: Postgres 18 plus a `web/` Next.js service that does not reflect this repo. Treat `docker-compose.yml` as the source of truth; do not edit the copy.
- `.env` **is versioned on purpose** (client requirement) so the evaluator can start everything without configuring anything. It holds demo credentials, not real secrets. Do not add real secrets.

## Commands

```bash
cp .env.example .env          # only if .env is missing
docker compose up -d db       # DB-only, works today
docker compose ps             # db should be healthy
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select 1"
docker compose --profile tools up -d   # Adminer at http://localhost:8080
docker compose down -v        # reset DB and volumes
```

Web (local or Docker):

```bash
cd web && pnpm install && pnpm dev   # http://localhost:3001
docker compose up -d --build web     # web + api + db
docker compose logs -f web
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

The `api` service is on port `3000`, built from `api/Dockerfile` (`node:22-alpine`, `npm install`), and started with:

```bash
npx prisma generate && npx prisma migrate deploy && npx prisma db seed && npm run dev
```

## Environment gotchas

- `.env`'s `DATABASE_URL` uses `localhost:5432` (host use). Inside the `api` container it must use `db:5432`; compose already overrides it.
- `JWT_SECRET` is the single source; compose publishes it to the web container as `NEXT_PUBLIC_JWT_SECRET`.
- `NEXT_PUBLIC_API_URL` must stay `http://localhost:3000` because the browser calls the API from the host, not from the container network.
- DB: PostgreSQL 16-alpine, database `productos_upc`, user `prueba`.

## Seed data is intentionally dirty

`data/productos.csv` (120 rows) is mounted **only into `db`** at `/data/productos.csv`; the `api` container does not see it unless you add a volume or copy it.

Do **not** "clean" the CSV in place. Handle these cases in the importer and preserve the raw values:

- Duplicate `Id` 2 and `Id` 50; duplicate UPC `731135748917`.
- Scientific notation UPC `4.24E+11`; invalid UPC `32871O122691` (letter O); whitespace-padded UPC ` 863794026546 `; leading-zero variants `010433218194` / `10433218194`.
- Missing description (Id 111), missing category (Id 113), missing subcategory (Id 114).
- Lowercase codes (`lac`, `lac-yog`); inconsistent category/subcategory (Id 112: `BEB` / `LAC-LEC`).
- Invalid dates (`2026-02-30`, `15/03/2026 10:00`); `UpdatedDate` before `DateAdded` (Id 117).
- Malformed unquoted comma row (Id 118) that shifts all following columns.
- Quoted fields containing commas/quotes (Ids 109, 110).

## Conventions and tooling

- API: npm scripts in `api/package.json` (`dev`, `build`, `lint`, `test`, `test:e2e`, `load:csv`).
- Web: pnpm scripts in `web/package.json` (`dev`, `build`, `start`, `lint`). Next.js dev runs on 3001.
- `next.config.ts` loads the root `.env` for local runs and derives `NEXT_PUBLIC_JWT_SECRET` from `JWT_SECRET`; in Docker, compose injects the variables.
- Keep the verified README database workflow intact.

## Plan step workflow (required)

When executing a plan, after finishing each step:

1. Verify the result before marking the step complete: run the repo's verification commands (tests, lint, typecheck, or the equivalent available) and show the evidence. If it fails, do not move to the next step.
2. Stage only the files modified or created by that step (`git add`). Do not mix files unrelated to the step.
3. Suggest the commit message in Conventional Commits format (`type(scope): description`), e.g. `feat(api): add UPC importer`.
4. Do not run `git commit` unless the user explicitly asks for it.
