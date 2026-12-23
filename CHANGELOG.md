# Changelog

## v1.22.1

### Correcciones AfterDav
- Corregido el error de permisos al abrir la sección AfterDav y generar códigos.
- Los rangos, códigos y membresías solo se pueden consultar y modificar con la cuenta del Owner.

## v1.22.0

### Membresías AfterDav
- Nueva sección AfterDav en el panel del Owner.
- Códigos de 6 dígitos con rango, duración, usos y fecha límite de canje.
- Membresías: cambiar rango, suspender, reactivar, revocar, extender o hacer ilimitadas.
- Rangos FREE, PRO, PREMIUM y ULTRA con nombre, color, descripción y límite de ticks editables.

## v1.21.0

### Imágenes y modo horizontal
- En pantallas anchas, el menú lateral ya no tapa la parte izquierda del contenido.
- Las fichas de niveles muestran la foto completa, sin recortes, en vertical y en horizontal.
- Los banners de los jugadores se ven completos en su ficha.
- Las miniaturas de niveles se muestran enteras (se puede volver al estilo relleno en Ajustes).

### Unrated renovada
- Nuevo diseño acorde con el resto de la web, con resumen de la lista y top 3 destacado.
- Búsqueda, orden, favoritos, nivel al azar y tres vistas: tarjetas, filas y cuadrícula.
- Ficha de cada nivel con foto completa, descripción, jugadores, vídeos y navegación al anterior y siguiente.
- Los niveles unrated aparecen en la búsqueda rápida.

### Ajustes
- **Perfiles rápidos**: Minimalista, Rendimiento, Lectura cómoda y Vitrina.
- **Listas**: vista independiente para jugadores, demons y unrated; elige qué datos mostrar y cuántos por página.
- **Navegación**: sección y dificultad iniciales, recordar filtros, botones flotantes, confirmación de enlaces externos y avisos de conexión.
- **Accesibilidad**: alto contraste, fuente sencilla, enlaces subrayados y controles táctiles grandes.
- **Aspecto**: fondo negro OLED y luz cálida manual o automática.
- **Sincronización** de ajustes entre dispositivos al iniciar sesión.
- El espaciado, las esquinas y las animaciones reducidas ahora también se aplican a los rankings de la portada.

## v1.20.0

### Seguridad
- Protecciones reforzadas en cuentas, nombres de usuario y envío de récords.
- Límite de envíos seguidos para frenar el spam.
- Cabeceras de seguridad en toda la web.
- Actualización de Next.js con parches de seguridad.

### Requiere
- Ejecutar `supabase/migration-v1.20.0.sql` en Supabase.

## v1.19.0

### Portada
- **Menú arriba**: en vertical queda fijo en la parte superior.
- **Botón de Discord** junto a la descarga del mod.
- **Estilo de nivel**: esquinas cortadas, pinchos en la cabecera y barra de progreso de puntos respecto al primer puesto.
- **Animaciones** al entrar, tocar y cambiar de sección.
- Los botones de búsqueda y ajustes ya no se superponen.

## v1.18.0

### Portada reconstruida
- **Por secciones**: Jugadores, Demon List, Enviar récord y Créditos se abren por separado desde el menú.
- **Nuevo ranking**: el top 3 son tarjetas grandes con el banner de fondo y el resto, filas compactas.
- **Banners visibles**, banderas en su tamaño y etiquetas legibles.
- **Nueva paleta** oscura que respeta tus colores de nombre.

## v1.17.0

### Interfaz renovada
- **Estilo arcade**: fondo azul, títulos gigantes, bloques con contorno grueso, botones amarillos y podio a todo color.
- **Vertical**: barra flotante de navegación en la portada y rankings en fichas.
- **Horizontal**: barra superior fija en lugar del menú lateral, portada dividida y rankings en dos columnas.

## v1.16.0

