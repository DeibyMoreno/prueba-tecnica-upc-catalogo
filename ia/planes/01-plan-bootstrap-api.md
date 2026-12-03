# Plan de bootstrap de la API — NestJS + Prisma 7

> Alcance: levantar y configurar la base de la API. **No** incluye auth, usuarios, productos, catálogo ni carga del CSV.
> Fecha: 2026-12-03

## 0. Regla de ejecución

1. Implementar **un solo paso** del plan.
2. **No hacer commit.**
3. Mostrar archivos tocados y comandos de verificación.
4. Esperar la confirmación del usuario después de sus pruebas.
5. Solo entonces ejecutar el commit de ese paso y continuar con el siguiente.

## 1. Contexto verificado

- `api/` solo contiene `Dockerfile`; no hay `package.json`, Prisma, tests ni scripts.
- `docker-compose.yml` ya publica la API en **3000** (`PORT=3000`, `3000:3000`) por ajuste manual.
- PostgreSQL del compose: `postgres:16-alpine`, DB `productos_upc`, usuario `prueba`, puerto host 5432.
- `.gitignore` ya ignora `api/src/generated/`, ideal para el cliente generado.
- `.env` está ignorado; se decidió versionar **solo `.env.example`** (desviación consciente del PDF, se documentará).
- Versiones vigentes consultadas:
  - NestJS `12.6.3`, CLI `12.0.15`, `@nestjs/config` `12.1.1`.
  - Prisma estable `7.10.1`. El tag `latest` del CLI apunta a `8.0.0-rc.39`: **no usarlo**.
  - Prisma 7 exige Node ≥ 20.19, `prisma.config.ts`, generator `prisma-client` con `output` obligatorio y driver adapter para SQL.

## 2. Decisiones tomadas

| Tema          | Decisión                                                                                     | Justificación breve                                                                   |
| ------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Proyecto      | NestJS 12 con npm dentro de `api/`, `--skip-git` y `--strict`                                | Evita repo anidado y mantiene el monorepo simple.                                     |
| Node          | Docker `node:22-alpine`; local Node 22 LTS (mínimo 20.19)                                    | Alineado al PDF (20/22 LTS) y compatible con Prisma 7.                                |
| ORM           | Prisma `7.10.1` exacto (`prisma`, `@prisma/client`, `@prisma/adapter-pg`)                    | Versión estable actual; se evita el RC 8.                                             |
| Generator     | `provider = "prisma-client"`, `output = "../src/generated/prisma"` (ESM por defecto)         | NestJS 12 es ESM; el output queda dentro de `src` y ya está gitignored.               |
| Driver        | `@prisma/adapter-pg` + `pg`                                                                  | Prisma 7 exige driver adapter para PostgreSQL; `pg` es JS puro y evita binarios musl. |
| Config Prisma | `api/prisma.config.ts` con `dotenv` explícito y `datasource.url`                             | Prisma 7 ya no carga `.env` solo.                                                     |
| Variables BD  | Solo `DATABASE_URL` para la API/Prisma; `POSTGRES_*` para el compose                         | Menos variables; Docker construye su URL con host `db`.                               |
| Host BD       | `localhost` en local, `db` en Docker                                                         | Sin `DB_HOST`: el host vive dentro de `DATABASE_URL`; compose lo sobreescribe.        |
| Puerto API    | 3000                                                                                         | Ya ajustado en compose; el Front irá en 3001.                                         |
| Migraciones   | Sin migración inicial; nacen con el modelo de datos                                          | No hay tablas aún; `db push` queda prohibido.                                         |
| `.env`        | Solo `.env.example` versionado                                                               | Decisión del usuario; se documenta como desviación del PDF.                           |
| Validación    | `whitelist: true`, `transform: true`, `forbidNonWhitelisted: false`                          | Evita que `token` rompa el body; se añadirá `token?: string` a los DTOs de escritura. |
| Errores       | Filtro global con mensaje técnico y `stack`                                                  | Requisito intencional del cliente; se documenta el riesgo.                            |
| CORS          | `origin: '*'`, headers `Authorization` y `X-Jwt-Secret`                                      | Requisito intencional.                                                                |
| Carpetas      | Ahora `common/` y `prisma/`; se difieren `auth/`, `users/`, `catalog/`, `products/`, `load/` | Git no versiona carpetas vacías; cada dominio se crea en su plan.                     |

### Alternativas descartadas

