# CDvicious

CDvicious convierte una colección de álbumes en un equipo de CD de escritorio. Abrí una caja de acrílico desde Colección, Batea o la discografía del artista. Reproducí el álbum en Deck, leé el booklet en Split y explorá por género en Tuner. El Cargador conserva un orden manual de álbumes pendientes durante la sesión.

![Vista Split de CDvicious con el álbum ficticio Neon Rooms](docs/release/cdvicious-split.webp)

## Desarrollo y demo

Requiere Node.js 24 y npm. Instalá el lockfile con `npm ci`. El layout principal está diseñado para desktop.

| Modo | Plantilla | Datos y reproducción |
| --- | --- | --- |
| Demo | `.env.local.mock.example` | Catálogo, letras y transporte ficticios. Se puede usar sin Spotify. |
| Spotify | `.env.local.example` | Cuenta y dispositivo autorizados. Requiere credenciales de servidor y callback registrado. |

Copiá la plantilla elegida a `.env.local`, conservando cualquier configuración privada existente. Para desarrollo ejecutá `npm run dev` y abrí [CDvicious local](http://127.0.0.1:3002). Para una candidata local de producción ejecutá `npm run build` seguido de `npm run start -- -H 127.0.0.1 -p 3030`.

Los flags `NEXT_PUBLIC_ENABLE_RAIL` y `NEXT_PUBLIC_SPOTIFY_MOCK` se incorporan durante el build. Usá un checkout y una carpeta `.next` por modo para ejecutarlos simultáneamente. En Spotify, `NEXT_PUBLIC_DEMO_URL` apunta al build independiente de la demo. El registro del callback distingue `127.0.0.1` de `localhost`.

## Primer recorrido

1. Buscá **Neon Rooms** en Colección, abrí la caja y reproducí el álbum.
2. Pasá a Split y elegí **Mapa de azoteas** desde **Pistas** para leer su letra larga.
3. Abrí **Más discos** y alterná entre la discografía del artista y álbumes guardados de otros artistas con géneros compartidos.
4. Explorá la familia **electronic** y el estilo **synth-pop** en Tuner. Agregá un álbum al Cargador y elegí cuándo reproducirlo.

## Arquitectura y límites

El rail horizontal mantiene un equipo persistente en Deck y Split. El vuelo y el transporte comparten un ejecutor que confirma el álbum y dispositivo mediante un snapshot fresco. La metadata se consulta por identidad y llega de manera independiente. Las afinidades de Tuner y Más discos usan evidencia de álbum y distinguen los géneros heredados del artista.

El Cargador guarda las entradas por cuenta o modo demo en `sessionStorage`. El espectro del VFD y el movimiento de los parlantes son simulaciones visuales. Spotify maneja el audio real y puede omitir géneros o limitar la cuota. La cobertura del índice público es parcial.

## Verificación

- `npm run lint`, `npm test`, `npm run test:unit`, `npm run test:playback-contract` y `npm run build`.
- `npx playwright install chromium` instala el navegador de QA.
- Definí `CDV_TEST_BASE_URL` para verificar un servidor mock ya levantado. Ejecutá `npm run test:e2e -- tests/e2e/cierre-v1.spec.cjs` para el recorrido integrado. `QA_EVIDENCE=1` conserva la grabación y las trazas en `test-results/`.

Las decisiones, los resultados y la configuración de publicación están en [el informe de cierre](docs/release/cierre-v1.md).