### Rediseño de la interfaz
- **Nueva identidad visual**: fondo índigo con cuadrícula, tipografías nuevas, filas separadas, botones con relieve y tu color de tema como acento.
- **Vertical**: en la portada, la navegación pasa a una barra inferior deslizable, los rankings se muestran como fichas y el podio se presenta centrado.
- **Horizontal**: menú lateral fijo, jugadores y demons en dos columnas en pantallas anchas y diseño compacto para móviles girados.

## v1.15.0

### Añadido para usuarios
- **Búsqueda rápida**: `Ctrl+K` (o `/`, o el botón ⌕) abre un buscador global de jugadores, niveles y páginas, con teclado.
- **Favoritos** ★ en la Demon List y filtro "Favoritos" (se guardan en tu dispositivo).
- **Filtro por país** y contador en la lista de jugadores. Los enlaces de la búsqueda rápida abren la lista ya filtrada.
- **Borrador automático** del formulario de envío de récords: si cierras la página o se cae la conexión no pierdes lo escrito. Botón para descartarlo.
- **Botón volver arriba** y aviso de pérdida y recuperación de conexión.

### Añadido para admins y owner
- **Bandeja**: buscador, aviso de **posible duplicado** (mismo vídeo o mismo jugador y nivel) y **plantillas de respuesta** con un clic al aprobar o rechazar. El owner crea y elimina plantillas.
- **Panel**: el título de la pestaña muestra los envíos pendientes, la bandeja se actualiza sola cada minuto y `Alt+1…9` cambia de pestaña.

### Requiere
- Ejecutar `supabase/schema.sql` completo (o `supabase/migration-v1.15.0.sql`) en Supabase **antes** de subir el código. Crea `reply_templates` y varios índices.

## v1.14.0

### Cambiado
- **Vídeos: límite otra vez en 50 MB** (por defecto, en el bucket y en Ajustes del sitio). El owner puede seguir cambiándolo en *Ajustes → Envío de récords*; para pasar de 50 MB Supabase debe permitirlo (plan Pro).

### Añadido
- **Banners borrosos en el top de demons**: el top (3 por defecto) de **cada** lista (Extreme, Insane, Hard, Medium, Easy) y de **Unrated** usa la imagen del nivel como banner borroso, en la portada, en `/demons` y en `/unrated`. Se cambia o se apaga (0) en *Ajustes → Listas y apariencia*. Respeta la preferencia “banners” de cada visitante.
- **Mensajes privados** (Mi cuenta → ✉ Mensajes): los usuarios pueden escribirse entre sí con texto, fotos y vídeos. Aviso visible de que el owner puede revisarlos. Límite por minuto y por día, interruptor global y silencios.
- **Mensajes y regalos del owner**: en *Admin → ✉ Mensajes* el owner escribe a una persona o a **todos**, con foto, vídeo y **puntos de regalo**. Quien lo recibe pulsa *Reclamar puntos* y se suman a su jugador (una sola vez).
- **Poderes solo del owner (chat)**: ver **todos** los mensajes privados (quién escribe a quién, con fotos y vídeos), filtrar, borrar mensajes y sus archivos, silenciar/des-silenciar usuarios, apagar los DMs, límite diario por usuario y tamaño máximo de archivos.

### Requiere
- Ejecutar `supabase/migration-v1.14.0.sql` (o el `schema.sql` completo) en Supabase **antes** de subir el código. Crea las tablas `user_messages` y `chat_mutes`, las funciones `chat_*` y el bucket privado `dav-chat`.

## v1.13.0

### Arreglado
- **Lista unrated**: ahora el orden sigue a los puntos (más puntos = mejor puesto). Si le bajas los puntos al Top 1 por debajo del Top 2, baja solo. También hay modo manual, con botones ↑ ↓ y un campo "Mover al puesto" que ya funcionan aunque hubiera puestos repetidos.

