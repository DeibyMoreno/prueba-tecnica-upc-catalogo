Eres un arquitecto de software senior especializado en Next.js. Vamos a planificar (NO a escribir código todavía) SOLO la autenticación del Front de una prueba técnica: cliente de API base, layout mínimo, login, sesión, protección de rutas y logout. Todavía no entran listado, detalle ni formulario de productos.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/07-contrato-api.md`, `ia/planes/07-anexo-diferencias.md`, `ia/planes/08-plan-bootstrap-web.md`, `docker-compose.yml`, `.env.example` y la estructura actual de `web/`. El contrato `07` es tu ÚNICA fuente sobre la API: no leas `api/`. El Front no debe depender de los posibles bugs de la API que señala el anexo.

## Contexto

- Next.js (React, TypeScript, App Router) en `web/`, en Docker en el puerto 3001. El plan 08 ya está construido. La API corre en el 3000.
- El login es `GET /auth/login?username=&password=` y devuelve `{ accessToken }`. Usuarios de prueba en el contrato.
- Las llamadas a la API se hacen desde el navegador, porque el token vive en `localStorage`.
- Commits pequeños (Conventional Commits), cada paso deja el proyecto funcionando. Poco tiempo: simple y defendible, sin librerías que no se justifiquen.

## Requisitos del enunciado

- Pantalla de login y logout. Token en `localStorage` para mantener la sesión entre recargas.
- Cada petición lleva `X-Jwt-Secret` (desde `NEXT_PUBLIC_JWT_SECRET`), incluido el login. Token en `Authorization: Bearer` en los GET, en el campo `token` del body en crear y editar, y en el borrado según el contrato.
- Credenciales inválidas: la API responde 401 distinguiendo usuario inexistente de contraseña incorrecta; el Front muestra ese mensaje.
- Sin token o token inválido, la API responde 401: el Front vuelve al login. El 403 del manager lo trata el cliente de API; ocultar acciones al manager se hace en los planes 10 y 11.
- El token no expira: no hay renovación que construir.

## Requisitos intencionales del cliente

No los corrijas; solo anótalos para el README, sección Supuestos: login por GET con la contraseña en la URL, secreto enviado desde el navegador, token en `localStorage` y token en el body.

## Skill de diseño

- Usa la skill `frontend-design` para las decisiones visuales (paleta, tipografía, jerarquía y texto de errores, estados vacíos y botones). Comprueba si está disponible en opencode (skills reconocidas y rutas donde las busca, según su documentación vigente).
- Si NO está disponible, no la instales ahora (esta fase es solo planificación). Dime la ruta y la fuente oficial, e inclúyela como paso 0 del plan indicando si se versiona. Yo la instalaré tras revisar su contenido.
- Mis límites mandan sobre la skill: interfaz sobria de aplicación administrativa, sin animaciones decorativas, sin fuentes externas, sin librerías de componentes, sin modo oscuro, poco tiempo. Úsala para la calidad de ejecución, no para buscar una identidad llamativa. Omite las capturas de pantalla.
- Entrega un plan de diseño de máximo una página: paleta de 4 a 6 colores hex con nombre (más rojo de error y verde de éxito), tipografía y roles, un wireframe ASCII por pantalla y principios. Será la dirección fija que reutilizan los planes 10 y 11.

## Alcance

1. Estructura de `src/`: cliente de API, sesión, contexto, login, tipos, componentes de interfaz (por ejemplo `components/ui/`: ahora botón, campo y alerta; la tabla y el modal de confirmación se difieren). Rutas con grupos: zona pública (`login`) y zona protegida (`products`).
2. Cliente de API único, reutilizado por los planes 10 y 11:
   - Base URL y `X-Jwt-Secret` en toda petición; token según el tipo de request; `cache: "no-store"` (sobre todo en el login).
   - Errores normalizados según la forma del contrato (código, mensaje y campo si aplica) para que la UI muestre el mensaje exacto de la API.
   - El 401 del login muestra el mensaje en el formulario SIN redirigir; el 401 de una ruta protegida limpia la sesión y redirige a `/login`. Define también el 403 y los errores de red (API caída).
   - Define la INTERFAZ PÚBLICA exacta (funciones, parámetros, tipos de retorno y de error), marcada como contrato compartido con los planes 10 y 11.
3. Login: formulario con validación mínima, `type="password"`, estado de carga, labels visibles y errores accesibles (`aria-live`). Parámetros con `encodeURIComponent` y por qué. Decodificación del payload del JWT (base64url, UTF-8, token mal formado) solo para obtener usuario y rol de la UI, sin verificar firma. Redirección tras login y qué pasa si ya hay sesión. Ni usuario ni contraseña se guardan ni se registran en ningún sitio.
4. Sesión: clave de `localStorage` y qué se guarda (justifica, sabiendo que el rol decodificado es manipulable y solo sirve para la interfaz). Lecturas y escrituras en `try/catch`. Contexto de React con `token`, `user`, `login()`, `logout()` y `loading`. Sincronización entre pestañas: ¿vale la pena o es sobreingeniería?
5. Protección de rutas: qué componentes son de cliente y por qué; cómo evitar el desajuste de hidratación y el parpadeo hacia `/login` al recargar (estado `loading`); componente o layout que protege la zona privada sin mostrar contenido ni hacer peticiones sin token. Explica por qué `middleware` no puede proteger con este esquema y que la protección real la pone la API. Redirección de `/` según haya sesión. Evita bucles de redirección con un token inválido guardado. Consulta la documentación vigente de `next/navigation`.
6. Layout y diseño: layout raíz y barra de la zona privada (título; usuario con etiqueta de rol de color distinto para admin y manager; botón de cerrar sesión), contenedor centrado con ancho máximo para alojar después una tabla con scroll horizontal propio, estados que toda pantalla cubre (cargando, vacío, error, éxito), responsivo desde 360 px y accesibilidad básica (labels, foco visible, teclado). Tabla de tokens y lista de componentes base.
7. Logout: descarta el token, limpia el contexto, vuelve a `/login`; el botón "atrás" no debe revelar contenido privado.
8. Página `products` temporal (título, usuario, rol y cerrar sesión) solo para verificar el flujo; la reemplaza el plan 10. Si queda la página de prueba de conectividad del plan 08, indica cuándo se elimina.
9. Verificación, con el Front en el contenedor y la API en marcha: login correcto con admin y manager (redirección, token guardado, rol visible); usuario inexistente y contraseña incorrecta (mensaje distinto, sin redirigir); recarga con sesión (sin parpadeo); acceso a la zona privada sin token; token editado a mano (401 y sesión limpia, sin bucle); logout y botón "atrás"; pestaña de red (`X-Jwt-Secret` presente, credenciales codificadas, sin caché); API caída (mensaje claro); revisión visual a 360 px y escritorio; `npm run lint` y `npm run build`.

## Proceso

1. Hazme primero las preguntas que necesites (máximo 5, agrupadas): estado de sesión, protección de rutas, qué guardar en `localStorage`, tratamiento del 403, y lo que no puedas inferir. Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/09-plan-auth-web.md` con: decisiones y justificación breve; plan de diseño; estructura de carpetas; interfaz pública del cliente de API; diagrama de flujo en texto (login, carga con sesión guardada, petición con 401, logout); tabla de errores del Front (situación, qué se muestra, qué pasa con la sesión); pasos numerados, cada uno con qué se hace, archivos, verificación y commit en Conventional Commits, y cada uno commiteable por separado (por ejemplo: utilidades JWT y storage, cliente de API, contexto, componentes base, login, protección de rutas, barra con logout, página temporal, limpieza); riesgos y trampas; puntos que me preguntarán en la defensa; supuestos para el README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No planifiques listado, detalle ni formulario, salvo la interfaz del cliente de API.
- No leas ni modifiques `api/`. Si el contrato `07` es incompleto o contradictorio (por ejemplo, el payload del JWT o los mensajes de error), señálalo aparte y espera mi respuesta.
- No reabras decisiones del plan 08; si hay un problema real, señálalo aparte.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- No modifiques archivos del repo en esta fase.
- Para Next.js y React consulta la documentación oficial vigente de la versión instalada, no ejemplos de memoria.
