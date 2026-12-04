Eres un arquitecto de software senior especializado en Next.js y Docker. Vamos a planificar (NO a escribir código todavía) SOLO la creación del proyecto Next.js y su ejecución en Docker para una prueba técnica. Todavía no entran el login, el cliente de API, el layout ni las pantallas de productos. Eso se planificará después.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/07-contrato-api.md` (solo la sección de convenciones globales y CORS), `docker-compose.yml`, `.env`, `.env.example` y `.gitignore`.

## Contexto

- Monorepo: `api/` (NestJS, ya construida, puerto 3000), `web/` (Next.js, a crear, puerto 3001) e `ia/`.
- Stack obligatorio del enunciado: ReactJS con Next.js. El enunciado NO fija una versión de Next.js; exige Node.js 20 LTS o 22 LTS. Usa la versión estable actual de Next.js y una imagen base de Node 22 LTS. Verifica en la documentación oficial vigente la versión actual de Next.js, su versión mínima de Node y los flags de `create-next-app`. No uses datos de memoria.
- El Front corre en Docker con bind mount y hot reload, y también debe poder correr en local (`npm run dev`) como plan B.
- Puertos del enunciado: 5432 (PostgreSQL), 3000 (API), 3001 (Front), 8080 (Adminer, opcional).
- Commits pequeños y progresivos (Conventional Commits). Cada paso debe dejar el proyecto funcionando y verificable.

## Mi servicio `web` actual en docker-compose.yml (revísalo y corrígelo)

```
  web:
    build: ./web
    restart: unless-stopped
    depends_on:
      - api
    environment:
      NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL}
    ports:
      - "3000:3000"
    volumes:
      - ./web:/app
      - web-node-modules:/app/node_modules
      - web-next:/app/.next
    command: npm run dev
```

Problemas que ya conozco:

- El puerto 3000 es el de la API; el Front va en el 3001.
- Falta `NEXT_PUBLIC_JWT_SECRET`, que el Front necesita para enviar el header `X-Jwt-Secret` en cada request.
- `NEXT_PUBLIC_API_URL` debe ser `http://localhost:3000`, no `http://api:3000`, porque la API la llama el navegador desde mi máquina, no el contenedor.
- Los volúmenes `web-node-modules` y `web-next` deben declararse en la sección `volumes:` del final.
- Comprueba si el servicio `api` existe de verdad en mi compose. Si no existe, `depends_on: api` rompe el arranque: dime cómo manejarlo.
  No modifiques los servicios `db` ni `api` (ni Adminer).

## Requisitos del enunciado que afectan a esta etapa

- `NEXT_PUBLIC_JWT_SECRET` (por ejemplo) vive en la configuración del Front y se envía en cada request a la API.
- El `.env` va versionado en el repo, y el evaluador debe poder levantar todo sin configurar nada.
- El README debe documentar cómo levantar BD, API y Front.

## Requisitos intencionales del enunciado

Son decisiones del cliente, aunque sean malas prácticas. No los "corrijas". Solo anótalos para el README, sección Supuestos: el secreto JWT expuesto al navegador por usar `NEXT_PUBLIC_*` y el `.env` versionado en el repositorio.

## Alcance de esta planificación

1. Creación del proyecto con `create-next-app` dentro de `web/`: TypeScript, App Router, carpeta `src/`, ESLint, Tailwind (o la alternativa que recomiendes para estilos rápidos), alias de imports, y `--no-git` para no crear un repositorio anidado. Indica el comando exacto para la versión vigente, si pregunta o no en modo interactivo, y cómo ejecutarlo sin que se cuelgue (flags no interactivos). Indica si el scaffolding genera archivos de instrucciones para agentes (por ejemplo un `AGENTS.md` o `CLAUDE.md` dentro de `web/`) que puedan chocar con el `AGENTS.md` de la raíz, y qué hacer con ellos.
2. ¿Dónde se ejecuta el scaffold? Si Docker aún no existe, `create-next-app` corre en mi máquina con mi Node local. Dime qué versión de Node necesito localmente y cómo comprobarla (`node -v`), y la alternativa de ejecutarlo en un contenedor temporal sin tener Node instalado.
3. Limpieza mínima del boilerplate (página inicial, estilos, assets). Solo lo imprescindible para que el proyecto arranque limpio; el layout y las pantallas se planifican después.
4. Scripts de `package.json`: `dev` con el puerto 3001 (válido en local y en Docker), `build`, `start` en el 3001 y `lint`.
5. Dockerfile de desarrollo en `web/`:
   - Imagen base de Node 22 LTS: decide entre Alpine y slim (binarios nativos de SWC, compatibilidad con la versión de Next elegida) y justifica.
   - `WORKDIR`, copia de `package*.json`, `npm ci` (o el gestor que use el proyecto), copia del código y `CMD`.
   - Si `next dev` debe escuchar en todas las interfaces dentro del contenedor (host `0.0.0.0` o equivalente) para que el puerto publicado funcione. Verifícalo en la documentación vigente.
   - `.dockerignore` (`node_modules`, `.next`, etc.).