### Añadido
- **Preferencias de usuario** (⚙): color propio, fondo (resplandor, aurora, cuadrícula, liso), tarjetas sólidas o de cristal, esquinas, tamaño de texto, espaciado, banners y brillo del podio, modo de pantalla (automático, ordenador, móvil), barra fija, animaciones completas/reducidas/apagadas y efecto de onda.
- **Sonidos de clic** (sin archivos, generados en el navegador): 4 estilos, volumen, sonidos al abrir ventanas, de éxito y de error, y sonido al pasar el cursor opcional.
- **Animaciones**: entrada escalonada de filas y tarjetas, elevación al pasar el cursor, onda al pulsar, medallas flotantes.
- **Modo ordenador**: barra superior fija con desenfoque, portada en dos columnas, listas completas en rejilla, panel admin con barra lateral y más ancho de página.
- **Top 1-5 resaltado** también en Demon List (portada y `/demons`) y en Unrated, con medallas y colores oro, plata y bronce.
- **Vídeos más grandes**: el tamaño máximo es configurable por el owner (por defecto 200 MB) y el bucket acepta hasta 2 GB. Mensajes de error claros.
- **Admin más cómodo**: "Dar puntos rápido" (buscador, botones +1 +5 +10…, vista previa y Deshacer), botones de cantidad en cada jugador, pestaña recordada y menú lateral.
- **Centro de mando del owner**: resumen con estadísticas, controles rápidos (abrir/cerrar envíos y registro, anuncio, mantenimiento), puntos masivos (todos, top N, por país o con 0 puntos), exportar CSV, herramientas (desbanear a todos, reordenar unrated), buscador y borrado del registro de actividad.
- **Nuevos ajustes del sitio**: tamaño máximo de vídeo, orden de unrated, resaltado de top en demons/unrated, portada en dos columnas y mostrar/ocultar el enlace de Administración.

### Requiere
- Ejecutar `supabase/schema.sql` completo (o `supabase/migration-v1.13.0.sql`) en Supabase **antes** de subir el código.
- Para vídeos de más de 50 MB: Supabase → Storage → Settings → *Upload file size limit* (requiere plan Pro).

## v1.12.0

### Añadido
- **Lista Hard**: nueva dificultad entre Insane y Medium, con su propio Top 1, pestaña en la portada y en `/demons`, y selector al añadir o mover niveles en el panel.
- **Niveles sin rate con puntos**: cada nivel de la lista unrated tiene sus propios puntos (se editan en el panel, pestaña *Sin rate*). La pestaña pública `/unrated` los muestra.
- **Completar niveles sin rate**: desde *Sin rate* puedes marcar como completado a cualquier jugador, con o sin puntos, con puntos propios y con vídeo. También se pueden añadir desde las runs del jugador. Los puntos entran solos en el ranking.
- **Runs con o sin puntos**: al añadir o editar una run eliges si da puntos o no, y puedes poner puntos propios para esa run (vacío = los del nivel). La ficha del jugador muestra "Sin puntos" cuando no suma. Al aprobar un envío, si escribes 0 puntos la run se registra sin puntos, y si escribes otra cantidad queda como puntos propios de esa run.
- **Bandeja con niveles sin rate**: al aprobar un envío se puede registrar la run en un nivel de la Demon List o en uno sin rate.
- **Ajustes del sitio rediseñados**: secciones con icono y explicación en lenguaje sencillo, buscador de ajustes, interruptores Activado/Desactivado, marca de "sin guardar", botón "Volver al valor original", barra fija con Guardar y Descartar, aviso al salir con cambios sin guardar y etiqueta 👑 en lo que solo puede cambiar el owner.
- **Ayuda en cada pestaña del panel**: una línea que explica para qué sirve la pestaña en la que estás.
- **Nuevas opciones del owner**: cuántos jugadores y niveles se ven en la portada, mostrar u ocultar los contadores, pedir o no las reglas al entrar, vídeo obligatorio u opcional al enviar, si las runs nuevas dan puntos por defecto, puntos por defecto de un nivel sin rate y mostrar u ocultar fechas y botón de vídeo en las runs.