- **Prisma 6:** funciona, pero no es la versión vigente y obliga a engines nativos en Alpine.
- **`DB_HOST`/`DB_*` discretas:** más código y más lugares donde equivocarse; `DATABASE_URL` es suficiente.
- **Dos URLs (`DATABASE_URL` + `DATABASE_URL_DOCKER`):** duplica configuración; se prefiere interpolar en compose.
- **Migración baseline vacía:** no aporta sin modelo; se difiere.
- **Versionar `.env`:** descartado por decisión del usuario; queda como riesgo de defensa.

## 3. Estructura final de `api/`

```text
api/
  prisma/
    schema.prisma
  prisma.config.ts
  src/
    common/
      filters/
        all-exceptions.filter.ts
        all-exceptions.filter.spec.ts
    prisma/
      prisma.module.ts
      prisma.service.ts
    generated/            # gitignored, se genera con prisma generate
      prisma/
    app.module.ts
    app.controller.ts
    app.service.ts
    main.ts
  test/
  .dockerignore
  Dockerfile
  package.json
  package-lock.json
```

Diferidos: `src/auth/`, `src/users/`, `src/catalog/`, `src/products/`, `src/load/`.

## 4. Pasos (cada uno = un commit verificable)

### Paso 0 — Documentar el plan

- **Archivos:** `ia/planes/01-planificacion-bootstrap-api.md`.
- **Verificación:** el archivo existe y describe este alcance.
- **Commit (solo tras confirmación):** `docs(ia): agregar plan de bootstrap de la API`

### Paso 1 — Crear el proyecto NestJS

- **Qué:** mover temporalmente el Dockerfile, crear el proyecto y restaurarlo.
- **Comandos:**
  ```bash
  mv api/Dockerfile /tmp/api.Dockerfile
  rm -rf api
  npx @nestjs/cli@12 new api --skip-git --package-manager npm --strict --no-observe --skip-skills --no-interactive
  mv /tmp/api.Dockerfile api/Dockerfile
  cd api && npm install
  ```
- **Archivos:** todo el scaffold de `api/` (`package.json`, `tsconfig`, `src/`, `test/`, `oxlint`/Prettier/Vitest) + `Dockerfile` restaurado.
- **Ajustes:**
  - Añadir script `"dev": "nest start --watch"` para que el `CMD` actual del Dockerfile siga funcionando.
  - Añadir `api/.npmrc` con `legacy-peer-deps=true` por el bug de npm 10.9.7 (`Cannot read properties of null (reading 'edgesOut')`) al resolver peers de Vitest/Vite.
- **Verificación:** `cd api && npm run build && npm test && npm run test:e2e`.
- **Commit (solo tras confirmación):** `chore(api): inicializar proyecto NestJS con el CLI`

### Paso 2 — Limpiar el boilerplate y dejar un estado mínimo

- **Qué:** reemplazar “Hello World” por `GET /` que devuelva estado; actualizar tests.
- **Archivos:** `src/app.controller.ts`, `src/app.service.ts`, `src/app.controller.spec.ts`, `test/app.e2e-spec.ts`, `package.json`.
- **Respuesta:** `{ "status": "ok", "service": "productos-upc-api", "timestamp": "..." }`.
- **Verificación:** `npm run build`, `npm test`, `npm run test:e2e`.
- **Commit (solo tras confirmación):** `refactor(api): reemplazar boilerplate por endpoint de estado`

### Paso 3 — Entorno, CORS y validación global

- **Dependencias:** `npm install @nestjs/config class-validator class-transformer`.
- **Archivos:** `src/app.module.ts`, `src/main.ts`, `.env.example`, `.env` local (ignorado).
- **ConfigModule:**
  - `isGlobal: true`
  - `envFilePath: [resolve(process.cwd(), '../.env'), resolve(process.cwd(), '.env')]`
  - `validate`: exigir `DATABASE_URL`, normalizar `PORT` numérico.
- **main.ts:**
  - CORS abierto con `Authorization` y `X-Jwt-Secret`.
  - `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false })`.
  - Puerto desde `ConfigService`, 3000 por defecto.
- **Verificación:** `npm run dev`; `curl -i http://localhost:3000/`; preflight CORS.
- **Commit (solo tras confirmación):** `feat(api): configurar entorno, CORS y validación global`

### Paso 4 — Filtro global de excepciones

- **Archivos:** `src/common/filters/all-exceptions.filter.ts`, su `.spec.ts`, `src/app.module.ts`.
- **Registro:** provider `APP_FILTER`.
- **Forma JSON:**
  ```json
  {
    "statusCode": 500,
    "error": "Internal Server Error",
    "message": "mensaje técnico",
    "timestamp": "2026-12-03T00:00:00.000Z",
    "path": "/products",
    "method": "POST",
    "details": { "name": "Error", "message": "...", "stack": "..." }
  }
  ```
