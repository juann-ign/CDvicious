"use client";

import { useRef, useState, type CSSProperties, type RefObject } from "react";
import type { ArtistRelease } from "@/types/artist";
import styles from "./ArtistDiscography3D.module.css";

export function ArtistAlbumNavigation({ albums, index, currentId, progress, step, navigate }: {
  albums: ArtistRelease[];
  index: number;
  currentId: string;
  progress: RefObject<HTMLDivElement | null>;
  step: (delta: number) => void;
  navigate: (index: number) => void;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const gesture = useRef<{ pointer: number; x: number; preview: number | null } | null>(null);
  const count = albums.length;
  const shown = Math.min(preview ?? index, count - 1);
  const currentIndex = albums.findIndex(({ id }) => id === currentId);

  return <div className={styles.controls} role="group" aria-label="Recorrer discografía">
    <div className={styles.transport}>
      <button type="button" className={styles.step} onClick={() => step(-1)} aria-label="Álbum anterior" disabled={index === 0}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 5 8 12l10 7zM5 5h2v14H5z"/></svg>
      </button>
      <div className={styles.readout} style={{ "--segments": count, "--preview": shown } as CSSProperties}
        data-travelling={currentIndex !== index}>
        <div className={styles.count} aria-hidden="true"><strong>{shown + 1}</strong><span>/ {count}</span></div>
        <div className={styles.scaleViewport} data-lenis-prevent>
          <div className={styles.scale} ref={progress} role="group" aria-label="Posición en la discografía"
            data-preview={preview !== null}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
            }}
            onPointerDown={(event) => {
              if (event.isPrimary && event.button === 0) {
                gesture.current = { pointer: event.pointerId, x: event.clientX, preview: null };
              }
            }}
            onPointerMove={(event) => {
              const drag = gesture.current;
              if (!drag || !event.buttons || event.pointerId !== drag.pointer) return;
              if (drag.preview === null && Math.abs(event.clientX - drag.x) < 5) return;
              if (!event.currentTarget.hasPointerCapture(drag.pointer)) event.currentTarget.setPointerCapture(drag.pointer);
              const bounds = event.currentTarget.getBoundingClientRect();
              drag.preview = Math.max(0, Math.min(count - 1, Math.floor((event.clientX - bounds.left) / bounds.width * count)));
              setPreview(drag.preview);
            }}
            onPointerUp={(event) => {
              const drag = gesture.current;
              if (drag?.pointer !== event.pointerId) return;
              if (drag.preview !== null) navigate(drag.preview);
              gesture.current = null;
              setPreview(null);
            }}
            onPointerCancel={() => { gesture.current = null; setPreview(null); }}
            onLostPointerCapture={() => { gesture.current = null; setPreview(null); }}
            onPointerLeave={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) gesture.current = null;
            }}>
            {albums.map((album, slot) => <button key={album.id} type="button"
              aria-label={`Álbum ${slot + 1} de ${count}, ${album.name}`} title={album.name}
              aria-current={album.id === currentId || undefined}
              data-seek-target={slot === index && currentIndex !== index}
              tabIndex={(focused ? focused === album.id : Math.max(0, currentIndex) === slot) ? 0 : -1}
              onFocus={() => setFocused(album.id)} onClick={() => navigate(slot)}
              onKeyDown={(event) => {
                const destination = event.key === "Home" ? 0 : event.key === "End" ? count - 1
                  : event.key === "ArrowLeft" ? slot - 1 : event.key === "ArrowRight" ? slot + 1 : null;
                if (destination === null || event.altKey || event.metaKey || event.ctrlKey) return;
                event.preventDefault();
                event.stopPropagation();
                progress.current?.querySelectorAll("button")[Math.max(0, Math.min(count - 1, destination))]?.focus();
              }}><span/></button>)}
          </div>
        </div>
      </div>
      <button type="button" className={styles.step} onClick={() => step(1)} aria-label="Álbum siguiente" disabled={index === count - 1}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 5 10 7-10 7zM17 5h2v14h-2z"/></svg>
      </button>
    </div>
  </div>;
}
