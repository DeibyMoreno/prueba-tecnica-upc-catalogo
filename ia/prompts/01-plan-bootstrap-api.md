Eres un arquitecto de software senior. Vamos a planificar (NO a escribir código todavía) SOLO el levantamiento y la configuración base de la API de una prueba técnica. Todavía no entran auth, productos, catálogo ni carga del CSV. Eso se planificará después.

Lee primero: `ia/planes/PruebaTecnica_Productos_UPC.md`, `AGENTS.md`, `docker-compose.yml`, `.env`, `.env.example` y la cabecera de `data/productos.csv`.

## Contexto

- API en NestJS (TypeScript) dentro de `api/`, en un monorepo con `web/` (Next.js) y `ia/`.
- PostgreSQL con el docker-compose entregado (no modificar el servicio `db`).
- Arquitectura modular por funcionalidad: cada dominio con module, controller y service, DTOs y entidades. Flujo Controller → Service → Repositorio del ORM. Sin capas extra.
- La API corre en el puerto 3000, el Front en el 3001.
- Trabajo en commits pequeños y progresivos (Conventional Commits). Cada paso debe quedar funcionando y verificable.

## Alcance de esta planificación

1. Creación del proyecto con Nest CLI (`--skip-git`, para no crear un repo anidado) y limpieza del boilerplate.
2. Gestión de dependencias: ORM, validación (class-validator / class-transformer), configuración, y lo mínimo que se necesite para JWT y lectura de CSV más adelante. Indica qué se instala ahora y qué se deja para después. Con Prisma: indica paquetes (`prisma` como dependencia de desarrollo y `@prisma/client`), y qué comandos de CLI se ejecutan ahora. No instales TypeORM ni `@nestjs/typeorm`.
3. Configuración por variables de entorno:
   - Cómo lee la API el `.env` de la raíz del repo (el `.env` va versionado, lo exige el enunciado).
   - Qué variables se usan para la BD, y cuáles hay que añadir o renombrar respecto a `.env.example`.
   - Cómo funciona `DB_HOST` en local (localhost) frente a Docker (`db`).
   - IMPORTANTE: el secreto JWT NO se configura en la API. Llega por el header `X-Jwt-Secret` en cada request. Solo anótalo; se implementa en el plan de auth.

4. Conexión a PostgreSQL con Prisma:
   - Integración con NestJS: PrismaModule global + PrismaService (extiende PrismaClient o lo envuelve, según la versión de Prisma) con conexión al iniciar y cierre limpio.
   - Dónde vive `schema.prisma` (api/prisma/) y cómo lee DATABASE_URL del .env de la raíz del repo.
   - Versión de Prisma a usar y diferencias relevantes de configuración (generator, output, adaptadores de driver, archivo de config). Verifica la documentación vigente antes de decidir, no asumas.
   - Justificación breve de Prisma para la defensa técnica.

5. Esquema reproducible con Prisma Migrate:
   - Usar `prisma migrate dev` en desarrollo y `prisma migrate deploy` para aplicar. No usar `db push` salvo justificación.
   - Cómo se versiona la carpeta `prisma/migrations/`.
   - Cuándo se ejecuta `prisma generate` y cómo se integra al Dockerfile y a los scripts.
   - Todavía NO diseñes tablas: el modelo de datos se planifica después. Aquí solo queda el `schema.prisma` base (datasource y generator) y una migración inicial vacía o de arranque, si aplica.

6. `main.ts`:
   - CORS abierto a cualquier origen, y que permita el header `X-Jwt-Secret` y `Authorization`.
   - `ValidationPipe` global. Considera que en POST/PUT el body incluirá el campo `token`, y decide si se usa `whitelist` / `forbidNonWhitelisted` o `transform`, y cómo evitar que el campo `token` rompa la validación.
   - Esqueleto del filtro global de excepciones: los errores inesperados deben devolver el mensaje técnico completo, con detalle, como exige el enunciado. Define la forma del JSON de error.
   - Puerto desde variable de entorno, con 3000 por defecto.

7. Estructura de carpetas inicial de `src/` (common, auth, users, catalog, products, load), indicando cuáles se crean ahora vacías y cuáles se difieren.
8. Scripts de package.json: añade prisma:generate, prisma:migrate (dev), prisma:deploy y el script de seed/carga futura.
9. Dockerfile: indica en qué momento corre `prisma generate` (build vs arranque) y cómo se evita el problema de binarios en Alpine.
10. Verificación: cómo compruebo que la base quedó levantada y la API conectada (por ejemplo, un `GET /` temporal o logs de conexión) sin construir funcionalidad extra.

## Requisitos intencionales del enunciado

Son decisiones del cliente, aunque sean malas prácticas. No los "corrijas". Solo anótalos para el README, sección Supuestos. Los que afectan a esta etapa: CORS abierto, errores con detalle técnico completo, token en el body junto con los campos del producto, secreto JWT enviado por header.

## Proceso

1. Primero hazme las preguntas que necesites (máximo 5, agrupadas) sobre decisiones que no puedas inferir de los archivos. Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/01-planificacion-bootstrap-api.md` con:
   - Decisiones tomadas y su justificación breve.
   - Lista de pasos numerados, cada uno con: qué se hace, archivos que se crean o tocan, comando de verificación y mensaje de commit en Conventional Commits.
   - Contenido esperado del `.env` y del `.env.example` actualizados.
   - Supuestos a copiar luego al README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- Cada paso debe poder ser un commit independiente que deje el proyecto arrancando.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- No planifiques todavía auth, productos, catálogo ni carga del CSV.
