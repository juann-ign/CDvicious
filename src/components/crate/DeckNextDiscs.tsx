"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from "react";
import { useRailActions } from "@/components/scroll/RailContext";
import { bateaAlbums } from "@/lib/bateaAlbums";
import { loadCollection, loadCollectionGenres, useCollectionCache } from "@/lib/collectionClient";
import { relatedAlbums } from "@/lib/relatedAlbums";
import { useAlbumDetailActions } from "./AlbumDetailNavigation";
import { CrateShelf } from "./CrateShelf";
import control from "@/components/DeckTrackSelector.module.css";
import styles from "./DeckNextDiscs.module.css";

interface ToggleProps {
  open: boolean;
  disabled: boolean;
  panelId: string;
  buttonRef: Ref<HTMLButtonElement>;
  onToggle: () => void;
}

export function DeckNextListenButton({ open, disabled, panelId, buttonRef, onToggle }: ToggleProps) {
  return <div className={control.deck} data-deck-next-discs>
    <button ref={buttonRef} className={`${control.toggle} ${styles.toggle}`} type="button" aria-expanded={open} aria-disabled={disabled || undefined}
      aria-controls={panelId} onClick={onToggle}>
      <span className={`${control.toggleIcon} ${styles.icon}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M11.5 4.7a7.3 7.3 0 0 1 8.8 8.8" />
          <g className={styles.discIcon}>
            <circle cx="10" cy="14" r="7" />
            <circle cx="10" cy="14" r="1.55" />
            <path d="M6 14a4 4 0 0 1 4-4m4 4a4 4 0 0 1-4 4" />
          </g>
        </svg>
      </span>
      <span>En sintonía</span>
      <svg className={control.chevron} aria-hidden="true" width="10" height="12" viewBox="0 0 10 12" fill="none">
        <path d="M3 2.5 6.5 6 3 9.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  </div>;
}

interface ShelfProps {
  open: boolean;
  mounted: boolean;
  panelId: string;
  chapterIndex: number;
  currentAlbumId?: string;
  currentAlbumName?: string;
}

export function DeckNextDiscs({ open, mounted, panelId, chapterIndex, currentAlbumId, currentAlbumName }: ShelfProps) {
  const { openAlbum } = useAlbumDetailActions();
  const { stop, start } = useRailActions();
  const lock = useRef(Symbol("next-listen-drag")).current;
  const grab = useCallback(() => stop(lock), [lock, stop]);
  const release = useCallback(() => start(lock), [lock, start]);
  const { albums, collectionState, collectionError, collectionRetryAt, genresState } = useCollectionCache();
  const currentAlbum = useMemo(() => albums?.find((album) => album.id === currentAlbumId), [albums, currentAlbumId]);
  const [now, setNow] = useState(Date.now);
  const retryWait = Math.max(0, Math.ceil((collectionRetryAt - now) / 1000));

  useEffect(() => {
    if (open && collectionState === "idle" && !albums) void loadCollection(true)?.catch(() => undefined);
  }, [albums, collectionState, open]);

  useEffect(() => {
    if (open && currentAlbum && genresState === "idle") void loadCollectionGenres(true)?.catch(() => undefined);
  }, [currentAlbum, genresState, open]);

  useEffect(() => {
    if (!open || !retryWait) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [open, retryWait]);

  useEffect(() => {
    if (!open) release();
  }, [open, release]);

  const { discs, matchesCount } = useMemo(() => {
    if (!mounted || !albums) return { discs: [], matchesCount: 0 };
    const shelf = bateaAlbums(albums);
    const currentIndex = shelf.findIndex((album) => album.id === currentAlbumId);
    const saved = currentIndex < 0 ? shelf : [...shelf.slice(currentIndex + 1), ...shelf.slice(0, currentIndex)];
    const matches = currentAlbum ? relatedAlbums(currentAlbum, albums).map(({ album }) => album) : [];
    const seen = new Set(matches.map(({ id }) => id));
    const discs = [...matches, ...saved.filter(({ id }) => !seen.has(id))].slice(0, shelf.length);
    return { discs, matchesCount: matches.length };
  }, [albums, currentAlbum, currentAlbumId, mounted]);

  const allAffinities = matchesCount > 0 && matchesCount === discs.length;
  const title = currentAlbumName
    ? `${allAffinities ? "Discos afines a" : "Discos para seguir con"} «${currentAlbumName}»`
    : "Discos guardados para escuchar";
  const heading = <div className={styles.headingGroup}>
    <h2 id={`${panelId}-title`} className={styles.heading} title={title}>{title}</h2>
    {matchesCount > 0 && !allAffinities && <span className={styles.affinities}>Afines primero</span>}
  </div>;

  return <section className={styles.shelf} aria-labelledby={mounted ? `${panelId}-title` : undefined} id={panelId}
    aria-hidden={!open} inert={!open} data-next-listen-panel data-open={open} data-lenis-prevent>
    {mounted && (discs.length ? <CrateShelf albums={discs} mode="ordered" startAt="leading" onSelect={openAlbum}
      active={open} chapterIndex={chapterIndex} onGrabStart={grab} onGrabEnd={release} label="Páginas de En sintonía"
      heading={heading} />
      : <>{heading}{collectionState === "error" ? <div className={styles.message} role="alert">
        <p>{collectionError?.message ?? "No se pudieron cargar tus discos."}</p>
        {collectionError?.status === 401 ? <a href="/api/auth/login">Conectar Spotify</a> :
          <button type="button" onClick={() => { setNow(Date.now()); void loadCollection(true)?.catch(() => undefined); }} disabled={retryWait > 0}>
            {retryWait > 0 ? `Reintentar en ${retryWait} s` : "Reintentar"}
          </button>}
      </div>
      : <p className={styles.message} role="status">{albums ? "No hay más discos guardados." : "Cargando tus discos…"}</p>}</>)}
  </section>;
}
