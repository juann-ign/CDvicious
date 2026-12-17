"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from "react";
import { useRailActions } from "@/components/scroll/RailContext";
import { loadCollection, loadCollectionGenres, useCollectionCache } from "@/lib/collectionClient";
import { relatedByAlbumGenre } from "@/lib/relatedAlbums";
import { bestAlbumMetadata, verifiedReleaseKey } from "@/lib/albumMetadata";
import { hasEditionGenres } from "@/lib/collectionFilters";
import { useAlbumMetadata } from "@/hooks/useAlbumMetadata";
import { useArtistCatalog } from "@/hooks/useArtistCatalog";
import { artistIdentity } from "@/lib/artistIdentity";
import { useAlbumDetailActions } from "./AlbumDetailNavigation";
import control from "@/components/DeckTrackSelector.module.css";
import styles from "./DeckNextDiscs.module.css";

const CrateShelf = dynamic(() => import("./CrateShelf").then((module) => module.CrateShelf), { ssr: false });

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
      <span>Más discos</span>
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
  const [tab, setTab] = useState<"same" | "other">("same");
  const [credit, setCredit] = useState<{ seed?: string; id: string }>();
  const { albums, collectionState, collectionError, genresState, genresError } = useCollectionCache();
  const currentAlbum = useMemo(() => albums?.find((album) => album.id === currentAlbumId), [albums, currentAlbumId]);
  const metadata = useAlbumMetadata(currentAlbumId, open && (!currentAlbum || !hasEditionGenres(currentAlbum)));
  const seed = currentAlbum ? bestAlbumMetadata(currentAlbum, metadata.data?.album) : metadata.data?.album;
  const chosenArtist = seed?.artists.find(({ id }) => credit?.seed === currentAlbumId && credit?.id === id) ?? seed?.artists[0];
  const catalog = useArtistCatalog(chosenArtist?.id, "album", open && tab === "same");
  useEffect(() => {
    if (!open || tab !== "other") return;
    if (collectionState === "idle") void loadCollection(true)?.catch(() => undefined);
    else if (albums && genresState === "idle") void loadCollectionGenres(true)?.catch(() => undefined);
  }, [albums, collectionState, genresState, open, tab]);

  useEffect(() => {
    if (!open) release();
  }, [open, release]);

  const matches = useMemo(() => seed && albums && tab === "other" ? relatedByAlbumGenre(seed, albums) : [], [seed, albums, tab]);
  const discs = useMemo(() => {
    if (tab === "other") return matches.map(({ album }) => album);
    if (!chosenArtist) return [];
    const seen = new Set(seed ? [verifiedReleaseKey(seed)] : []);
    return catalog.items.filter(album => {
      const key = verifiedReleaseKey(album);
      if (album.id === currentAlbumId || seen.has(key) || !album.artists.some(({ id }) => artistIdentity(id) === artistIdentity(chosenArtist.id))) return false;
      seen.add(key);
      return true;
    });
  }, [catalog.items, chosenArtist, currentAlbumId, matches, seed, tab]);
  const explanations = useMemo(() => Object.fromEntries(matches.map(({ album, genres }) =>
    [album.id, `Comparten ${genres.join(", ")}`])), [matches]);
  const status = !currentAlbumId ? "Reproducí un álbum para explorar más discos."
    : metadata.loading && !seed ? "Buscando los créditos del álbum…"
    : metadata.error && !seed ? "No se pudo resolver el álbum actual."
    : tab === "same" ? catalog.error ? catalog.error.message : catalog.loading ? "Cargando discografía…"
      : !discs.length ? "Este artista no tiene otros álbumes disponibles." : ""
      : collectionError ? collectionError.message
        : !albums || genresState === "loading" ? "Consultando tu colección…"
          : !hasEditionGenres(seed) ? "El álbum actual no tiene géneros de álbum acreditados."
            : !discs.length ? "No hay coincidencias de géneros específicos." : "";
  const heading = <span id={`${panelId}-title`} className={styles.heading}>
    {currentAlbumName ? `A partir de ${currentAlbumName}` : "Más discos"}
  </span>;

  return <section className={styles.shelf} aria-labelledby={mounted ? `${panelId}-title` : undefined} id={panelId}
    aria-hidden={!open} inert={!open} data-next-listen-panel data-open={open} data-lenis-prevent>
    {mounted && <>
      <div className={styles.tabs} role="tablist" aria-label="Más discos" onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? "same" : event.key === "End" ? "other" : tab === "same" ? "other" : "same";
        setTab(next);
        event.currentTarget.querySelector<HTMLButtonElement>(`[data-kind="${next}"]`)?.focus();
      }}>
        {(["same", "other"] as const).map(kind => <button key={kind} type="button" role="tab" data-kind={kind}
          id={`${panelId}-${kind}`} aria-controls={`${panelId}-results`} aria-selected={tab === kind}
          tabIndex={tab === kind ? 0 : -1} onClick={() => setTab(kind)}>
          {kind === "same" ? "Del mismo artista" : "De otros artistas"}
        </button>)}
      </div>
      <div role="tabpanel" id={`${panelId}-results`} aria-labelledby={`${panelId}-${tab}`}>
        {tab === "same" && seed && seed.artists.length > 1 && <label>Artista{" "}<select value={chosenArtist?.id}
          onChange={event => setCredit({ seed: currentAlbumId, id: event.target.value })}>
          {seed.artists.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>}
        {tab === "other" && <p className={styles.scope}>Dentro de tu colección · {discs.length} coincidencias
          {(genresState === "partial" || genresError) && " · Cobertura parcial"}</p>}
        {discs.length > 0 ? <CrateShelf key={`${currentAlbumId}:${tab}:${chosenArtist?.id}`} albums={discs}
          mode="ordered" startAt="leading" onSelect={openAlbum} explanations={explanations}
          active={open} chapterIndex={chapterIndex} onGrabStart={grab} onGrabEnd={release} label="Páginas de Más discos"
          heading={heading} /> : heading}
        {status && <p className={styles.scope} role="status">{status}</p>}
        {tab === "same" && catalog.error && <button type="button" onClick={catalog.retry}>Reintentar discografía</button>}
        {tab === "other" && (collectionError || genresError) && <button type="button" onClick={() => {
          const request = collectionError ? loadCollection(true) : loadCollectionGenres(true, true);
          void request?.catch(() => undefined);
        }}>Reintentar colección</button>}
        {(metadata.error || metadata.data?.state === "partial" || metadata.data?.state === "unavailable") &&
          <button type="button" onClick={metadata.retry}>Reintentar metadata</button>}
      </div>
    </>}
  </section>;
}