### Cambiado
- En el perfil, el porcentaje grande de una run ahora muestra el rango real (por ejemplo, 65–100%). Si la run empezó en 0 se ve solo el final (100%).
- Ya no se muestran "Sin descripción", "Creador desconocido" ni el guion del creador: si no hay dato, no se escribe nada.
- Las runs de niveles sin rate aparecen en el perfil con la etiqueta "Sin rate".
- La vista `player_rankings` y la función `player_set_rank` calculan los puntos con las runs que dan puntos, los puntos propios de cada run y los niveles sin rate.
- Los nombres de las pestañas del panel llevan icono y la pestaña *Unrated* pasa a llamarse *Sin rate*.

### Arreglado
- En el móvil ya no aparece el cuadrado azul al tocar botones, filas, pestañas y tarjetas.

### Requiere
- Ejecutar `supabase/schema.sql` completo (o `supabase/migration-v1.12.0.sql`) en Supabase **antes** de subir el código.

## v1.11.0

### Añadido
- **Podio en el ranking de jugadores** (portada y `/jugadores`): el top 1, 2 y 3 se ve en oro, plata y bronce, con foto, medalla, nombre y puntos mucho más grandes. El top 4 y 5 tiene un resaltado leve. Los banners se siguen leyendo con un overlay oscuro bajo los colores del podio. Adaptado a móvil.
- **Puntos con decimales**: los puntos de los jugadores y de los demons admiten hasta 2 decimales (por ejemplo 12,5). El panel admin redondea a 2 decimales al sumar, restar, fijar y al aprobar envíos, y toda la web muestra hasta 2 decimales.
- **Ajustes (⚙)**: botón flotante que abre un modal con fade, escala y fondo borroso. Permite elegir el tema de color: rojo (destacado), morado (original), azul, verde, naranja y rosa. Se guarda en el dispositivo, se aplica al instante y sin parpadeo al cargar. La elección del visitante manda sobre el color principal del owner.
- **Ficha ampliada**: al pulsar un jugador o un demon se abre un modal grande con imagen o banner, nombre, puntos, posición y descripción completa. Se cierra con la X, con Escape o haciendo clic fuera.
- **Perfil con las runs del jugador**: en la ficha de un jugador se ven sus mejores runs en cada demon, con la imagen del demon como fondo, el color de su nombre, su dificultad y el rango de la run (por ejemplo, de 12% a 100%) con una barra de progreso.
- **Progreso de cada run**: al enviar una run (con o sin cuenta) el jugador indica desde qué porcentaje y hasta cuál la hizo. Con menos de 100% se registra la run pero no se suman los puntos del nivel.
- **Runs en el panel admin**: en cada jugador, quien tenga el permiso *Gestionar completaciones* (el owner siempre) puede ver, añadir, editar (nivel, porcentajes, estado, vídeo y fechas), revisar (aprobar, dejar pendiente o rechazar) y borrar sus runs.
- **Revisión de envíos más completa**: en la bandeja se puede corregir el nivel donde se registra la run y los porcentajes antes de aprobar. Una run mejor ya aprobada no se sobrescribe con una peor.

### Cambiado
- `players.manual_points`, `demons.points` y `submissions.points_awarded` pasan a `numeric(10,2)`.
- La vista `player_rankings` devuelve los puntos como `numeric(12,2)` y la función `player_set_rank` trabaja con decimales.
- La función `demon_insert` recibe los puntos como `numeric`.
- Los colores del sitio ahora derivan de una sola variable (`--accent`), así que el color principal del owner y los temas cambian toda la interfaz.
- En `/demons` el número de cada nivel es su posición real, también al buscar.

### Requiere
- Ejecutar `supabase/schema.sql` completo (o `supabase/migration-v1.11.0.sql`) en Supabase **antes** de subir el código.

## v1.10.0

