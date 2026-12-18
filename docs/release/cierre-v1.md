# CDvicious · Cierre v1

Base integrada `8728d39`. La candidata se desarrolla en `feat/cierre-v1` dentro de `.qa/cierre-v1`. El checkout raíz conserva trabajo histórico de Artista y los checkouts de revisión conservan sus variaciones locales de booklet.

1. Metadata por ID y evidencia común, con créditos propios del álbum.
2. Más discos con dos catálogos y una semilla confirmada.
3. Bienvenida y entrada por sesión y capítulo.
4. Acciones del equipo ancladas al Deck y a Split.
5. Tuner en el quinto lugar del rail.
6. Cargador con orden de sesión y extracción tras confirmar.
7. Builds, prueba integrada, evidencia y guía de publicación.

## Decisiones

- El catálogo unifica el índice público en servidor. El endpoint `/api/album/:id/release-meta` valida el ID y los créditos con el proveedor y mantiene separados el estado descriptivo y la confirmación de reproducción. Etiquetas de Last.fm y coincidencias libres de MusicBrainz dejaron de alimentar esta respuesta. La identidad de edición MusicBrainz requiere un vínculo verificado.
- Más discos y Tuner comparten afinidad por género específico acreditado al álbum. Más discos usa los créditos del álbum confirmado, conserva resultados parciales del catálogo paginado y explica las coincidencias dentro de guardados. La demo incluye un subgénero ficticio compartido para recorrer ambas pestañas con datos normales.
- La botonera elegida se alinea con el lateral del equipo medido. La variante centrada acerca los controles al eje del disco. La alineación lateral conserva más espacio de lectura y agrupa los botones fuera del área donde se eleva el CD. Pistas y Más discos son excluyentes. El mecanismo de elevación permanece sobre la carcasa.
- El Cargador usa `sessionStorage` versionado y un identificador opaco de cuenta, con un espacio propio para la demo. El orden es manual. Quitamos el límite del prototipo Mixtape porque estaba asociado a exportar una playlist. El flujo del Cargador usa el mismo ejecutor de álbum y retira la entrada al recibir confirmación del intento.
- El modo Spotify muestra una portada estática, íntegra y enlazada junto al CD neutro en la ficha, Artista 3D y el equipo. Las cajas animadas de Batea y Más discos usan rotulación neutra, con la portada íntegra en la ficha contextual estática. El acceso de salida web y los créditos usan el logo oficial de Spotify. El CD de demo conserva su arte ficticio. El espectro y los parlantes son simulaciones. [Guía de diseño de Spotify](https://developer.spotify.com/personal/documentation/design)

## Verificación y evidencia

| Bloque | Comprobación |
| --- | --- |
| Base | `main@8728d39`, árbol de referencia integrado. GitHub informó Build exitoso y Browser QA cancelado para el HEAD de PR #98. La rama local de cierre tiene QA propio. |
| Metadata | Pruebas de evidencia, ambigüedad, paginación, cuota y respuestas tardías. El diagnóstico mock devolvió 21 álbumes con fuente demo, cero sin clasificar y cero ambigüedades. |
| Más discos | Ambas pestañas con `Neon Rooms`, un candidato de otros artistas explicado por `synth-pop`, reproducción del álbum externo `Frecuencia cero` y nueva semilla confirmada. |
| Entrada | Entrada mock en Colección, destinos explícitos y compatibilidad de navegación. En build real se verificó bienvenida, cancelación, enlace a demo y redirect OAuth al callback definido. |
| Deck y Split | Pistas, cambio de tema, letra, acople, VFD, Escape y exclusión entre paneles durante el recorrido. |
| Tuner | Elección de familia y estilo, inspección de ficha, agregado al Cargador. |
| Cargador | Agregado doble controlado, reordenamiento, rechazo inyectado que conserva el orden, reintento confirmado y retiro de la entrada. |

- `npm test`, `npm run lint`, `npm run test:unit`, `npm run test:playback-contract` y builds de producción en mock y Spotify. Pasaron 333 casos unitarios y 28 contratos de reproducción. Los builds de revisión corresponden al código de `c78464c`, seguido por commits de pruebas y documentación. El build y lint informaron advertencias de hooks existentes y compatibilidad CSS.
- `tests/e2e/cierre-v1.spec.cjs` pasó con grabación contra el mock normal, salvo la respuesta inyectada de rechazo de playback. Seis casos de regresión pasaron en los bloques de carga de capítulos, búsqueda, arrastre/paginación, enriquecimiento, letras y playback desde Batea. Las suites completas de Browser QA quedan para CI.
- Durante QA se corrigió el solapamiento del Cargador con el perfil. La regresión integrada posterior opera el botón con el mouse y prueba los cinco capítulos por teclado con movimiento reducido.
- `cierre-v1-layout.spec.cjs` pasó los tres casos de 1366×768, 1440×900 y 1920×1080. Hubo una corrida previa con grabaciones concurrentes que excedió el tiempo al cerrar Chromium. La siguiente corrida aislada pasó con los límites intactos.
- Dos regresiones del rail pasaron al final: rueda corta, rueda larga y regreso al Deck, y navegación que atraviesa los cinco capítulos sin obstruir el VFD. Se esperaba la nueva entrada explícita completa antes del gesto, y se verificaron el visor físico en Deck y el VFD global en Tuner. El reloj de animación conserva sus contratos existentes.
- Los recursos de revisión están en `.qa/cierre-v1/test-results/release-v1/`. Incluyen `recorrido-integrado.webm`, Deck, Split y la bienvenida del modo Spotify. Las comparaciones de botonera de 1440×900 se guardan en `comparacion/`.
- Candidata mock `http://127.0.0.1:3030` y build Spotify `http://127.0.0.1:3031`. El mock anterior de revisión queda en `http://127.0.0.1:3020`.
- El build real respondió HTTP 200 y el diagnóstico protegido respondió 401 sin sesión. OAuth respondió 307 hacia `accounts.spotify.com` con callback local exacto. Quedan por ejecutar autenticación completa, cobertura agregada, dispositivo, audio, volumen, cambio de pista/álbum, expiración, letras y revisión del crédito de arte con una cuenta autorizada.
- Para el QA del puerto 3031, verificá que `http://127.0.0.1:3031/api/auth/callback` esté registrado como redirect autorizado en el dashboard de Spotify. La prueba `cierre-v1-live-visual.spec.cjs` pasó contra el build de Spotify con respuestas locales de fixture. Comprobó el logo oficial, la portada íntegra y el enlace de ficha, y la rotulación neutra en Batea. Esta prueba bloquea las conexiones externas del navegador y no reproduce audio. El QA con cuenta autorizada y la revisión completa de marca con datos del proveedor siguen pendientes antes de publicar.

## Publicación propuesta en Render

1. Creá dos **Web Services Node** en Render, uno por modo. Elegí Node 24 y un commit validado. Build `npm ci && npm run build`. Start `npm run start -- -H 0.0.0.0 -p $PORT`. Mantené una instancia por modo mientras la caché y los límites del proveedor sean de proceso. [Guía Next.js de Render](https://render.com/docs/deploy-nextjs-app)
2. Ambos servicios usan `NEXT_PUBLIC_ENABLE_RAIL=1`. La demo usa `NEXT_PUBLIC_SPOTIFY_MOCK=1` y no requiere credenciales Spotify. El servicio real usa `NEXT_PUBLIC_SPOTIFY_MOCK=0` y `NEXT_PUBLIC_DEMO_URL` con la URL HTTPS de la demo. Recompilá al cambiar un flag público. [Variables de Render](https://render.com/docs/configure-environment-variables)
3. Para Spotify, configurá `APP_URL` con el origen HTTPS, `SPOTIFY_REDIRECT_URI` como ese mismo origen más `/api/auth/callback` y registrá la URI exacta en el panel Spotify. Guardá `SPOTIFY_CLIENT_ID` y `SPOTIFY_CLIENT_SECRET` en el servicio. El entorno privado requiere una cuenta habilitada en el tier de la aplicación y acceso al Web Playback SDK. [Callbacks Spotify](https://developer.spotify.com/personal/documentation/web-api/concepts/redirect_uri) · [Cuotas Spotify](https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal)
4. Desde una sesión real autorizada en loopback, abrí `/api/collection?genreDiagnostics=1` con el navegador para obtener cobertura agregada por fuente, desconocidos, ambigüedades y estado de Spotify. Conservá solo ese agregado. En el origen publicado verificá login, dispositivo, audio, volumen, pista y álbum, letras, expiración y crédito del arte antes de habilitar acceso. [Presentación de Spotify](https://developer.spotify.com/personal/documentation/design)
5. Para rollback, redeploy del último build validado en cada servicio con sus flags y origen correspondientes. La referencia anterior a esta candidata es `8728d39`. Conservá la URI registrada durante el rollback y repetí el recorrido de entrada y playback.
