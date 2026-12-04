# Plan de bootstrap web — Next.js 16 + Docker

> **Alcance:** crear `web/` con Next.js, limpiar el boilerplate, fijar el puerto 3001, agregar Dockerfile, servicio `web` en Compose y centralizar variables. **No** incluye login, cliente de API, layout ni pantallas de productos.
> **Fecha:** 2026-12-03
> **Spec:** `ia/prompts/08-planificacion-bootstrap-web.md`
> **Depende de:** `ia/planes/enunciado.md`, `AGENTS.md`, `.env`, `.env.example`, `.gitignore`, `docker-compose.yml`, `README.md`
> **Nota:** `ia/planes/07-contrato-api.md` no existe; se usó el contrato documentado en `README.md`.

## 0. Regla de ejecución

1. Implementar **un solo paso**.
2. Verificar antes de continuar; si falla, no avanzar.
3. Mostrar archivos tocados y evidencia.
4. Preparar `git add` solo de los archivos del paso.
5. **No ejecutar `git commit`** hasta que el usuario lo pida; solo sugerir el mensaje.
6. Cada paso debe dejar el proyecto arrancando.

---

## 1. Contexto verificado

- `web/` existe y está **vacío**; `api/` ya está construida y funciona en 3000.
- `docker-compose.yml` actual **no tiene servicio `web`**; solo `db`, `adminer` y `api`. El fragmento del prompt está desactualizado.
- `.env` está ignorado por `.gitignore` y el README dice que no se versiona. El usuario decidió **versionarlo** por requisito del enunciado.
- `.env` usa `JWT_SECRET=cambia-este-secreto`; no existen `NEXT_PUBLIC_API_URL` ni `NEXT_PUBLIC_JWT_SECRET`.
- Versiones verificadas en fuentes oficiales:
  - **Next.js 16.5.0** es la estable actual; `engines.node >= 20.9.0`.
  - `create-next-app` 16.5.0: App Router por defecto, Tailwind por defecto, `--disable-git` (no `--no-git`), `--agents-md` activo por defecto y `--no-agents-md` disponible.
  - `next dev` escucha en `0.0.0.0` por defecto (`-H, --hostname` documenta ese default).
  - Next 16 usa **Turbopack** por defecto. `WATCHPACK_POLLING` solo aplica con webpack; no resuelve HMR de Turbopack.
  - `next dev` regenera `AGENTS.md` salvo `agentRules: false`; también puede escribir bloque de upgrade salvo `experimental.agentUpgrade: false`.
  - pnpm estable actual: **12.26.0** (Node >= 18).

---

## 2. Decisiones tomadas

| Tema               | Decisión                                                                                     | Justificación                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Next.js            | **16.5.0**                                                                                   | Versión estable vigente; cumple React/Next del enunciado.                                          |
| Node               | **22 LTS** local y Docker `node:22-slim`                                                     | El enunciado acepta 20/22 LTS; Next 16 exige >= 20.9.                                              |
| Imagen             | **Debian slim**, no Alpine                                                                   | Evita fricción con binarios nativos SWC/Turbopack y symlinks de pnpm; el tamaño no importa en dev. |
| Gestor             | **pnpm 12.26.0**                                                                             | Decisión del usuario; lockfile reproducible y Dockerfile explícito.                                |
| Estilos            | **Tailwind 4 + ESLint**                                                                      | Default de create-next-app; rápido y ya configurado.                                               |
| Estructura         | App Router, `src/`, alias `@/*`                                                              | Default moderno y simple.                                                                          |
| Extras Next        | `--no-react-compiler`, `--no-cache-components`                                               | Menos magia y menos restricciones para un CRUD pequeño.                                            |
| Archivos de agente | `--no-agents-md` + `agentRules: false` + `experimental.agentUpgrade: false`                  | Evita que `next dev` cree/reescriba `web/AGENTS.md` y choque con el de la raíz.                    |
| Puerto             | Front en **3001**                                                                            | Requisito; API queda en 3000.                                                                      |
| Compose            | `web` con bind mount y `depends_on: api`                                                     | `api` sí existe; se mantiene el orden de arranque.                                                 |
| Variables          | Fuente única: `.env` raíz; `next.config.ts` lo carga en local y compose lo inyecta en Docker | Evita duplicar el secreto.                                                                         |
| `.env`             | Versionado                                                                                   | Requisito explícito del enunciado, aunque sea mala práctica.                                       |
| Docker build       | `network: host` en `web`                                                                     | Mismo workaround ya usado por `api` por DNS de este entorno.                                       |