### Añadido
- **Banners en el ranking**: los jugadores del top configurado pueden poner su banner desde *Mi cuenta*. El owner puede poner o quitar el banner de cualquier jugador, aunque no esté en el top (por ejemplo, quienes hicieron runs en las demos).
- **Bloqueo de banner**: solo el owner puede bloquear el banner de un jugador.
- **Permiso "Poner y cambiar banners"**: los administradores no lo tienen por defecto; el owner se lo puede dar desde *Equipo*.
- **Tamaño del top configurable**: en *Sitio* el owner elige cuántos jugadores pueden poner su banner (por defecto 3).
- **Solicitudes con fechas de la run**: el jugador elige el nivel de la Demon List, de la lista Unrated u otro nivel que no esté en ninguna lista, e indica desde y hasta qué fecha hizo la run. Se ve en la bandeja.
- **Lista Unrated**: nueva pestaña pública `/unrated` y pestaña *Unrated* en el panel del owner para añadir, editar, mover y borrar niveles sin rate.

### Cambiado
- Se eliminaron los comentarios del código.

### Requiere
- Ejecutar `supabase/schema.sql` completo antes de subir el código.

## v1.9.4

### Añadido (panel Owner)
- **Pestaña Owner**: copia de seguridad en JSON, registro de actividad del equipo (quién hizo qué) y zona peligrosa (borrar envíos rechazados, borrar envíos antiguos con sus vídeos, poner a 0 todos los puntos manuales). Cada borrado pide escribir BORRAR.
- **Control del sitio** (en *Sitio*, solo owner): abrir/cerrar los envíos de récords, abrir/cerrar el registro de cuentas, máximo de cuentas por IP, aviso de mantenimiento, color principal del sitio y enlaces de Discord y YouTube.
- **Cuentas**: el owner puede cambiar la contraseña y el correo de cualquier cuenta. Las contraseñas actuales no se pueden ver.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo.
- `SUPABASE_SERVICE_ROLE_KEY` en Vercel (ya la usas para las cuentas).

## v1.9.3

### Añadido
- **Puntos a tu gusto al aprobar**: "Aprobar y asignar puntos" abre un panel donde escribes los puntos y un mensaje para el jugador. Funciona aunque el nivel no exista en la Demon List (se dan solo los puntos).
- **Mensaje al jugador**: lo ve en *Mis solicitudes* de su cuenta, con los puntos ganados. También puedes rechazar con un mensaje.
- **Vídeos incrustados en la bandeja**: los enlaces de YouTube, TikTok y Streamable se ven directamente. Los demás siguen con "Abrir enlace".

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo.

## v1.9.2

### Corregido
- **Cada lista tiene su propio Top 1**: poner un nivel en el puesto #1 de Insane, Medium o Easy ya no mueve la lista principal (Extreme). Las posiciones se cuentan por lista.
- Al pasar un nivel a otra lista queda al final de esa lista y la lista de origen se reordena sola.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo (renumera las posiciones por lista, sin perder datos).

## v1.9.1

### Añadido
- **Créditos editables con colores y enlaces**: en *Sitio* el editor de créditos tiene selector de color (pinta el texto seleccionado), botón para convertir texto en enlace y vista previa en vivo.
- **Botón “Download mod”** rojo y resaltado en la portada, con enlace editable desde *Sitio*. Por defecto lleva a la última versión de AfterDav en GitHub.
- Créditos por defecto: Creador del mod y de la lista: DavStudio · Mod: AfterDav (en rojo, con enlace).

## v1.9.0