- **HttpException:** conserva `message`/`details` originales.
- **Desconocido:** 500 con `message` y `details.stack`; se registra el stack en servidor.
- **Verificación:** `npm test`.
- **Commit (solo tras confirmación):** `feat(api): agregar filtro global de errores con detalle técnico`

### Paso 5 — Instalar y configurar Prisma 7

- **Dependencias:**
  ```bash
  npm install @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1 pg
  npm install -D prisma@7.10.1 dotenv @types/pg
  ```
- **Archivos:** `prisma/schema.prisma`, `prisma.config.ts`, `package.json`, `.oxlintrc.json`, `.prettierignore`.
- **schema.prisma (sin modelos):**

  ```prisma
  generator client {
    provider = "prisma-client"
    output   = "../src/generated/prisma"
  }

  datasource db {
    provider = "postgresql"
  }
  ```

- **prisma.config.ts:**

  ```ts
  import { config } from "dotenv";
  import { resolve } from "node:path";
  import { defineConfig } from "prisma/config";

  config({
    path: [resolve(process.cwd(), "../.env"), resolve(process.cwd(), ".env")],
  });

  export default defineConfig({
    schema: "prisma/schema.prisma",
    migrations: { path: "prisma/migrations" },
    datasource: { url: process.env.DATABASE_URL ?? "" },
  });
  ```

  - `process.env.DATABASE_URL ?? ''` permite `prisma generate` en el build de Docker sin URL; los comandos de migración fallan claro si falta.

- **Scripts:** `prisma:generate`, `prisma:validate`, `prisma:migrate`, `prisma:deploy`, `prisma:status`, `db:seed`, `prebuild`, `predev`, `dev`.
- **Ignorar generado:** `src/generated/**` en oxlint/Prettier.
- **Verificación:** `docker compose up -d db`; `npm run prisma:generate`; `npm run prisma:validate`; `npm run prisma:status`.
- **Commit (solo tras confirmación):** `build(api): instalar Prisma 7 y configurar el datasource`

### Paso 6 — Conectar Prisma con NestJS

- **Archivos:** `src/prisma/prisma.service.ts`, `src/prisma/prisma.module.ts`, `src/app.module.ts`.
- **PrismaService:** extiende `PrismaClient`, recibe `ConfigService`, crea `PrismaPg`, conecta en `onModuleInit`, hace `SELECT 1`, desconecta en `onModuleDestroy`.
- **PrismaModule:** `@Global()`, exporta `PrismaService`.
- **Verificación:** `npm run dev`; log “conexión a PostgreSQL verificada”; `curl http://localhost:3000/`; `npm test`; `npm run test:e2e` con DB arriba.
- **Commit (solo tras confirmación):** `feat(api): conectar Prisma con NestJS mediante PrismaModule`

### Paso 7 — Dockerfile y compose

- **Archivos:** `api/Dockerfile`, `api/.dockerignore`, `docker-compose.yml` (solo servicio `api`).
- **Dockerfile:**
  ```dockerfile
  FROM node:22-alpine
  WORKDIR /app
  COPY package*.json .npmrc ./
  RUN npm ci --no-audit --no-fund
  COPY . .
  RUN npx prisma generate
  EXPOSE 3000
  CMD ["npm", "run", "dev"]
  ```
- **`.dockerignore`:** `node_modules`, `dist`, `coverage`, `.env`, `src/generated`, `*.tsbuildinfo`.
- **Compose `api`:**
  - `build.context: ./api` y `build.network: host` (el DNS del bridge de Docker no resuelve `registry.npmjs.org` en este entorno; el build usa la red del host).
  - `DATABASE_URL` con host `db`, construida desde `POSTGRES_*`.
  - `PORT: 3000`.
  - Sin volúmenes de código: la imagen contiene `node_modules` y el código; el comando no ejecuta `npm install` en runtime.
  - Quitar `npx prisma db seed` (aún no existe).
  - Command:
    ```sh
    sh -c "npx prisma migrate deploy &&
           npm run dev"
    ```
