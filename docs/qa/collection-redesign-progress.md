# Rediseño de Colección

Base local `dbed7b4487f08626946f3a8700c8138d166d8b21`. Rama `feat/collection-redesign`. Mock en `http://127.0.0.1:3026`. Las capturas se guardaron en `.qa/collection-review/`. Las capturas `after-dense-*` usan 72 registros de prueba para llenar la matriz.

## Bloque 1

- El título semántico sigue disponible. El control metálico izquierdo busca álbumes guardados por título y artista con 180 ms de debounce. Las coincidencias por título tienen prioridad, los filtros se combinan y abrir una ficha conserva consulta y foco.
- El VFD de escritorio reserva 76 px frente a los 128 px de la base. Se compactaron el marco y los bancos de controles. El diseño estrecho conserva su reserva anterior.
- Se reutiliza JewelCaseFront. Se elige el mayor tamaño de caja hasta 164 px que permite cuatro filas completas. En el mock denso entran cuatro a 1440×900 y 1920×1080, con cajas de 108,75 y 157,25 px. A 1280×720 y 1366×768 entran tres filas con cajas de 101 y 118,25 px. En ventanas bajas manda la altura útil y se pagina el resto.
- El PDF FIXES se leyó como referencia de densidad y apilamiento. Se mantuvo la superficie metálica para el control local. Referencias de interacción y contraste [Roon](https://help.roonlabs.com/portal/en/kb/articles/albums) y [WCAG](https://www.w3.org/TR/WCAG22/).
- Baseline de regreso desde Artista y filtros verde sobre el mock previo. Pasaron las tres pruebas de geometría dirigidas y el recorrido de buscador local, regreso y transporte.

## Bloque 2

- El desplazamiento real del rail y los botones de página comparten la posición en columnas. El grab comienza al superar un umbral y termina en la columna más cercana. Un arrastre iniciado sobre una portada no abre su ficha.
- La ficha abre con doble clic de mouse, Enter, Espacio o un toque. La última página muestra una ventana llena cuando el catálogo tiene suficientes discos, incluso si el salto final es más corto.
- El recorrido E2E con 163 discos verifica el arrastre, el retorno desde la ficha, la selección con teclado y la última página. La grabación está en `.qa/collection-review/grab-final/`.
- Pasaron tipado y 323 pruebas unitarias. La prueba amplia del shell global a 1280 px falla también en la base al buscar el control anterior `Play/Pause` durante su preparación.

## Próximos bloques

- Bloque 3. Spotify enriquece automáticamente a partir del artista y mantiene su procedencia. La búsqueda de verificación sigue disponible para cobertura incompleta. Investigué la API de [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) y su [límite de peticiones](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting). Como siguiente paso, evaluar release group y barcode con fixtures ambiguos antes de invocar un proveedor alternativo. La validación de clasificación con una cuenta real queda pendiente.
- Bloque 4. Pendiente del modelo de géneros y subgéneros. El PDF de referencia muestra pilas de portadas. La implementación debe conservar controles independientes para abrir un álbum y aplicar el filtro.

La primera regresión del frente detectó un desplazamiento vertical del equipo al reducir la altura del shell. Se desacopló la altura de la escena física de la reserva del VFD. La prueba de geometría de Deck y Split pasó al repetirla, y la suite unitaria pasó con 322 pruebas.