### Alternativas descartadas

- **Alpine:** menor imagen, pero más riesgo con binarios nativos y symlinks de pnpm en dev.
- **npm:** alineado con `api/`, pero el usuario eligió pnpm.
- **`web/.env` espejo:** duplica el secreto y se desincroniza.
- **Exportar variables en la shell:** `npm/pnpm run dev` a secas dejaría de funcionar.
- **Turbopack + `WATCHPACK_POLLING`:** no funciona; se deja `dev:webpack` solo como fallback.
- **`--no-git`:** flag inexistente en create-next-app 16.5; se usa `--disable-git`.

---

## 3. Scaffold exacto

Requisitos locales:

```bash
node -v    # debe ser >= 20.9; recomendado 22 LTS
pnpm -v    # si falta: npm install -g pnpm@12.26.0
```

Comando desde la raíz del repo:

```bash
npx create-next-app@16.5.0 web \
  --ts \
  --app \
  --src-dir \
  --tailwind \
  --eslint \
  --import-alias "@/*" \
  --use-pnpm \
  --disable-git \
  --no-agents-md \
  --no-react-compiler \
  --no-cache-components \
  --yes
```

Notas:

- `--yes` + flags evita preguntas interactivas.
- `--disable-git` evita el repo anidado; **`--no-git` ya no es válido**.
- Si `pnpm` no está instalado, usar `--skip-install`, luego `cd web && pnpm install`.
- Alternativa sin Node local: ejecutar el mismo comando en un contenedor temporal `node:22-slim` montando el repo, con `--user "$(id -u):$(id -g)"` y `HOME=/tmp` para no dejar archivos root.

---

## 4. Scripts y `next.config.ts`

`web/package.json`:

```json
{
  "scripts": {
    "dev": "next dev -p 3001 -H 0.0.0.0",
    "dev:webpack": "WATCHPACK_POLLING=true next dev --webpack -p 3001 -H 0.0.0.0",
    "build": "next build",
    "start": "next start -p 3001 -H 0.0.0.0",
    "lint": "eslint ."
  }
}
```

`web/next.config.ts` inicial (el puente de variables se agrega en el Paso 5):

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
```

---

## 5. Dockerfile y `.dockerignore`

`web/Dockerfile`:

```dockerfile
FROM node:22-slim

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm install -g pnpm@12.26.0

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm config set store-dir /app/node_modules/.pnpm-store
RUN pnpm install --frozen-lockfile

COPY . .

EXPOSE 3001

CMD ["pnpm", "run", "dev"]
```

`web/.dockerignore`:

```text
node_modules
.next
.git
.env
.env.*
!.env.example
coverage
pnpm-debug.log*
npm-debug.log*
*.tsbuildinfo
```

---

## 6. Fragmento de `docker-compose.yml`

Agregar **solo** el servicio `web` y los volúmenes nuevos; no tocar `db`, `api` ni `adminer`.

```yaml
web:
  build:
    context: ./web
    network: host
  container_name: prueba-upc-web
  restart: unless-stopped
  depends_on:
    - api
  environment:
    NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-http://localhost:3000}
    NEXT_PUBLIC_JWT_SECRET: ${JWT_SECRET:-cambia-este-secreto}
    WATCHPACK_POLLING: ${WATCHPACK_POLLING:-false}
  ports:
    - "3001:3001"
  volumes:
    - ./web/src:/app/src
    - ./web/next.config.ts:/app/next.config.ts
    - ./web/package.json:/app/package.json
    - ./web/pnpm-lock.yaml:/app/pnpm-lock.yaml
    - ./web/tsconfig.json:/app/tsconfig.json
    - ./web/eslint.config.mjs:/app/eslint.config.mjs
    - web-next:/app/.next
  command: pnpm run dev
```

Al final:

```yaml
volumes:
  pgdata:
  web-next:
```

`WATCHPACK_POLLING` queda solo como fallback documentado para `dev:webpack`; no ayuda con Turbopack.

**Corrección tras verificación:** montar `./web:/app` completo más un volumen de `node_modules` hace que pnpm detecte un store en otro filesystem y recree las dependencias al arrancar. Se montan solo `src/` y los archivos de configuración; `node_modules` vive en la imagen y el store se fija dentro de él.

---

## 7. Variables de entorno

`.env` y `.env.example` (mismo contenido relevante):

```env
# --- Base de datos (usadas por docker-compose.yml) ---
POSTGRES_DB=productos_upc
POSTGRES_USER=prueba
POSTGRES_PASSWORD=prueba123
POSTGRES_PORT=5432