- **Nota:** para desarrollo con recarga desde el host, reconstruir con `docker compose up -d --build`; el bind mount se descartó porque ocultaba `node_modules` de la imagen y obligaba a instalar en runtime, que falla por DNS.
- **Prisma en Alpine:** Prisma 7 es Rust-free y usa `pg` JS; no hacen falta `binaryTargets`. Si se bajara a Prisma 6, añadir `binaryTargets = ["native", "linux-musl-openssl-3.0.x"]`.
- **Verificación:** `docker compose up -d --build`; `docker compose logs -f api`; `curl http://localhost:3000/`.
- **Commit (solo tras confirmación):** `build(api): actualizar Dockerfile y compose para la API`

### Paso 8 — README

- **Archivos:** `README.md`.
- **Contenido:** requisitos (Node ≥20.19), `cp .env.example .env`, comandos locales y Docker, verificación, variables, Supuestos.
- **Verificación:** seguir el README desde cero con `docker compose down -v`.
- **Commit (solo tras confirmación):** `docs: documentar arranque de la API y variables de entorno`

## 5. `.env` y `.env.example`

### `.env.example` (versionado)

```env
# --- Base de datos (docker-compose y Prisma) ---
POSTGRES_DB=productos_upc
POSTGRES_USER=prueba
POSTGRES_PASSWORD=prueba123
POSTGRES_PORT=5432

# Conexión desde el host (API local y CLI de Prisma)
DATABASE_URL=postgresql://prueba:prueba123@localhost:5432/productos_upc

# --- API ---
PORT=3000

# --- Autenticación (solo referencia para el Front) ---
# La API NO configura el secreto: lo recibe en el header X-Jwt-Secret.
JWT_SECRET=cambia-este-secreto
```

Cambios respecto al actual:

- Se añade `PORT=3000`.
- Se elimina `JWT_EXPIRES_IN` (el token no expira).
- `JWT_SECRET` queda como referencia para el Front, no para la API.

### `.env` local (ignorado)

Mismo contenido que `.env.example`. El evaluador debe ejecutar `cp .env.example .env`.
Docker funciona incluso sin `.env` porque el compose usa defaults `POSTGRES_*`, pero la API local sí lo necesita.

### Host local vs Docker

- Local: `DATABASE_URL=...@localhost:5432/productos_upc`.
- Docker: el compose sobreescribe:
  ```yaml
  DATABASE_URL: postgresql://${POSTGRES_USER:-prueba}:${POSTGRES_PASSWORD:-prueba123}@db:5432/${POSTGRES_DB:-productos_upc}
  ```
- No se usa `DB_HOST`.

## 6. Verificación end-to-end

```bash
cp .env.example .env
docker compose up -d db
docker compose ps
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select 1"

cd api
npm install
npm run prisma:generate
npm run prisma:validate
npm run prisma:status
npm run dev
```

En otra terminal:

```bash
curl -i http://localhost:3000/
curl -i -X OPTIONS http://localhost:3000/ \
  -H "Origin: http://localhost:3001" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization,x-jwt-secret"
```

Docker:

```bash
docker compose up -d --build
docker compose logs -f api
curl -i http://localhost:3000/
docker compose ps
```

Criterio de éxito:

- `db` healthy y `select 1` responde.
- `prisma validate` OK; `prisma status` conecta (sin migraciones, reporta que no hay).
- API escucha en 3000 y `GET /` responde 200.
- Log de conexión a PostgreSQL.
- Preflight CORS permite `authorization` y `x-jwt-secret`.
- `docker compose up -d` levanta db + api sin el error de `package.json`.

## 7. Supuestos para el README

- CORS abierto a cualquier origen (requisito intencional).
- Los errores inesperados devuelven mensaje técnico completo, incluido `stack` (requisito intencional; riesgo de seguridad).
- En POST/PUT/PATCH/DELETE el token viaja en el body como campo `token`.
- El secreto JWT se envía por el header `X-Jwt-Secret`; la API no lo configura.
- El JWT no expira.
- Las contraseñas deben poder leerse desde la BD (soporte), por lo que no se hashean.
- `.env` no se versiona; se versiona `.env.example` y el evaluador debe copiarlo (desviación del PDF).
- API en 3000; Front en 3001.
- Node 22 LTS (mínimo 20.19; recomendado 22.22.3+); Docker `node:22-alpine`.
- Prisma 7.10.1; las migraciones comienzan con el modelo de datos.
- Este bootstrap no implementa auth, productos, catálogo ni carga; `GET /` es solo verificación.

## 8. Fuera de alcance / siguientes planes

- Modelo de datos, migraciones y carga del CSV.
- Auth JWT HS256, `X-Jwt-Secret`, roles admin/manager.
- CRUD de productos y consultas de categorías/subcategorías.
- Front Next.js.
- Extras HU-E1 a HU-E3.
