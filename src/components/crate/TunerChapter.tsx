"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRailNavigation } from "@/components/scroll/RailContext";
import { useSpotifyPlayer } from "@/components/SpotifyPlayerProvider";
import { useNowPlaying } from "@/hooks/useNowPlaying";
import { useAlbumMetadata } from "@/hooks/useAlbumMetadata";
import { loadCollection, loadCollectionGenres, useCollectionCache } from "@/lib/collectionClient";
import { collectionGenreGroups, genreFamilies, hasEditionGenres, normalizeGenres } from "@/lib/collectionFilters";
import { relatedByAlbumGenre } from "@/lib/relatedAlbums";
import type { AlbumItem } from "@/types/crate";
import { useAlbumDetailActions } from "./AlbumDetailNavigation";
import { useAlbumQueue } from "./AlbumQueue";
import { JewelCaseFront } from "./JewelCaseFront";
import { CollectionGenreExplorer } from "./CollectionGenreExplorer";
import styles from "./TunerChapter.module.css";

export function TunerChapter() {
  const { authenticated } = useSpotifyPlayer();
  const { activeChapterIndex } = useRailNavigation();
  const active = activeChapterIndex === 4 && authenticated === true;
  const { openAlbum } = useAlbumDetailActions();
  const queue = useAlbumQueue();
  const { data } = useNowPlaying(active);
  const { albums, collectionState, collectionError, genresState, genresError } = useCollectionCache();
  const [family, setFamily] = useState("");
  const [style, setStyle] = useState("");
  const [seedMode, setSeedMode] = useState<"none" | "now" | "picked">("none");
  const [picked, setPicked] = useState<AlbumItem>();
  const [exploring, setExploring] = useState(false);
  const exploreButton = useRef<HTMLButtonElement>(null);
  const currentId = seedMode === "now" ? data?.track?.album.id : undefined;
  const saved = albums?.find(album => album.id === currentId);
  const metadata = useAlbumMetadata(currentId, active && !hasEditionGenres(saved));
  const seed = seedMode === "picked" ? picked : seedMode === "now" ? metadata.data?.album ?? saved : undefined;

  useEffect(() => {
    if (!active) return;
    if (collectionState === "idle") void loadCollection(true)?.catch(() => undefined);
    else if (albums && genresState === "idle") void loadCollectionGenres(true)?.catch(() => undefined);
  }, [active, albums, collectionState, genresState]);

  const library = useMemo(() => albums?.filter(hasEditionGenres) ?? [], [albums]);
  const groups = useMemo(() => collectionGenreGroups(library), [library]);
  const stylesForFamily = groups.find(group => group.id === family)?.subgenres ?? [];
  const results = useMemo(() => {
    if (seedMode !== "none" && !seed) return [];
    const candidates = seed ? relatedByAlbumGenre(seed, library)
      : library.map(album => ({ album, genres: normalizeGenres(album.genres) }));
    return candidates.flatMap(({ album, genres }) => {
      const displayed = genres.filter(genre => style ? genre === style
        : !family || genre === family || genreFamilies(genre).includes(family));
      return displayed.length ? [{ album, genres: displayed }] : [];
    });
  }, [family, library, seed, seedMode, style]);
  const error = collectionError ?? genresError;
  const closeExplorer = () => {
    setExploring(false);
    exploreButton.current?.focus({ preventScroll: true });
  };
  return <section className={styles.tuner} aria-labelledby="tuner-title" data-lenis-prevent>
    <header className={styles.receiver} data-hardware-front="tuner">
      <h2 id="tuner-title">Tuner</h2>
      <p className={styles.display} role="status">{results.length} {results.length === 1 ? "álbum" : "álbumes"}
        {seed && <> · A partir de {seed.name}</>}
        {genresState === "partial" && " · Cobertura parcial"}
      </p>
      <div className={styles.filters}>
        <label>Familia<select value={family} onChange={event => { setFamily(event.target.value); setStyle(""); }}>
          <option value="">Todas</option>
          {groups.map(group => <option key={group.id} value={group.id}>{group.id}</option>)}
        </select></label>
        <label>Estilo<select value={style} onChange={event => setStyle(event.target.value)} disabled={!stylesForFamily.length}>
          <option value="">Todos</option>
          {stylesForFamily.map(group => <option key={group.id} value={group.id}>{group.id}</option>)}
        </select></label>
        <label>Semilla<select value={seedMode} onChange={event => {
          const value = event.target.value;
          if (value === "none" || value === "now" || value === "picked") setSeedMode(value);
        }}>
          <option value="none">Sin semilla</option>
          <option value="now" disabled={!data?.track}>Álbum actual</option>
          <option value="picked" disabled={!picked}>{picked?.name ?? "Álbum elegido"}</option>
        </select></label>
        <button ref={exploreButton} className={styles.control} type="button" aria-haspopup="dialog"
          disabled={!groups.length} onClick={() => setExploring(true)}>Explorar géneros</button>
      </div>
    </header>
    {error && <p role="status">{error.message}{" "}<button className={styles.control} type="button" onClick={() => {
      const request = collectionError ? loadCollection(true) : loadCollectionGenres(true, true);
      void request?.catch(() => undefined);
    }}>Reintentar</button></p>}
    {authenticated === false ? <a href="/api/auth/login">Conectar Spotify</a> :
      !results.length && <p role="status">{collectionState === "loading" || genresState === "loading" || metadata.loading
        ? "Sintonizando la colección…" : seedMode !== "none" && !hasEditionGenres(seed)
          ? "La semilla no tiene géneros de álbum acreditados."
          : !library.length ? "Tu colección todavía no tiene géneros de álbum acreditados." : "No hay álbumes con estos filtros."}</p>}
    <ul className={styles.results} aria-label="Resultados de Tuner">
      {results.map(({ album, genres }) => <li key={album.id}>
        <JewelCaseFront album={album} presentation="collection" onSelect={(origin, selected) => openAlbum(selected, origin)} />
        <p>{seed ? "Comparten" : "Géneros del álbum"} · {genres.join(", ")}</p>
        <div className={styles.resultActions}>
          <button className={styles.control} type="button" aria-label={`Reproducir ${album.name} desde Tuner`}
            onClick={event => openAlbum(album, event.currentTarget, true)}>▶</button>
          <button className={styles.control} type="button" aria-label={`Agregar ${album.name} al Cargador`}
            disabled={!queue?.ready || queue.albums.some(item => item.id === album.id)} onClick={() => queue?.add(album)}>+</button>
          <button className={styles.control} type="button" aria-label={`Usar ${album.name} como semilla`}
            onClick={() => { setPicked(album); setSeedMode("picked"); }}>Semilla</button>
        </div>
      </li>)}
    </ul>
    {exploring && <CollectionGenreExplorer groups={groups} selected={style || family} onClose={closeExplorer}
      onFilter={genre => {
        const root = groups.find(group => group.id === genre);
        setFamily(root?.id ?? groups.find(group => group.subgenres.some(item => item.id === genre))?.id ?? "");
        setStyle(root ? "" : genre);
      }} onAlbum={album => {
        if (exploreButton.current) openAlbum(album, exploreButton.current);
      }} />}
  </section>;
}