6. Servicio `web` corregido en `docker-compose.yml`: puerto `3001:3001`, `environment` con `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:3000`) y `NEXT_PUBLIC_JWT_SECRET`, volúmenes (`./web:/app`, `node_modules`, `.next`) declarados correctamente, orden de arranque, polling de archivos opcional (`WATCHPACK_POLLING`) para Windows y Mac, y qué hacer con `restart`. El comando es el mismo `npm run dev`.
7. Variables de entorno:
   - Fuente única: el `.env` de la raíz (versionado). Compose lo usa para interpolar y las inyecta al contenedor con `environment`.
   - Cómo se llama en mi `.env` actual el secreto JWT (por ejemplo `JWT_SECRET`) y qué nombre usa el Front. Propón cómo mantener un único valor sin duplicarlo ni desincronizarlo.
   - Next.js lee el `.env` del directorio `web/`, no el de la raíz: decide si hace falta un `web/.env` solo para correr fuera de Docker, y cómo se evita que haya dos fuentes distintas.
   - Qué implica que `NEXT_PUBLIC_*` se resuelva en el servidor de desarrollo frente a un build de producción, y cuándo hay que reiniciar el servicio.
   - Contenido esperado de `.env` y `.env.example` actualizados. Verifica con `git` que el `.env` no esté ignorado por `.gitignore`.
8. Operación diaria con Docker: cómo instalar paquetes nuevos dentro del contenedor (`docker compose exec web npm install ...`), cuándo reconstruir la imagen, cómo reiniciar el volumen de `node_modules` si cambia `package.json`, y cómo ver los logs.
9. Plan B sin Docker: cómo seguir en local con `npm run dev` sin cambiar el resto del plan, y qué diferencias de variables de entorno hay.
10. Verificación, siempre con el Front corriendo en el contenedor:
    - `docker compose up --build web` y la página inicial en `http://localhost:3001`.
    - Variables dentro del contenedor: `docker compose exec web printenv | grep NEXT_PUBLIC` (valores correctos, sin imprimir el secreto en el chat si se puede evitar).
    - Hot reload: editar un texto de la página y ver el cambio sin reiniciar.
    - Una verificación temporal de conectividad desde el navegador (una página o botón de prueba que haga un `fetch` a la API con el header `X-Jwt-Secret`) para confirmar que CORS y las variables funcionan. Se elimina después en su propio commit.
    - `npm run lint` y `npm run build` dentro del contenedor, para confirmar que el scaffold compila.
    - El resto de servicios (`db`, `api`) siguen funcionando tras los cambios en el compose.

## Proceso

1. Primero hazme las preguntas que necesites (máximo 5, agrupadas): estilos (Tailwind u otra opción), gestor de paquetes (npm o pnpm), ubicación del `.env`, qué hacer con `depends_on: api` si el servicio no existe, y lo que no puedas inferir. Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/08-plan-bootstrap-web.md` con:
   - Decisiones tomadas y su justificación breve (versión de Next.js y de Node, imagen base, estilos, gestor).
   - Comando exacto de `create-next-app`.
   - Dockerfile y fragmento del compose propuestos (aquí sí se permiten completos, porque son configuración y no lógica).
   - Contenido esperado de `.env` y `.env.example`.
   - Pasos numerados, cada uno con: qué se hace, archivos que se crean o tocan, comando de verificación y mensaje de commit en Conventional Commits. Cada paso debe poder ser un commit independiente que deje el proyecto arrancando (por ejemplo: scaffold, limpieza, scripts y puerto, Dockerfile y `.dockerignore`, servicio en el compose, variables de entorno, página de prueba de conectividad y su eliminación).

   - Supuestos a copiar luego al README.

## Reglas

- No generes código de la aplicación; el Dockerfile, el compose y los comandos sí pueden aparecer completos.
- No planifiques todavía login, cliente de API, layout ni pantallas de productos.
- No leas ni modifiques el código de `api/`.
- No toques los servicios `db`, `api` ni Adminer del compose.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- Cada paso debe poder ser un commit independiente que deje el proyecto funcionando.
- No modifiques archivos del repo en esta fase.
- Para cualquier detalle de Next.js (versión vigente, flags de `create-next-app`, variables de entorno, servidor de desarrollo) y de Docker, consulta la documentación oficial vigente y no uses ejemplos de memoria.
