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

## Bloque 3

Colección muestra el catálogo primero y usa el enriquecimiento automático existente. Si existe evidencia de una edición en MusicBrainz, el álbum conserva su ID de Spotify, muestra la procedencia y evita una consulta innecesaria al artista. Para los demás discos se conserva el fallback de artista, con estados de cobertura disponibles y caché de sesión. Las familias agrupan estilos explícitos, y un género padre nunca asigna automáticamente un subgénero.

Se eligió un índice local de vínculos verificados. El servidor admite una lista JSON opcional en `CDV_MUSICBRAINZ_RELEASE_GENRES`. Cada registro tiene `spotifyId`, `releaseId` de MusicBrainz y `genres` documentados en esa edición. Cargar solo IDs provenientes de relaciones públicas verificadas de la edición y datos que se puedan reutilizar conforme a su licencia. Si un ID apunta a dos ediciones distintas, se descartan ambas correspondencias. El UPC, título, año y artistas sirven para confirmar una relación al preparar el índice. El texto por sí solo no identifica ediciones. La configuración vacía mantiene el fallback habitual. La ruta live se probó con fixtures, incluidos homónimos y vínculos conflictivos. Sigue pendiente cargar un índice real y verificar una cuenta autorizada.

| Fuente | Evaluación |
| --- | --- |
| Spotify | El campo de géneros de álbum está deprecado y llega vacío. Los géneros de artista pueden faltar. Se conserva la caché temporal existente y no se transfieren los datos de la biblioteca a clasificadores externos. [Referencia de álbum](https://developer.spotify.com/documentation/web-api/reference/get-an-album) · [Términos](https://developer.spotify.com/terms) |
| MusicBrainz | Puede distinguir una edición de su grupo, consultar por código de barras y devolver sus géneros. El servicio es gratuito para uso no comercial, sin clave, con User-Agent identificable y un promedio de una petición por segundo por IP. La licencia depende del tipo de dato. El índice local permite revisar la correspondencia y la licencia antes de incorporar registros. [API](https://musicbrainz.org/doc/MusicBrainz_API) · [Límites](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) · [Licencias](https://musicbrainz.org/doc/About/Data_License) |
| Discogs | Distingue géneros y estilos por edición, con mejores identificadores cuando el catálogo incluye códigos de barras. Su API tiene términos específicos para acceso y reutilización. No se verificó cobertura para la biblioteca de CDvicious. [Identificadores](https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers) · [Términos](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use) |
| Last.fm | Los tags de álbum son comunitarios y `album.getInfo` acepta MBID o artista y título. Requiere clave. Un tag por nombre compartido no prueba una edición. [API](https://www.last.fm/fr/api/show/album.getInfo) · [Términos](https://www.last.fm/tr/api/tos) |
| ListenBrainz | Útil para historial y conteos por grupo MusicBrainz. Esos conteos no acreditan géneros de una edición. [Grupos de ediciones](https://listenbrainz.readthedocs.io/en/latest/developers/clickhouse-release-groups.html) |

Rate Your Music se mantiene como referencia visual. No se utiliza scraping.

## Bloque 4

`CollectionGenreExplorer` reemplaza el selector de la vista de álbumes guardados. La discografía de Artista conserva su selector contextual. El explorador usa un diálogo nativo con foco inicial, Escape, restitución de foco y scroll propio. Cada pila reutiliza el acrílico de `JewelCaseFront` y reserva una zona estable para cada caja. Solo la cara se eleva. El nombre y la acción de subgéneros tienen controles independientes. Se descartó cambiar el orden de los botones al hacer hover porque la zona que activa el disco se habría movido con su portada.

El grupo muestra hasta cinco álbumes existentes, favoreciendo portadas disponibles y artistas distintos. Los filtros de año, década y búsqueda siguen aplicándose en Colección. El diálogo distingue carga inicial, vacío, cobertura parcial y error con recuperación acotada. La primera pasada detectó un aviso de vacío durante la carga del catálogo y se corrigió.

- La regresión del bloque 2 pasó con 7 E2E dirigidas y build de producción. El E2E del catálogo 3D con filtros persistentes volvió a pasar con el explorador.
- Con el mock normal se verificaron las cinco posiciones, la quinta con puntero y las cinco con teclado y movimiento reducido. Se comprobó la ficha exacta, el foco al volver, la selección de un subgénero y Escape. Pasaron las pruebas dirigidas con fixtures para cobertura vacía, parcial, error recuperable y combinación de búsqueda y filtros. También se verificó enriquecimiento lento con preservación del catálogo. Pasaron tipado y 325 pruebas unitarias.
- Evidencia en `.qa/collection-review/genres-verified/`, `.qa/collection-review/genre-reduced/` y `.qa/collection-review/genre-regression/`. El mock de revisión queda en el puerto 3026. Para volver a levantarlo desde este worktree en PowerShell, usar `$env:NEXT_PUBLIC_SPOTIFY_MOCK='1'; $env:NEXT_PUBLIC_ENABLE_RAIL='1'; npx.cmd --no-install next dev -H 127.0.0.1 -p 3026`.
- El fallo anterior de `global-player-shell` a 1280 px se comprobó también contra la base. La clasificación con Spotify real necesita una sesión autorizada y un índice MusicBrainz validado antes de considerar verificada su cobertura.

El ajuste final de Colección usa etiquetas de 15 px y controles de 16 px en género, década y año. Los controles conservan su altura de 40 px. Las capturas `final-1280x720.png`, `final-1440x900.png`, `genres-1280x720.png` y `genres-1440x900.png` muestran el ajuste en el mock.

La primera regresión del frente detectó un desplazamiento vertical del equipo al reducir la altura del shell. Se desacopló la altura de la escena física de la reserva del VFD. La prueba de geometría de Deck y Split pasó al repetirla, y la suite unitaria pasó con 322 pruebas.

## Géneros de álbum con Spotify real

- El índice de MusicBrainz configurado manualmente quedaba vacío en instalaciones nuevas. Cuando Spotify no devolvía géneros de artista, el explorador quedaba sin categorías. La migración de Spotify en 2026 retiró la consulta de artistas en lote en modo desarrollo. El endpoint de álbum documenta el campo de géneros como deprecado y vacío. [Migración de Spotify](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide) · [Referencia de álbum](https://developer.spotify.com/documentation/web-api/reference/get-an-album)
- El servidor aplica un índice público CC0 con 32.149 pares de ID de Spotify y entidad Wikidata, compilado por `node scripts/import-wikidata-genres.mjs`. Conserva conflictos para rechazarlos al cruzar los datos. Un complemento verificado amplía la cobertura de rock argentino y otros discos con coincidencia por título, créditos completos y año. Los remasters explícitos pueden reutilizar evidencia del álbum de ese mismo año. Se mantienen separados los IDs de Spotify y la procedencia de álbum o edición en la ficha. [Licencia Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) · [ID de álbum Spotify](https://www.wikidata.org/wiki/Property:P2205) · [Género](https://www.wikidata.org/wiki/Property:P136)
- La primera respuesta incluye coincidencias públicas. El cruzamiento se ejecuta localmente y ninguna consulta de Wikidata recibe datos de la biblioteca o sesión. Spotify queda como respaldo por artista. La cobertura depende de las publicaciones enlazadas y de sus etiquetas públicas.
- **Discos afines** compara los álbumes guardados. Prioriza subgéneros compartidos y evidencia del álbum, muestra el género que justifica cada resultado y abre su ficha con el flujo de reproducción vigente.
