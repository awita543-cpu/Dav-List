# Changelog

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
