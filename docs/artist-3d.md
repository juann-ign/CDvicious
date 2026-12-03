# Discografía 3D de Artista

Desde el buscador superior, seleccioná un artista. El catálogo conserva los filtros de Colección y abre en el álbum más antiguo disponible. Usá las flechas, Home, End, la rueda o el arrastre horizontal para recorrerlo. Seleccioná un CD vecino con el puntero. El CD central y «Abrir álbum» abren la ficha. «Reproducir álbum» abre la caja y usa el flujo compartido hasta la confirmación en Deck.

El canvas toma las portadas de las ediciones devueltas por el proveedor activo, conserva la relación por ID y carga texturas alrededor de la selección. Con WebGL deshabilitado se pueden recorrer los mismos álbumes y ejecutar las mismas acciones desde HTML. La escena usa render bajo demanda y respeta movimiento reducido.

Quedan para otra tanda el gesto de rotación sobre el eje propio, la inspección interactiva del reverso, la inercia y el ajuste fino para móviles.

## Revisión

El mock local está en `http://127.0.0.1:3020`. Buscá Vértice Magnético para probar 27 álbumes, el cambio de selección y la carga de Campo magnético en el Deck. Con Spotify local en `http://127.0.0.1:3002`, iniciá sesión y elegí un artista para validar portadas remotas y audio con el dispositivo web.

Las pruebas dirigidas viven en `tests/e2e/artist-shelf-cycle.spec.cjs` y `tests/e2e/collection-artist-shelf.spec.cjs`. La primera verifica que la portada provenga del catálogo, que se envíe la URI seleccionada una sola vez y que el Deck confirme la pista. También cubre el recorrido sin WebGL. La segunda verifica filtros, búsqueda y recuperación ante errores.

## Transición entre ediciones

El desplazamiento normal dura 1.200 ms. Una curva quíntica mueve todos los discos alrededor de un índice continuo. Al cambiar el destino, la escena parte de la posición visible y conserva un impulso acotado. La ficha y sus acciones cambian juntas cuando el nuevo disco entra en el tramo central. El lift conserva sus 1.300 ms y empieza a los 250 ms en un avance de un solo álbum. En saltos largos empieza más tarde para mantener el brillo cerca del centro. Con movimiento reducido, posición y ficha cambian inmediatamente.

## Navegación y búsqueda contextual

El módulo de 660 px queda centrado debajo del rail. Cada segmento tiene un botón con nombre accesible. Las flechas recorren los segmentos con el foco y Enter confirma el viaje. Se puede previsualizar al arrastrar y confirmar al soltar. La marca verde sigue el índice continuo de Three.js.

El buscador de 360 px comparte el eje del rail y la barra de segmentos. Usa la superficie VFD de Colección. Busca títulos con la normalización existente, compara tras 150 ms y prioriza coincidencias exactas. La X limpia la consulta local. Volver a Colección restaura filtros y paginación compatible, y devuelve el foco al encabezado.

Las flechas conservan 1.200 ms. La selección directa usa 900–975 ms para uno o dos discos, hasta 1.200 ms para cinco, hasta 1.400 ms para diez y hasta 1.600 ms para saltos mayores. El trayecto comparte el easing quíntico y el retargeting desde el último fotograma. La ficha cambia al llegar y el lift se solapa con los últimos 125 ms.
