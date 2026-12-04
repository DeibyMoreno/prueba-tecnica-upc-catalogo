Eres un arquitecto de software senior especializado en Next.js. Vamos a planificar (NO a escribir código todavía) SOLO la incorporación de librerías de interfaz y formularios al Front ya construido de una prueba técnica: React Hook Form + Zod para formularios, y shadcn/ui + Sonner para la interfaz. Después se migra el login. Todavía no entran listado, detalle ni formulario de productos (planes 10 y 11), que ya se construirán con estas librerías.

Lee primero: `AGENTS.md`, `ia/planes/09-plan-auth-web.md` (en especial el plan de diseño, los tokens y la interfaz del cliente de API), `ia/planes/08-plan-bootstrap-web.md`, `ia/planes/07-contrato-api.md` (solo los errores y la validación del login), `docker-compose.yml` y el código actual de `web/` (`package.json`, `src/components/ui/`, `globals.css`, el login, el cliente de API y el layout).

## Contexto

- Next.js (App Router, TypeScript) en `web/`, en Docker (puerto 3001) con `node_modules` en un volumen. Los planes 08 y 09 ya están construidos.
- Esto cambia una decisión del plan 09 ("sin librerías de componentes"): decisión mía, no la reabras. Anótala como cambio para el README.
- Commits pequeños (Conventional Commits), cada paso deja el proyecto funcionando. Poco tiempo: lo mínimo que cubra el enunciado.

## Alcance

1. Verificación de versiones, en la documentación oficial vigente (no de memoria): versión de Next.js, de React y de Tailwind del proyecto; compatibilidad de shadcn/ui con ellas y su CLI no interactivo; versión actual de Zod y de `@hookform/resolvers` y su compatibilidad entre sí y con React Hook Form; cómo se integra Sonner en shadcn/ui. Si algo es incompatible, dímelo antes de planificar.
2. Instalación dentro de Docker: comandos exactos con `docker compose exec web ...` (`node_modules` vive en un volumen), cómo evitar prompts interactivos del CLI de shadcn, y si hay que reconstruir la imagen o reiniciar el volumen.
3. shadcn/ui: configuración inicial sin pisar mi diseño. El `init` modifica `globals.css`: indica cómo se MAPEAN mis tokens del plan 09 (paleta, radio, tipografía) a las variables de shadcn y que no se pierda mi dirección visual. Componentes a añadir ahora (los mínimos: `button`, `input`, `label`, `form`, `sonner`, `alert`, `card`) y cuáles se difieren a los planes 10 y 11 (`table`, `dialog` o `alert-dialog` para confirmar el borrado, `select`, `badge`).
4. Duplicados: qué se hace con mi botón, campo y alerta de `components/ui/` frente a los de shadcn. Propón la migración (reemplazar, eliminar lo sobrante y conservar solo lo que shadcn no cubra) y los imports a actualizar.
5. Sonner: dónde se monta el `Toaster`, y política de uso para que sea coherente en toda la app: toast para éxito (producto creado, editado, eliminado) y errores de red o inesperados; los errores de campo y el 401 del login SIGUEN inline y accesibles (`aria-live`), porque el usuario debe saber qué corregir. Cómo se integra con el cliente de API para mostrar el mensaje exacto de la API.
6. React Hook Form + Zod: estructura de los esquemas (carpeta, nombres), cómo se conecta Zod con el formulario de shadcn, y cómo se muestran los errores de la API en los campos (`setError`) además de los del esquema. Pauta para los esquemas del plan 11 (UpcCode de 12 dígitos como string, categoría y subcategoría obligatorias, fechas ISO, campos de auditoría) sin construirlos todavía.
7. Migración del login a React Hook Form + Zod + componentes de shadcn, conservando TODO el comportamiento ya verificado: el 401 del login muestra el mensaje de la API en el formulario sin redirigir, `encodeURIComponent`, estado de carga, accesibilidad, redirección tras login y que ni usuario ni contraseña se guarden ni se registren.
8. Verificación en el contenedor: login correcto con admin y manager; usuario inexistente y contraseña incorrecta (mensaje distinto, sin redirigir); validación de campos vacíos; un toast de prueba temporal (y su eliminación); aspecto coherente con mis tokens; revisión a 360 px; `npm run lint` y `npm run build`; hot reload sigue funcionando.

## Proceso

1. Hazme primero las preguntas que necesites (máximo 3, agrupadas). Espera mi respuesta.
2. Genera `ia/planes/09b-plan-ui-forms-web.md` con: versiones verificadas y decisiones; comandos exactos de instalación en Docker; mapeo de tokens a variables de shadcn; política de toasts frente a errores inline; pautas de esquemas Zod para el plan 11; pasos numerados, cada uno con qué se hace, archivos, verificación y commit en Conventional Commits, y cada uno commiteable por separado (por ejemplo: dependencias, init de shadcn y mapeo de tokens, componentes base, Toaster, migración del login, limpieza de duplicados); riesgos y trampas; supuestos para el README.

## Reglas

- No generes código de implementación; comandos y fragmentos cortos de configuración sí.
- No planifiques todavía listado, detalle ni formulario de productos.
- No leas ni modifiques `api/`.
- No pises mi dirección visual del plan 09: la adaptas, no la reemplazas.
- Si algo es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- No modifiques archivos del repo en esta fase.
- Para Next.js, Tailwind, shadcn/ui, Sonner, React Hook Form y Zod consulta la documentación oficial vigente; no uses ejemplos de memoria.
