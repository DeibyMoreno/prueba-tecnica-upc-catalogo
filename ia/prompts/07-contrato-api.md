Eres un ingeniero de software senior con ojo de documentador. Vamos a generar el CONTRATO de la API ya construida de una prueba técnica. Este documento lo consumirá la sesión del Front (Next.js), así que debe describir lo que la API HACE de verdad, no lo que se planificó.

## Archivos que puedes crear

SOLO estos dos. No toques ningún otro archivo del repo:

- `ia/planes/07-contrato-api.md`: el contrato.
- `ia/planes/07-anexo-diferencias.md`: diferencias entre planes y código.

Está prohibido modificar código, `schema.prisma`, `.env`, `AGENTS.md`, `docker-compose.yml` y los planes anteriores. Si encuentras un bug, NO lo arregles: anótalo en el anexo.

## Fuentes, en este orden de autoridad

1. El comportamiento real de la API en ejecución (curl contra `http://localhost:3000`).
2. El código: controllers, DTOs, guards, pipes, filtro de excepciones, serializador y `main.ts` en `api/src/`, más `api/prisma/schema.prisma`.
3. Los planes `ia/planes/01` a `06` y `ia/planes/enunciado.md`, solo para contrastar. Si el plan y el código discrepan, manda el código y la diferencia va al anexo.

## Contexto

- NestJS + Prisma + PostgreSQL. Endpoints: `GET /auth/login`, `GET /categories`, `GET /categories/:categoryCode/subcategories`, `GET /products`, `GET /products/:id`, `POST /products`, `PUT` o `PATCH /products/:id` (comprueba cuál existe), `GET /products/:id/delete`, y `POST /load` solo si existe. Confirma la lista real leyendo los controllers; no asumas.
- Usuarios de prueba: `admin@prueba.local` / `Admin123!` (admin) y `manager@prueba.local` / `Manager123!` (manager).
- El secreto JWT lo envía el cliente en el header `X-Jwt-Secret` en cada request. Pídeme el valor si no lo encuentras en `.env`. En el contrato usa el marcador `<JWT_SECRET>`, nunca el valor real.
- El token va en `Authorization: Bearer` en los GET y en el campo `token` del body en crear y editar. Comprueba cómo se resuelve en `GET /products/:id/delete` según el código real.

## Proceso

1. Lee el código y haz un inventario de rutas con su método, guards, decoradores (`@Public`, `@Roles`), DTOs y validaciones.
2. Verifica que la API responde (login con admin). Si no responde, detente y dime qué falta.
3. Ejecuta curl contra cada endpoint y cada caso de error que listo abajo. Las respuestas del contrato se COPIAN de esas ejecuciones, no se inventan ni se reconstruyen de memoria. Si un caso no se puede ejecutar, márcalo como "no verificado" en el contrato.
4. Deja la base de datos como estaba: usa un UpcCode de prueba reservado (por ejemplo `999999999991`), bórralo al terminar y comprueba que el conteo de `products` es el mismo que al inicio. No ejecutes la carga del CSV. No modifiques productos existentes: crea, edita y borra solo el de prueba.
5. Genera los dos documentos.
6. Antes de terminar, repasa el contrato con una lista de comprobación: cada endpoint tiene ejemplo real de éxito y de error, cada código HTTP citado aparece en la tabla de errores, y ningún ejemplo contiene el secreto real.

## Casos a ejecutar

