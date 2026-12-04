Eres un arquitecto de software senior especializado en Next.js. Vamos a planificar (NO a escribir código todavía) SOLO eliminar productos en el Front de una prueba técnica: botón, confirmación y llamada a la API.

Lee primero: `AGENTS.md`, `ia/planes/07-contrato-api.md`, `ia/planes/07-anexo-diferencias.md`, `ia/planes/09-plan-auth-web.md` (interfaz del cliente de API), `ia/planes/09b-plan-ui-forms-web.md`, `ia/planes/10-plan-productos-lectura-web.md`, `ia/planes/11-plan-productos-crear-editar-web.md` y el código actual de `web/`. El contrato `07` es tu ÚNICA fuente sobre la API: no leas `api/`. Si el 10 o el 11 aún no están construidos, dime qué archivos supones.

## Contexto

- Next.js (App Router, TypeScript) en Docker (puerto 3001), con login, sesión con rol, cliente de API, shadcn/ui, Sonner, listado compartido y control por rol (`CanWrite` o equivalente) ya definidos en los planes anteriores.
- Commits pequeños (Conventional Commits), cada paso deja el proyecto funcionando. Poco tiempo: lo mínimo que cubra el enunciado.

## Requisitos del enunciado

- Un producto del listado se elimina pidiendo confirmación; al confirmar, desaparece del listado.
- El borrado en la API es `GET /products/:id/delete` (ver contrato), sin body: el token va en `Authorization: Bearer` y se envía también `X-Jwt-Secret`. No puede ser un `<a href>` ni una navegación del navegador, porque no enviaría esos headers: se hace con `fetch` desde el cliente de API.
- Solo el admin ve la opción de eliminar. Si un manager lo intentara, la API responde 403. Ocultar no es seguridad.
- Un Id inexistente devuelve 404 con mensaje claro.

## Requisitos intencionales del cliente

No los corrijas; solo anótalos para el README, sección Supuestos: el borrado mediante un GET y el token en `Authorization` por no haber body.

## Alcance

1. Cliente de API: si no existe un método para el borrado, define uno mínimo en el mismo módulo, con la misma normalización de errores. Verifica en el contrato qué responde la API en éxito.
2. Confirmación con `AlertDialog` de shadcn/ui: muestra la descripción y el UPC del producto, botón de peligro con estado de carga, sin doble clic, accesible por teclado, con el foco devuelto al cerrar. Cómo se añade el componente dentro del contenedor (`docker compose exec web ...`, sin modo interactivo), consultando la documentación vigente.
3. Botón "Eliminar" en cada fila (solo admin), reutilizando el control por rol del plan 10. Opcional, solo si cuesta casi nada: el mismo botón en el detalle, volviendo al listado tras borrar.
4. Resultado: en éxito, cerrar el diálogo, toast y quitar el producto del listado compartido (sin pedirlo de nuevo si el plan 10 lo permite). Errores: 404 (toast claro y quitarlo del listado), 403 (toast con el mensaje de la API), red o inesperado (toast con el mensaje de la API, sin cerrar el diálogo para poder reintentar). El 401 ya lo trata el cliente.
5. Verificación en el contenedor con la API en marcha: eliminar como admin (desaparece y el total baja en uno); cancelar; borrar un producto ya eliminado en otra pestaña (404 manejado); manager sin botón; la pestaña de red muestra `Authorization` y `X-Jwt-Secret`; sin doble envío; `npm run lint` y `npm run build`. Para probar, usar un producto creado con el formulario del plan 11, no uno del CSV.

## Proceso

1. Hazme primero las preguntas que necesites (máximo 3, agrupadas). Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/12-plan-productos-eliminar-web.md` con: decisiones y justificación breve; archivos a crear o tocar; pasos numerados, cada uno con qué se hace, verificación y commit en Conventional Commits, y cada uno commiteable por separado (por ejemplo: método de borrado en el cliente de API, diálogo de confirmación, botón por rol, manejo de errores); riesgos y trampas; puntos que me preguntarán en la defensa; supuestos para el README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No planifiques nada fuera de eliminar.
- No leas ni modifiques `api/`. Si el contrato `07` es incompleto (respuesta del borrado, errores), señálalo aparte y espera mi respuesta.
- No reabras decisiones de los planes anteriores ni pises la dirección visual del plan 09.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- No modifiques archivos del repo en esta fase.
- Para Next.js y shadcn/ui consulta la documentación oficial vigente de las versiones instaladas, no ejemplos de memoria.
