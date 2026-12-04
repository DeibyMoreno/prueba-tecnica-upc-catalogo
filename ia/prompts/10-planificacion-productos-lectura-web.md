Eres un arquitecto de software senior especializado en Next.js. Vamos a planificar (NO a escribir código todavía) SOLO la lectura de productos en el Front de una prueba técnica: listado, detalle y ocultar las acciones de escritura al rol manager. Todavía no entran crear, editar ni eliminar (plan 11).

Lee primero: `AGENTS.md`, `ia/planes/09-plan-auth-web.md` (diseño, tokens e interfaz del cliente de API), `ia/planes/09b-plan-ui-forms-web.md`, `ia/planes/07-contrato-api.md`, `ia/planes/07-anexo-diferencias.md` y el código actual de `web/`. NOTA: el plan 09b puede estar aún en construcción; trátalo como contrato y señala cualquier supuesto sobre sus archivos que haya que verificar contra el código real. No leas `api/`.

## Contexto

- Next.js (App Router, TypeScript) en Docker (puerto 3001). Hay login, sesión con rol (`admin` o `manager`), zona protegida y cliente de API con interfaz definida en el plan 09. Se usan shadcn/ui y Sonner (plan 09b).
- Los GET de lectura los usan admin y manager. Hay una página `products` temporal que este plan reemplaza.
- Commits pequeños (Conventional Commits), cada paso deja el proyecto funcionando. Poco tiempo: lo mínimo que cubra el enunciado.

## Requisitos del enunciado

- Listado en tabla con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación.
- Detalle con toda la información del producto. Un Id inexistente muestra un mensaje claro (404).
- El manager ve el listado y el detalle, pero NO las opciones de crear, editar ni eliminar. La API ya devuelve 403 si lo intenta; el Front solo oculta.
- El Front obtiene el listado COMPLETO (sin paginación) y lo reutiliza después para comprobar si un UpcCode ya existe antes de enviar el formulario (plan 11).
- Fechas en UTC ISO 8601. El formulario del plan 11 envía los campos de auditoría "tal como el usuario los ve", así que la forma de mostrar las fechas debe coincidir con la que se enviará.
- UpcCode es un string de 12 dígitos (puede empezar por cero).

## Alcance

1. Estructura: rutas del listado y del detalle (propón `products` y `products/[id]`, y si el detalle es página o panel), componentes (tabla, fila, estados, acciones por rol) y utilidades de formato (fecha y UPC). Qué se crea ahora y qué se difiere al plan 11.
2. Obtención de datos: el listado se pide una sola vez al cargar. Decide cómo se comparte y se reutiliza en el plan 11 (estado en contexto o en un hook, recarga tras escritura) sin añadir librerías de datos. Define estados de carga, vacío, error y reintento, con el mensaje de la API visible. Qué pasa con 401 (ya lo trata el cliente) y errores de red.
3. Tabla con shadcn/ui: columnas, orden por defecto, comportamiento en 360 px (scroll horizontal propio, sin desbordar la página), valores nulos (`—`) y accesibilidad (cabeceras, caption, foco). Etiqueta visual de rol ya existe en la barra; no se repite. Filtro de texto: indica si cuesta poco y aporta, pero no lo incluyas si no encaja en el tiempo; márcalo como opcional.
4. Formato de fechas: decide y justifica cómo se muestran (UTC o zona local), teniendo en cuenta que el formulario devolverá el mismo valor a la API. Propón mostrar el formato ISO sin milisegundos o uno legible en UTC, indicando la zona, para evitar desfases con la hora local de Colombia. Define una única función de formato reutilizable.
5. UpcCode: mostrarlo siempre como string de 12 dígitos tal como lo devuelve la API, sin convertirlo a número en ningún punto del Front.
6. Detalle: todos los campos del contrato, con etiquetas legibles, botón de volver, y estado 404 con mensaje claro y enlace al listado. `:id` no numérico: define el comportamiento.
7. Roles: cómo se decide qué acciones se muestran (datos de la sesión del plan 09), dónde se centraliza esa lógica para que el plan 11 la reutilice (por ejemplo un hook o componente `CanWrite`), y recordatorio explícito de que ocultar no es seguridad, porque la API responde 403. Deja el punto de extensión para los botones Crear, Editar y Eliminar, sin construirlos. Para el manager, la columna de acciones no debe aparecer ni dejar un hueco vacío.
8. Reemplazo de la página temporal y limpieza de lo que ya no se necesita.
9. Verificación en el contenedor con la API en marcha: como admin y como manager, listado con el total real de productos (cifra del contrato o de la BD), valores nulos, UPC con cero inicial (`010433218194`, si existe) sin perder el cero, fechas coherentes, detalle existente, Id inexistente (404 claro), `:id` no numérico, manager sin acciones de escritura en la interfaz, token inválido (vuelve al login), API caída (error con reintento), revisión a 360 px y escritorio, `npm run lint` y `npm run build`.

## Proceso

1. Hazme primero las preguntas que necesites (máximo 3, agrupadas). Espera mi respuesta.
2. Genera `ia/planes/10-plan-productos-lectura-web.md` con: decisiones y justificación breve; estructura; wireframe ASCII de listado y detalle; forma de compartir el listado con el plan 11 (marcada como contrato); formato de fechas y UPC; pasos numerados, cada uno con qué se hace, archivos, verificación y commit en Conventional Commits, y cada uno commiteable por separado (por ejemplo: utilidades de formato, obtención de datos, tabla, detalle, control por rol, limpieza); riesgos y trampas; puntos para la defensa; supuestos para el README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No planifiques crear, editar ni eliminar, salvo los puntos de extensión descritos.
- No leas ni modifiques `api/`. Si el contrato `07` es incompleto (forma del producto, campos nulos, errores), señálalo aparte y espera mi respuesta.
- No pises la dirección visual del plan 09; reutilízala.
- Si algo es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- No modifiques archivos del repo en esta fase.
- Para Next.js y shadcn/ui consulta la documentación oficial vigente de las versiones instaladas, no ejemplos de memoria.