### Añadido
- **Última conexión**: en *Cuentas* cada cuenta muestra “Conexión: hace X” y la fecha exacta. Las que llevan 7 días o más sin entrar llevan la etiqueta INACTIVA. Filtro por 7 o 30 días de inactividad.
- **Borrar cuentas** (solo owner): borrar una cuenta cuando quieras, con o sin su jugador del ranking. También hay un botón para borrar de golpe todas las cuentas inactivas del filtro.
- **Borrado automático** (solo owner): desactivado, tras 7 días o tras 30 días sin conectarse. Corre una vez al día. Nunca borra al owner, a los administradores ni a cuentas baneadas.
- **El jugador puede cambiar su nombre** desde `/cuenta`, y poner o cambiar su foto. Al crear la cuenta también puede subir su foto.
- **Bloquear el nombre**: en *Jugadores* el owner activa “🔒 Bloquear el nombre”, igual que el bloqueo de foto.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo.
- Variable `CRON_SECRET` en Vercel (cualquier clave larga) para el borrado automático, y Redeploy.

## v1.8.1

### Añadido
- **Máximo 3 cuentas por IP**. El registro ahora pasa por el servidor (`/api/signup`), que cuenta las cuentas creadas desde la misma conexión. La IP se guarda solo como hash. Al borrar una cuenta se libera su cupo. Las IPv6 se agrupan por bloque /64.

### Corregido
- Error “email rate limit exceeded” al crear cuentas o volver a entrar: el registro ya no envía correo de confirmación (la cuenta se crea verificada), así que no se gasta el límite de emails de Supabase.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo.
- `SUPABASE_SERVICE_ROLE_KEY` configurada en Vercel (ahora también la usa el registro).

## v1.8.0

### Añadido
- **Listas por dificultad**: Extreme, Insane, Medium y Easy. En la portada y en `/demons` hay pestañas para cambiar de lista, y cada nivel muestra su dificultad al lado del nombre.
- **Mover niveles de lista**: en *Demons* (admin) cada nivel tiene el selector “Mover a la lista” que se guarda al instante. Sirve para pasar a Insane los que se pusieron en Extreme por error. También hay filtros por dificultad con contador.
- Al **añadir un nivel** se elige directamente su lista.
- Cambiar la dificultad lo puede hacer el owner y cualquier administrador con el permiso “Editar demons” (se hace cumplir en la base de datos).