- Login: correcto (admin y manager), usuario inexistente, contraseña incorrecta, sin parámetros, sin header `X-Jwt-Secret`.
- Cualquier ruta protegida: sin token, con token mal formado, con token firmado con otro secreto.
- `GET /categories`, `GET /categories/:code/subcategories` (código existente y no existente).
- `GET /products` (anota el total real), `GET /products/:id` (existente y no existente, y un `:id` no numérico).
- Un producto con cero inicial en el UpcCode si existe en la BD (por ejemplo el de UpcCode `010433218194`): confirma que sale como string de 12 dígitos.
- Formato de fechas en las respuestas: confirma si trae milisegundos o no.
- Productos con campos opcionales nulos (por ejemplo sin descripción o sin fechas) si existen: cómo sale `null`.
- Crear como admin: éxito; faltan `upcCode`, `categoryCode` y `subCategoryCode` (uno a uno y todos); UpcCode con formato inválido; UpcCode duplicado; categoría inexistente; subcategoría inexistente; subcategoría que no pertenece a la categoría; fechas inválidas; sin `token` en el body; con token inválido en el body.
- Crear, editar y eliminar como manager: 403 en los tres. Y un manager con body inválido: confirma que sale 403 y no 400.
- Editar como admin: éxito; Id inexistente; conservando su propio UpcCode; con el UpcCode de otro producto.
- Eliminar como admin: éxito, y el mismo Id otra vez (404). Y `GET /products/:id/delete` con el token del manager.
- Preflight `OPTIONS` con `Origin`, `Access-Control-Request-Method` y `Access-Control-Request-Headers: x-jwt-secret,authorization,content-type`: confirma los headers CORS de la respuesta.
- Un error inesperado: SOLO si puedes provocarlo sin modificar código ni dejar efectos (por ejemplo, un body que rompa algo). Si no, márcalo "no verificado" y describe la forma del error según el filtro.

## Contenido de `ia/planes/07-contrato-api.md`

Escríbelo pensando en quien construye el Front, sin relleno:

1. Convenciones globales: base URL, headers obligatorios, dónde va el token en cada tipo de request, CORS, formato de `upcCode` y de fechas, tratamiento de `null`.
2. Usuarios de prueba y rol de cada uno.
3. Tabla resumen de endpoints: método, ruta, rol permitido, ubicación del token, descripción.
4. Un apartado por endpoint con: headers, parámetros o body (campo por campo: tipo, obligatorio, validación, ejemplo), respuesta de éxito con JSON real, y respuestas de error con código y JSON real.
5. Forma del JSON de error del filtro global, con un ejemplo de cada tipo (validación, 401, 403, 404, duplicado, inesperado).
6. Tabla de errores: situación, código, mensaje exacto devuelto.
7. Objeto Producto: definición campo por campo, con tipo y ejemplo, tanto para lectura como para escritura, y nota de cualquier diferencia entre ambos.
8. Notas para el Front: cómo detectar UPC duplicado con `GET /products` antes de enviar, cómo enlazar el borrado (es un GET, el token va en `Authorization` y el navegador no puede añadir headers desde un `<a>`: indica qué debe hacer el Front, por ejemplo `fetch` con confirmación), cómo ocultar acciones según el rol, y cómo cargar las subcategorías de la categoría elegida.
9. Una sección "Supuestos y decisiones que afectan al Front".
10. Una línea al inicio con la fecha de generación y el hash corto del último commit (`git rev-parse --short HEAD`) para saber contra qué versión del código se escribió.

## Contenido de `ia/planes/07-anexo-diferencias.md`

- Tabla: tema, lo que decía el plan, lo que hace el código, y si es un bug probable, un plan desactualizado o una decisión válida.
- Lista de posibles bugs o incumplimientos del enunciado que hayas detectado (por ejemplo: un código HTTP distinto, un campo faltante, el manager pudiendo hacer algo que no debe, milisegundos en fechas, `token` presente en alguna respuesta, el secreto filtrado en logs).
- Lista de cosas del enunciado que no pudiste verificar.
- Si algún cambio a `AGENTS.md` o al README conviene, propón el texto exacto, pero no lo apliques.

## Reglas

- Todo ejemplo de respuesta sale de una ejecución real. Si lo editaste (por ejemplo para acortar una lista), dilo.
- No inventes endpoints, campos ni códigos. Si algo no existe, no figura.
- No incluyas el valor real de `JWT_SECRET` ni tokens reales completos en los ejemplos: usa `<JWT_SECRET>` y `<ACCESS_TOKEN>`.
- No reabras decisiones de diseño ni propongas refactors. Tu trabajo es documentar y señalar diferencias.
- Al terminar, dame un resumen corto en el chat: endpoints documentados, casos no verificados, y los posibles bugs más importantes, ordenados por gravedad.
