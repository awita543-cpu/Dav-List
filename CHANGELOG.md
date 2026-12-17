# Changelog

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