### Cambiado
- Todos los niveles que ya existían quedan en **Extreme**.
- La posición dentro de cada lista se cuenta por separado (#01 de Insane, #01 de Extreme…).

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo.

## v1.7.0

### Añadido
- **Jugadores con cuenta**: al crear su cuenta (nombre + país obligatorio) aparecen automáticamente en el ranking con 0 puntos. Quien ya tenía cuenta completa su perfil la primera vez que entra a `/cuenta`.
- Cada jugador puede poner/cambiar su **foto de perfil** desde `/cuenta`.
- **Solicitudes de puntos**: el jugador envía vídeo o enlace como prueba de un nivel; llegan a la Bandeja marcadas como “Cuenta vinculada” y, al aprobarlas, los puntos van a su jugador. Cada jugador ve el estado de sus solicitudes.
- **Bloqueo de foto** (opcional, por jugador): en *Jugadores* el owner activa “🔒 Bloquear la foto” y el jugador ya no puede cambiarla. El owner puede cambiar nombre, foto, puntos y banear cuando quiera.
- Un nombre que ya existe en el ranking no se vincula solo (evita suplantaciones): el owner lo vincula a mano en *Cuentas*.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql`.

## v1.6.0

### Añadido
- **Owner supremo**: la cuenta `dmmcraftoficial@gmail.com` es el owner. Tiene todos los permisos, no se puede banear ni eliminar. Se asigna automáticamente al ejecutar `schema.sql` (y al registrarse, si aún no existía).
- **Roles y permisos configurables** (pestaña *Equipo*): el owner crea cuentas de administrador desde la web (correo + contraseña), les pone el nombre de rango y color que quiera (administrador, ayudante…) y activa/desactiva 15 permisos uno por uno.
- Permisos por defecto de un administrador común: añadir jugadores, editar nombre/país, dar y quitar puntos, revisar la bandeja. No pueden banear ni eliminar jugadores, ni cambiar la foto de jugadores que no añadieron ellos (solo la de los suyos).
- Todo se hace cumplir en la base de datos (triggers + RLS), no solo en la interfaz.
- **Baneo de administradores** con razón y duración (permanente, segundos, minutos, horas, días, meses, años). El baneado pierde todos los permisos y ve “Has sido baneado por el owner” con la razón y la fecha. También se puede quitarles el rango.
- **Baneo temporal de jugadores** con razón y duración; vuelven solos al ranking cuando termina.
- **Reglas bilingües (ES/EN)**: ventana obligatoria antes de entrar; el botón de aceptar se activa solo al llegar al final. Si el owner cambia las reglas, se vuelven a mostrar. Botón “Reglas · Rules” en el menú.
- **Ver más**: si hay más de 10 jugadores o demons aparece un botón que abre `/jugadores` y `/demons`, con fichas grandes (foto grande, nombre resaltado, descripción, puntos) y buscador.
- Color de nombre y descripción editables para jugadores, y color de nombre/creador y descripción para demons.
- **Cuentas opcionales** en `/cuenta` (iniciar sesión / crear cuenta). En la pestaña *Cuentas* el owner busca cuentas por nombre, las vincula a un jugador del top (aparece ✔ y su rango), les pone rango/color, las banea o les da acceso de administrador.
- Pestaña *Sitio*: edita reglas (ES/EN), créditos, texto de portada y anuncio.
- Sección de **Créditos** en la página principal.

### Cambiado
- `staff.role` ya no está limitado a admin/moderator; el rango visible es `role_label`.
- Las estadísticas de la portada muestran el total real de jugadores y niveles.
- `demon_insert` acepta descripción y colores.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` completo.
- Variable de servidor `SUPABASE_SERVICE_ROLE_KEY` en Vercel (solo para crear cuentas y cambiar contraseñas desde *Equipo*).
- Subir los archivos a la rama que despliega Vercel.

## v1.5.0

### Añadido
- Reproductor de vídeo dentro de la bandeja de entrada: reproducir, pausar y adelantar.
- Botón para descargar cada vídeo enviado.
- Filtro de la bandeja: pendientes o todos los envíos, con vídeo de todas las personas.
- Selector de país con bandera en el formulario público de envío.

### Cambiado
- La descripción del envío ahora es opcional; el nombre del jugador, el nivel y el vídeo (archivo o enlace) siguen siendo obligatorios.
- Los envíos sin descripción muestran "Sin descripción" en la bandeja.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` en Supabase.

## v1.4.0

### Añadido
- Panel de administración con pestañas: Bandeja, Jugadores, Demons y Añadir.
- Fotos para jugadores y demons al crearlos o editarlos; las imágenes se optimizan a WebP antes de subirse.
- Banderas de país en el ranking público y en el panel, con selector de países.
- Editar jugadores: nickname, país, foto, sumar, restar y fijar puntos totales.
- Mover a un jugador a cualquier puesto del ranking; un nuevo Top 1 baja automáticamente al anterior al Top 2.
- Banear y desbanear jugadores; los baneados desaparecen del ranking y de la lectura pública.
- Quitar todos los puntos de un jugador y eliminar jugadores.
- Editar demons: nombre, creador, puntos, posición, imagen y visibilidad.
- Insertar un demon en cualquier posición; los demás bajan solos. Mover o eliminar un demon reacomoda la lista.
- Gestión de completaciones por demon con lista de jugadores que lo completaron.
- Miniaturas más grandes para los demons en la lista pública.
- Función `player_set_rank` y funciones `demon_insert`, `demon_move`, `demon_delete` en Supabase.

### Cambiado
- Los avisos del panel ahora aparecen como notificaciones flotantes.
- La vista `player_rankings` excluye jugadores baneados e incluye `country_code`.
- La restricción de posición única de `demons` ahora es diferible.
- El idioma de la página pasa a español.

### Requiere
- Ejecutar de nuevo `supabase/schema.sql` en el SQL Editor de Supabase.
- Subir los archivos a la rama que despliega Vercel.
