Eres un arquitecto de software senior especializado en Next.js. Planifica (NO escribas código todavía) SOLO crear y editar productos en el Front de una prueba técnica.

Lee primero: `AGENTS.md`, `ia/planes/07-contrato-api.md` (fuente ÚNICA sobre la API; no leas `api/`), `ia/planes/09-plan-auth-web.md`, `ia/planes/09b-plan-ui-forms-web.md`, `ia/planes/10-plan-productos-lectura-web.md` y el código actual de `web/`. Si el 09b o el 10 aún no están construidos, dime qué archivos supones.

## Alcance

- Un único componente `ProductForm` reutilizado en dos páginas: `products/new` (crear) y `products/[id]/edit` (editar, con los datos precargados). Todo lo que ya existe se reutiliza: cliente de API, componentes de shadcn/ui, Sonner, el listado compartido y el control por rol del plan 10.
- Fuera de alcance: eliminar (se hace aparte).

## Requisitos

- Campos: `upcDescription`, `upcCode`, `categoryCode`, `subCategoryCode`, `dateAdded`, `addedBy`, `updatedDate`, `modifiedBy` (nombres y formatos exactos según el contrato).
- Obligatorios: `upcCode`, `categoryCode` y `subCategoryCode`, validados en el Front con React Hook Form + Zod (y la API responde 400 si faltan). `upcCode` son exactamente 12 dígitos, como string, sin convertirlo a número en ningún punto.
- Categoría y SubCategoría: dos listas con los valores existentes de la API. Al cambiar la Categoría se cargan solo sus subcategorías y se limpia la selección anterior (así la subcategoría siempre pertenece a la categoría).
- UPC duplicado: antes de enviar, se revisa en el listado completo ya cargado (reutilizado del plan 10, sin pedirlo otra vez). En editar, el UPC del propio producto no cuenta como duplicado. La API también puede rechazarlo: mostrar su mensaje en el campo.
- Auditoría: el formulario muestra y envía `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy` tal como los ve el usuario. Propón valores iniciales simples (al crear: fecha actual en UTC sin milisegundos y el usuario de la sesión; al editar: los del producto, con `updatedDate` y `modifiedBy` actualizados). Mismo formato de fechas que la función única del plan 10 (UTC ISO 8601, `YYYY-MM-DDTHH:mm:ssZ`).
- Envío: el token de la sesión va en el campo `token` del body junto con los demás campos (lo resuelve el cliente de API). Al guardar bien: toast de éxito, refrescar el listado y volver a `products`.
- Errores de la API (400, 403, 404, 409 o los que indique el contrato): el mensaje exacto en el campo si hay campo, o en un toast si no. Un 401 ya lo trata el cliente.
- Roles: solo el admin ve los botones "Nuevo producto" y "Editar", y si un manager entra por URL a `new` o `edit`, se le redirige al listado. Ocultar no es seguridad: la API responde 403.
- Diseño: reutiliza la dirección visual del plan 09. Responsivo desde 360 px, labels visibles y errores accesibles.

## Entrega

Genera `ia/planes/11-plan-productos-crear-editar-web.md` con: decisiones en pocas líneas; estructura de archivos; esquema Zod y valores iniciales; pasos numerados (qué se hace, archivos, verificación rápida y commit en Conventional Commits), cada uno commiteable por separado (por ejemplo: esquema y utilidades, `ProductForm`, página crear, página editar, botones por rol); riesgos clave; supuestos para el README.

Verificación en el contenedor con la API en marcha: crear como admin; faltan campos obligatorios; UPC duplicado (aviso del Front y rechazo de la API); cambio de categoría que recarga subcategorías; editar conservando su propio UPC; editar con el UPC de otro; manager sin botones y redirigido si entra por URL; `npm run lint` y `npm run build`.

## Reglas

- Sin código de implementación; fragmentos cortos solo si aclaran una decisión.
- No reabras los planes anteriores ni modifiques archivos del repo en esta fase.
- Para Next.js, shadcn/ui, React Hook Form y Zod consulta la documentación oficial vigente de las versiones instaladas.
