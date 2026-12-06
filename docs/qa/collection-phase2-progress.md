# Colección · Fase 2

Base `a4fd62d704dfa657db5ad6a0f11fdad63988b950` (PR #96). Rama local `feat/collection-phase2`, worktree `.qa/collection-phase2`. Mock de referencia en el puerto 3026 y de implementación en el 3030. El checkout principal ya tenía modificaciones en otra rama y quedó intacto.

## Bloque 1 · Cobertura y procedencia

- El informe agregado se abre con [diagnóstico mock](http://127.0.0.1:3030/api/collection?genreDiagnostics=1). En el mismo build iniciado con Spotify, abrir `/api/collection?genreDiagnostics=1` desde el navegador autenticado en loopback. El informe devuelve cantidades, distribución, cobertura de artistas y estado del proveedor. Mantiene el informe fuera de caché y excluye IDs, títulos, credenciales y nombres de artistas. La cobertura real de la cuenta sigue pendiente.
- El diagnóstico separa ID de Spotify, grupo de ediciones, título/créditos/año, artista, demo y sin clasificar. El grupo corresponde a evidencia atribuida a MusicBrainz para el grupo, incluso cuando su correspondencia se encontró por texto. Las colisiones de identidad se cuentan aunque el disco obtenga géneros por artista. La ficha identifica las coincidencias textuales y el explorador permite filtrar discos que siguen sin clasificar.
- El índice conserva 32.149 pares publicados el 4 de diciembre de 2026. Una medición exploratoria en Node registró 25 ms de lectura/parseo y 152 ms de creación de mapas en el entorno de prueba. No encontré una entidad comprobada del índice en los archivos estáticos del build de referencia. La inicialización se conserva del lado servidor. El importador valida estructura y truncamiento, informa conflictos y conserva el snapshot anterior si pierde más del 10% de IDs. La actualización escribe fecha y estadísticas de la descarga.
- La taxonomía agrupa estilos adicionales de rock, jazz, hip hop, soul, electrónica, música brasileña, tango, folclore, metal y experimental. Las relaciones son hacia familias explícitas y conservan etiquetas sin clasificación reconocida. MusicBrainz sirve como referencia de vocabulario y Wikidata como catálogo de relaciones públicas. [Géneros de MusicBrainz](https://musicbrainz.org/genres) · [Licencia de Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) · [Términos de Spotify](https://developer.spotify.com/terms)
- Pasaron el tipado y 49 tests dirigidos de clasificación, snapshot, proveedor y privacidad del diagnóstico. La grabación de referencia en `.qa/phase2-review/before/` cubre el grab, la quinta caja del explorador y Discos afines.
- La reproducción del índice público sobre sus 32.119 IDs distintos devuelve 32.089 correspondencias por ID y rechaza 30 conflictos. El informe detecta 1.176 etiquetas sin familia explícita entre 1.242 etiquetas normalizadas. Es una comprobación del índice y de sus límites, con candidatos elegidos por la propia fuente. La cobertura de un catálogo Spotify depende de qué títulos contiene.

## Bloque 2 · Explorador de géneros

- Las pilas conservan sus zonas de selección y abren la ficha exacta. Al inspeccionar una caja, la portada se eleva e inclina sobre su zona de interacción y el título aparece en una línea dedicada. El selector muestra el total de discos y busca familias y estilos por texto insensible a tildes.
- El regreso de subgéneros restaura el scroll y el foco. Las cajas representativas favorecen evidencia del álbum, portadas y artistas distintos. Una identidad musical verificable limita las reediciones repetidas.
- Capturas a 1280×720, 1366×768, 1440×900 y 1920×1080 en `.qa/phase2-review/`, con secuencias `before-hover-*` y `after-hover-*`. Revisé la composición antes/después a 1440×900. Las pruebas E2E cubren búsqueda de subgéneros, quinta portada, teclado, movimiento reducido y regreso. [Patrón WAI de diálogo modal](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

## Bloques 3 y 4 · Arrastre y rendimiento

- La velocidad reciente influye hasta una columna en el punto de llegada. El snap dura como máximo 270 ms y se interrumpe con un nuevo agarre, rueda horizontal, paginado, cambios de vista o pérdida de foco. El modo de movimiento reducido asienta en la columna sin animación. El scroll horizontal sigue siendo la posición canónica. [API de scroll](https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollTo)
- Con 2.000 discos, pasamos de 2.000 cajas y 30.001 nodos dentro del rail a 120 cajas y 1.801 nodos en la primera vista. Con 500 y 1.000 aparecen las mismas 120 cajas. El ancho de scroll de 71.271 px se conserva para 2.000 discos. La ventana renderizada incluye un margen de dos páginas a cada lado y retiene la caja de origen para recuperar foco y geometría. En una corrida secuencial de los dos builds de producción con 2.000 discos, la búsqueda incluyendo debounce pasó de 574 a 261 ms y el percentil 95 del intervalo entre cuadros durante el gesto, de 283 a 33 ms. Son mediciones locales sensibles a carga. Repetir con `node scripts/measure-collection.cjs <URL-del-mock>`. Resultados crudos en `perf-baseline-build.jsonl` y `perf-final-build.jsonl`.
- A 1280×720 y 1366×768 queda el fallback de tres filas. Las cuatro filas de 1440×900 y 1920×1080 conservan cajas de 108,5 y 157 px. Las capturas `before-grid-*` y `after-grid-*` usan 100 discos y documentan la geometría.

## Bloque 5 · Discos afines

- Se omiten los cruces de un único género amplio como Rock o Pop, y las reediciones equivalentes. Se priorizan coincidencias específicas, evidencia de ambas fichas y variedad de artistas. Cuando sólo existen afinidades débiles se muestran menos discos. Las explicaciones usan las etiquetas comparadas y conservan el aviso cuando participa el género heredado de artista.

## Bloque 6 · Verificación

- El fallo histórico del shell se reprodujo en la base con `RAIL_FLAG=1`. La preparación buscaba el transporte del footer mientras se mostraba Deck y el footer estaba inerte por diseño. La prueba ahora cubre el transporte físico en Deck/Split, el transporte global en los demás capítulos y la geometría del footer durante el vuelo. El catálogo del fixture es suficientemente denso para ejercitar los paginadores.
- Pasaron el build de producción, 332 pruebas unitarias, 28 de contrato de reproducción y 5 de catálogo. El build de producción mantiene el índice fuera de los archivos estáticos examinados del navegador.