# Conexión desde el host (API local y CLI de Prisma)
DATABASE_URL=postgresql://prueba:prueba123@localhost:5432/productos_upc

# --- API ---
PORT=3000

# --- Front (Next.js) ---
# URL que usa el navegador; no usar http://api:3000.
NEXT_PUBLIC_API_URL=http://localhost:3000

# --- Autenticación ---
# Único valor; compose lo publica como NEXT_PUBLIC_JWT_SECRET.
JWT_SECRET=cambia-este-secreto
```

Puente en `web/next.config.ts`:

```ts
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

const rootEnv = resolve(process.cwd(), "../.env");
if (existsSync(rootEnv)) {
  loadEnv({ path: rootEnv, override: false, quiet: true });
}

process.env.NEXT_PUBLIC_JWT_SECRET ??= process.env.JWT_SECRET;

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
```

- En Docker, `../.env` no existe dentro de `/app`; las variables llegan por `environment` de Compose.
- En local, `next.config.ts` lee el `.env` de la raíz y deriva `NEXT_PUBLIC_JWT_SECRET` desde `JWT_SECRET`.
- No crear `web/.env` ni `web/.env.local`.
- `NEXT_PUBLIC_*` se incrusta al compilar/arrancar: si cambia, reiniciar `pnpm dev` o el contenedor. En `next build` queda congelado.
- Quitar `.env` de `.gitignore` y versionarlo; `web/.gitignore` seguirá ignorando `web/.env*`.

---

## 8. Pasos (cada uno = un commit verificable)

### Paso 0 — Documentar el plan

- **Archivos:** `ia/planes/08-plan-bootstrap-web.md`.
- **Verificación:** el archivo existe y coincide con este alcance.
- **Commit:** `docs(ia): agregar plan de bootstrap del front web`

### Paso 1 — Crear Next.js con pnpm y puerto 3001

- **Qué:** scaffold, scripts de puerto y `next.config.ts` con `agentRules: false`.
- **Archivos:** `web/**`, `web/package.json`, `web/next.config.ts`.
- **Verificación:** `cd web && pnpm lint && pnpm build && pnpm dev`; abrir `http://localhost:3001`.
- **Commit:** `chore(web): inicializar Next.js 16 con pnpm en el puerto 3001`

### Paso 2 — Limpiar el boilerplate

- **Qué:** reemplazar la página inicial por un texto mínimo del catálogo, ajustar metadata y borrar assets/README generados que no se usen.
- **Archivos:** `web/src/app/page.tsx`, `web/src/app/layout.tsx`, `web/src/app/globals.css`, `web/public/*`, `web/README.md`.
- **Verificación:** `pnpm lint`, `pnpm build`, `pnpm dev` y revisar 3001.
- **Commit:** `refactor(web): limpiar el boilerplate inicial`

### Paso 3 — Dockerfile de desarrollo

- **Qué:** agregar `web/Dockerfile` y `web/.dockerignore`.
- **Verificación:**

  ```bash
  docker build -t prueba-upc-web:dev ./web
  docker run --rm -p 3001:3001 prueba-upc-web:dev
  ```

  Abrir `http://localhost:3001`.

- **Commit:** `build(web): agregar Dockerfile de desarrollo`

### Paso 4 — Servicio web en Compose

- **Qué:** agregar `web`, montar `src/` y archivos de configuración, y declarar el volumen `web-next`; no tocar los demás servicios.
- **Verificación:**

  ```bash
  docker compose up -d --build web
  docker compose ps
  curl -I http://localhost:3001
  curl -s http://localhost:3000/
  ```

  Editar un texto de `web/src/app/page.tsx` y confirmar el cambio sin reiniciar (Linux; ver riesgos para Docker Desktop).

- **Commit:** `build(web): integrar el servicio web en docker compose`

### Paso 5 — Centralizar variables y versionar `.env`

- **Qué:** actualizar `.env` y `.env.example`, quitar `.env` de `.gitignore`, agregar `dotenv`, implementar el puente en `next.config.ts` y actualizar `AGENTS.md`.
- **Archivos:** `.env`, `.env.example`, `.gitignore`, `AGENTS.md`, `web/package.json`, `web/pnpm-lock.yaml`, `web/next.config.ts`.
- **Verificación:**

  ```bash
  docker compose up -d --build web
  docker compose exec web printenv NEXT_PUBLIC_API_URL
  docker compose exec web sh -lc 'test -n "$NEXT_PUBLIC_JWT_SECRET" && echo NEXT_PUBLIC_JWT_SECRET=set'
  cd web && pnpm dev   # debe leer ../.env
  git check-ignore -v .env   # debe salir con código 1
  ```

  No imprimir el valor del secreto.

- **Commit:** `feat(web): centralizar las variables del front en el .env raíz`

### Paso 6 — Verificación temporal de CORS y variables

- **Qué:** agregar una página temporal `web/src/app/health-check/page.tsx` con un botón que haga `fetch` a `NEXT_PUBLIC_API_URL` y envíe `X-Jwt-Secret`; mostrar estado y JSON.
- **Verificación:** abrir `http://localhost:3001/health-check`, confirmar 200, header enviado y respuesta de `GET /` de la API.
- **Commit:** `test(web): verificar CORS y variables desde el navegador`

### Paso 7 — Eliminar la página temporal

- **Qué:** borrar `web/src/app/health-check/`.
- **Verificación:** `pnpm lint`, `pnpm build`, `docker compose up -d --build web`, 3001 responde.
- **Commit:** `chore(web): eliminar la página temporal de verificación`

### Paso 8 — README y verificación final

- **Qué:** documentar requisitos, variables, arranque de BD/API/Front, carga del CSV, credenciales, operación diaria y Supuestos.
- **Archivos:** `README.md`.
- **Verificación final:**

  ```bash
  docker compose up -d --build
  docker compose ps
  curl -s http://localhost:3000/
  curl -I http://localhost:3001
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```

  Editar un texto, comprobar hot reload, y confirmar que `db` sigue healthy y `api` responde.

- **Commit:** `docs: documentar el arranque del front y los supuestos`

---

## 9. Operación diaria con Docker

```bash
docker compose logs -f web
docker compose exec web sh
docker compose exec web pnpm add <paquete>
docker compose up -d --build web
```

- Tras cambiar `package.json`/`pnpm-lock.yaml`, reconstruir la imagen para que `node_modules` incluya las dependencias nuevas: `docker compose up -d --build web`.
- Si `.next` queda inconsistente:

  ```bash
  docker compose rm -sf web
  docker volume rm prueba-upc_web-next
  docker compose up -d web
  ```

  **No usar `docker compose down -v`** para esto: borra también PostgreSQL.

- `restart: unless-stopped` no reconstruye; para cambios de Dockerfile o dependencias usar `--build`.

---

## 10. Plan B sin Docker

```bash
cd web
pnpm install
pnpm dev
```

Diferencias:

- `NEXT_PUBLIC_API_URL` sigue siendo `http://localhost:3000`; el navegador corre en el host.
- `next.config.ts` lee `../.env`; no hace falta `web/.env`.
- La API debe estar en local (`cd api && npm run dev`) y la BD arriba.
- Si se cambia el `.env`, reiniciar `pnpm dev`.

---

## 11. Supuestos para el README

- `.env` se versiona **intencionalmente** para que el evaluador no configure nada; incluye un secreto de prueba, no un secreto real.
- `NEXT_PUBLIC_JWT_SECRET` queda expuesto al navegador por diseño del cliente; el riesgo se asume y se documenta.
- `JWT_SECRET` es la única fuente; Compose lo publica como `NEXT_PUBLIC_JWT_SECRET` y `next.config.ts` lo deriva en local.
- Front en `3001`, API en `3000`; el navegador accede a ambos por `localhost`.
- Next.js `16.5.0`, Node 22 LTS, pnpm `12.26.0`, Tailwind 4 y ESLint.
- Dockerfile es **solo de desarrollo** (montajes de código + hot reload), no una imagen de producción.
- `node_modules` vive en la imagen; solo se montan `src/` y archivos de configuración. El `store-dir` de pnpm se fija dentro de `node_modules`.
- `cacheComponents` y React Compiler se desactivan para simplificar el CRUD.
- `agentRules: false` evita que Next genere/reescriba `web/AGENTS.md`.
- `network: host` en el build de `web` es un workaround de DNS de este entorno.
- El README raíz es la fuente de verdad; el `web/README.md` del scaffold no se usa.
- `WATCHPACK_POLLING` solo se usa con `pnpm dev:webpack`; Turbopack no lo consume.
- Los servicios `db`, `api` y Adminer no se modifican.

---

## 12. Fuera de alcance

- Login, logout y manejo de sesión.
- Cliente HTTP de la API y header `X-Jwt-Secret` en requests reales.
- Layout, navegación y pantallas de productos.
- Cualquier cambio en `db`, `api` o Adminer.
