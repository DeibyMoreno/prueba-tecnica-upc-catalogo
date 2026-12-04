# Anexo de diferencias — planes vs código real

> Generado: **2026-12-04** · commit **`4f022b3`** · Fuente: lectura de `api/src/`, `api/prisma/schema.prisma`, ejecución curl contra `http://localhost:3000` y consultas SQL de solo lectura.
> No se modificó código, esquema, `.env`, `AGENTS.md` ni `docker-compose.yml`.

## 1. Tabla de diferencias

| Tema | Lo que decía el plan | Lo que hace el código real | Clasificación |
|---|---|---|---|
| `PUT /products/:id` | Plan 06: implementado, 200, solo admin. | Existe y responde 200; manager recibe 403. | Coincide |
| `GET /products/:id/delete` | Plan 06: implementado, 200 `{ message, deletedId }`, solo admin. | Existe y responde 200 con esa forma; segunda llamada 404; manager 403. | Coincide |
| Token en `POST`/`PUT` | Plan 06: el Front envía `body.token`. | El guard también acepta `Authorization`; probado con un `POST` sin `body.token` que devolvió 201. | Diferencia menor: ambos funcionan; el contrato usa body |
| Token en delete | Plan 06: `Authorization: Bearer`. | El guard también acepta `body.token`; probado con un `GET` sin `Authorization` que devolvió 200. | Diferencia menor: se recomienda `Authorization` |
| `PATCH /products/:id` | Enunciado: “PUT o PATCH”. | No existe; `PATCH` devuelve 404. `PUT` cubre la edición. | Decisión válida |
| `POST /load` | Plan 03: no implementarlo; enunciado: solo si se implementa. | No existe; devuelve 404. La carga es `npm run load:csv`. | Decisión válida |
| Manager escribiendo | Plan 06/enunciado: 403 en crear, editar y eliminar. | 403 real en los tres; con body inválido también 403. | Coincide |
| Orden 403 antes que 400/404 | Plan 06: el `RolesGuard` corre antes del `ValidationPipe` y del service. | Manager con body inválido → 403; manager con id inexistente → 403. | Coincide |
| Fechas del producto | Plan 05/06: `YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos. | Productos reales salen sin milisegundos (ej. `2026-01-19T13:52:50Z`). | Coincide |
| `timestamp` del error | Plan 05: el sobre de error usa `toISOString()` con milisegundos. | Errores reales salen con milisegundos (ej. `2026-12-04T00:41:32.451Z`). | Coincide; no es bug |
| `token` en respuestas | Plan 06: nunca se persiste ni se devuelve. | Las respuestas de producto no incluyen `token`. | Coincide |
| Secreto en logs | Plan 04: el filtro usa `request.path` para no filtrar la query del login. | El filtro no registra headers y usa `path`; no se observa fuga en código. | Sin evidencia de bug; no verificado en logs reales |
| `GET /` | Plan 04: público. | 200 sin headers de autenticación. | Coincide |
| `GET /auth/me` | Plan 04: adición para verificación/Front; no está en el enunciado. | Existe, protegido, devuelve `{ id, username, role }`. | Decisión válida |
| `name = code` | Plan 05: el CSV no trae nombre. | Categorías y subcategorías devuelven `name` igual a `code`. | Coincide |
| `sourceId` | Plan 05/06: expuesto como trazabilidad, no escribible. | Es de solo lectura; `sourceId` enviado en el body se ignora (probado: respuesta `null`). | Coincide |
| Sin paginación | Plan 05: el Front necesita los 112 para validar duplicados. | `GET /products` devuelve 112 sin envoltura. | Coincide |
| Contraseñas | Enunciado: texto plano para soporte. | Login compara `user.password !== dto.password`; el seed guarda texto plano. | Decisión válida con riesgo |
| Login `GET` con password en URL | Enunciado: `GET /auth/login?username&password`. | Implementado así; `Cache-Control: no-store`. | Decisión válida con riesgo |
| Error 500 con `stack` | Plan 01/06: requisito intencional para soporte. | El filtro devuelve `message` técnico y `details { name, message, stack }`. | Decisión válida con riesgo; no verificado en ejecución |
| `.env` con `JWT_SECRET` | Prompt 07 asumía que podía estar en `.env`. | `.env` no lo define; solo `.env.example`. La API no lo necesita: lo recibe por header. | Documentación/entorno desactualizado |
| `AGENTS.md` raíz | Dice: “`api/` contiene **only `Dockerfile`**”. | `api/` es una API NestJS 12 + Prisma 7 completa, con auth, catálogo, CRUD y carga. | Documentación desactualizada |
| `README.md` “Estado actual” | Dice CRUD completo con `POST`, `PUT` y `GET /:id/delete`. | Coincide con el código actual. | Coincide |
| Conteos de la carga | Plan 03: 5 categorías, 17 subcategorías, 112 productos, 2 usuarios, 120 filas; 106/6/8. | SQL real: 5 / 17 / 112 / 2 / 120; staging 106 loaded, 6 corrected, 8 rejected. | Coincide |
| Imagen Docker en ejecución | El código en disco incluye el plan 06. | El contenedor previo no incluía `/products` ni el CRUD; tras `docker compose up -d --build api` coincidió. | Nota operativa, no bug de código |

## 2. Posibles bugs o incumplimientos

### No se encontraron bugs funcionales en los casos ejecutados

Se probaron los códigos y mensajes del prompt: login, guard, catálogo, lectura, creación, edición, eliminación, roles, validaciones, duplicado, 404, 400, 403 y CORS. Todos coincidieron con el contrato esperado.

### Observaciones ordenadas por gravedad (riesgos, no fallos de los casos probados)

1. **Medio — El error 500 expone `stack` y mensaje técnico.** Es un requisito intencional del enunciado (HU-02 #10), pero es un riesgo de seguridad si la API queda expuesta. No se provocó un 500 para no alterar el entorno.
2. **Medio — Login por GET con la contraseña en la query string.** La contraseña puede quedar en historial del navegador, logs de proxies o servidores intermedios. La API redacta la query en su filtro (`path`), pero no controla proxies externos.
3. **Medio — Contraseñas en texto plano.** Permite que soporte las lea, pero cualquier acceso a la BD las expone.
4. **Bajo — Los 401 del login enumeran usuarios.** “El usuario no existe” vs “La contraseña es incorrecta” es útil para el usuario, pero permite descubrir correos válidos.
5. **Bajo — Borrado por `GET`.** Es un requisito del enunciado, pero un `GET` con efecto secundario puede dispararse por prefetch, crawlers o un enlace accidental. El Front debe usar `fetch` con confirmación, nunca un `<a>`/`<Link>`.
6. **Bajo — `GET /products` sin paginación.** Correcto para 112 filas y para la validación de duplicados del Front; no escala si el catálogo crece.
7. **Bajo — `.env` no define `JWT_SECRET`.** No rompe la API (el secreto lo envía el cliente), pero contradice la expectativa del prompt y puede confundir al evaluador. Solo `.env.example` lo documenta.
8. **Bajo — `AGENTS.md` raíz está desactualizado.** Describe un estado en el que `api/` solo tenía `Dockerfile`; hoy hay una API completa. No afecta la ejecución.

### Verificaciones explícitas de los ejemplos del prompt

| Posible problema | Resultado real |
|---|---|
| Manager pudiendo crear/editar/eliminar | **No**: 403 en los tres. |
| Código HTTP distinto al esperado | **No** en los casos ejecutados. |
| Campo faltante en la respuesta | **No**: el producto incluye siempre todos los campos; los nulos son `null`. |
| Milisegundos en fechas del producto | **No**: solo el `timestamp` del sobre de error los trae. |
| `token` presente en alguna respuesta | **No**. |
| Secreto filtrado en logs | **No se observa en el código**; no se inspeccionaron logs reales de un proxy. |

## 3. Cosas que no se pudieron verificar

- **Error 500 real**: no se provocó para no detener la BD ni dejar efectos. Solo se describe la forma del filtro.
- **`PUT` parcial conservando auditoría**: el service lo implementa, pero la verificación con curl envió todos los campos. No se ejecutó un `PUT` que omitiera `dateAdded`, `updatedDate`, `addedBy` o `modifiedBy`.
- **`PUT` con `upcDescription` vacía o `null`**: comportamiento implementado en el DTO/service; no se ejecutó un caso dedicado.
- **`GET /products/:id/delete` sin token**: se probó con manager (403) y con `body.token` (200); no se ejecutó el caso sin ningún token, aunque el guard lo cubre.
- **`GET /products/abc/delete` sin token**: se probó con token (400); sin token debería ganar 401, pero no se ejecutó.
- **Fuga del secreto en logs reales de proxies**: el código no lo registra, pero no se auditó la infraestructura.
- **Comportamiento de `PATCH` y `POST /load`**: solo se confirmó el 404 de ruta inexistente; no hay lógica que probar.
- **Recarga del CSV después de editar/borrar**: no se ejecutó la carga (prohibido por el prompt); el plan 06 advierte que sobrescribe/recrea productos.

## 4. Propuestas de documentación (no aplicadas)

### `AGENTS.md` (raíz) — reemplazo sugerido para “Current state (important)”

```markdown
## Current state (important)

- `api/` is a NestJS 12 + Prisma 7 API with JWT auth (HS256, secret per request), catalog reads, product CRUD and a CSV load command.
- Implemented endpoints: `GET /`, `GET /auth/login`, `GET /auth/me`, `GET /categories`, `GET /categories/:code/subcategories`, `GET /products`, `GET /products/:id`, `POST /products`, `PUT /products/:id`, `GET /products/:id/delete`.
- Not implemented: `PATCH /products/:id` (the spec accepts `PUT` or `PATCH`) and `POST /load` (the load is `npm run load:csv`).
- `docker compose up -d --build` starts db + api; the API listens on 3000 and applies `prisma migrate deploy` on startup.
- `.env` does not define `JWT_SECRET`; the client chooses the secret and sends it in `X-Jwt-Secret`.
```

### `README.md` — línea sugerida para “Estado actual”

```markdown
- Contrato de API y diferencias con los planes: `ia/planes/07-contrato-api.md` e `ia/planes/07-anexo-diferencias.md`.
```

### `README.md` — nota sugerida para “Variables de entorno”

```markdown
- `JWT_SECRET` se documenta en `.env.example` como referencia; la API no lo lee y `.env` puede omitirlo.
```
