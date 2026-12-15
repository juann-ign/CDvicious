"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useArtistCatalog } from "@/hooks/useArtistCatalog";
import { useArtistGenres } from "@/hooks/useArtistGenres";
import {
  loadCollection,
  loadCollectionGenres,
  useCollectionCache,
} from "@/lib/collectionClient";
import { useAlbumDetailActions } from "./AlbumDetailNavigation";
import { JewelCaseFront } from "./JewelCaseFront";
import { useCatalogNavigation } from "./CatalogNavigation";
import { GenreVerification, type VerifiedGenre } from "./GenreVerification";
import { CollectionGenreExplorer } from "./CollectionGenreExplorer";
import type { AlbumItem } from "@/types/crate";
import type { ArtistItem } from "@/types/artist";
import { compareArtistEditions } from "@/lib/artistCaseLayout";
import { collectionDecades, collectionGenreGroups, collectionGenres, collectionYears, filterCollection, hasEditionGenres, matchingGenre, normalizeGenres, UNCLASSIFIED_GENRE } from "@/lib/collectionFilters";
import styles from "./CollectionChapter.module.css";
import { useCollectionGrab } from "@/hooks/useCollectionGrab";
import { collectionLayout, collectionRailBounds } from "@/lib/collectionLayout";
import { exactAlbumSearch, normalizeSearchText } from "@/lib/searchText";
import { scheduleAfterPaint } from "@/lib/scheduleAfterPaint";
import { getPlaybackState, subscribePlaybackState } from "@/lib/playbackSnapshotCoordinator";

const ArtistDiscography3D = dynamic(
  () => import("./ArtistDiscography3D").then((module) => module.ArtistDiscography3D),
  { ssr: false, loading: () => <p className={styles.artistNotice} role="status">Cargando visor de discos…</p> },
);

export function CollectionChapter() {
  const { authenticated, query, view, search, changeQuery, finishOpeningAlbum } = useCatalogNavigation();
  const artist = view.kind === "artist" ? view.artist : null;
  const pickedAlbum = view.kind === "album" ? view.album : null;
  const exploringArtist = Boolean(artist);
  const searchingCatalog = view.kind === "grid" && Boolean(query.trim());
  const [genrePanelOpen, setGenrePanelOpen] = useState(false);
  const genreSelect = useRef<HTMLSelectElement>(null);
  const genreExplorerTrigger = useRef<HTMLButtonElement>(null);
  const [genreExplorerOpen, setGenreExplorerOpen] = useState(false);
  const { openAlbum } = useAlbumDetailActions();
  const { albums: cachedAlbums, collectionState, collectionError, collectionRetryAt, genresState, genresError, genresRetryAt } = useCollectionCache();
  const albums = useMemo(() => cachedAlbums ?? [], [cachedAlbums]);
  const loading = collectionState === "loading" || (collectionState === "idle" && !cachedAlbums && authenticated !== false);
  const loadingGenres = genresState === "loading";
  const [isActiveChapter, setIsActiveChapter] = useState(false);
  const wasActiveChapter = useRef(false);
  const artistActive = isActiveChapter && exploringArtist && authenticated === true;
  const artistCatalog = useArtistCatalog(artist?.id, "album", artistActive);
  const artistGenres = useArtistGenres(artist?.id, artistActive);
  // The first visible edition must be the oldest even when the provider sends
  // newer releases on its first page. Preserve any partial results on failure.
  const catalogHasOrder = artistCatalog.nextOffset === null || artistCatalog.error !== null;
  const [decade, setDecade] = useState("all");
  const [genre, setGenre] = useState("all");
  const [verification, setVerification] = useState<VerifiedGenre | null>(null);
  const [year, setYear] = useState("all");
  const [localQuery, setLocalQuery] = useState("");
  const [localTerm, setLocalTerm] = useState("");
  const localSearch = useRef<HTMLInputElement>(null);
  const [column, setColumn] = useState(0);
  const [layout, setLayout] = useState(() => collectionLayout(0, 0));
  const savedPage = useRef({ column: 0, filters: "" });
  const returnPending = useRef(false);
  const gridHeading = useRef<HTMLHeadingElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const leadingAlbum = useRef(0);
  const restoringAlbum = useRef<number | null>(null);
  const layoutRows = useRef(0);
  const stride = layout.pitch;
  const strideRef = useRef(stride);
  strideRef.current = stride;
  const columnRef = useRef(column);
  columnRef.current = column;
  const pageSize = layout.capacity;
  const anchorIdRef = useRef<string | null>(null);
  const chapterRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(Date.now);
  const collectionWait = Math.max(0, Math.ceil((collectionRetryAt - now) / 1000));
  const genresWait = Math.max(0, Math.ceil((genresRetryAt - now) / 1000));

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const resize = () => {
      if (grid.hidden) return;
      const layout = collectionLayout(grid.clientWidth, grid.clientHeight);
      grid.style.setProperty("--collection-rows", String(layout.rows));
      grid.style.setProperty("--collection-case-width", `${layout.caseWidth}px`);
      grid.style.setProperty("--collection-gap", `${layout.pitch - layout.caseWidth}px`);
      grid.style.setProperty("--collection-row-gap", `${layout.rowGap}px`);
      grid.style.setProperty("--collection-padding", `${layout.padding}px`);
      grid.style.setProperty("--collection-card-height", `${layout.cardHeight}px`);
      if (layout.rows && layoutRows.current !== layout.rows && layoutRows.current > 0) {
        restoringAlbum.current = leadingAlbum.current;
        setColumn(Math.floor(leadingAlbum.current / layout.rows));
      }
      if (layout.rows) layoutRows.current = layout.rows;
      setLayout(layout);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(grid);
    resize();
    return () => observer.disconnect();
  }, []);

  useEffect(() => { setNow(Date.now()); }, [collectionRetryAt, genresRetryAt]);

  useEffect(() => {
    if (!collectionWait && !genresWait) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [collectionWait, genresWait]);

  useEffect(() => {
    if (authenticated === false) setVerification(null);
  }, [authenticated]);

  useEffect(() => {
    setGenrePanelOpen(false);
  }, [isActiveChapter, artist?.id, pickedAlbum?.id]);

  useEffect(() => {
    if (wasActiveChapter.current && !isActiveChapter) setGenreExplorerOpen(false);
    wasActiveChapter.current = isActiveChapter;
  }, [isActiveChapter]);

  useEffect(() => { setGenreExplorerOpen(false); }, [artist?.id, pickedAlbum?.id]);

  useEffect(() => {
    const railRoot = document.querySelector<HTMLElement>(
      "[data-rail-wrapper]",
    )?.parentElement;
    if (!railRoot) return;

    // Do not fetch and mount the full Collection grid just because a long
    // chapter jump passes through it. Load only after Collection is settled.
    const readActiveChapter = () => {
      const settledCollection =
        railRoot.dataset.chapter === "3" &&
        railRoot.dataset.railMoving !== "true";
      setIsActiveChapter((current) =>
        current === settledCollection ? current : settledCollection,
      );
    };

    readActiveChapter();

    const observer = new MutationObserver(readActiveChapter);
    observer.observe(railRoot, {
      attributes: true,
      attributeFilter: ["data-chapter", "data-rail-moving"],
    });

    return () => observer.disconnect();
  }, []);

  // Update visual quality with attributes only; a full grid render during
  // wheel motion can stall the same main thread that advances Lenis.
  useEffect(() => {
    const railRoot = document.querySelector<HTMLElement>(
      "[data-rail-wrapper]",
    )?.parentElement;
    const chapter = chapterRef.current;
    if (!railRoot || !chapter) return;

    const sync = () => {
      const lightweight =
        railRoot.dataset.chapter !== "3" ||
        railRoot.dataset.railMoving === "true";
      chapter.setAttribute(
        "data-collection-transition-lite",
        lightweight ? "true" : "false",
      );
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(railRoot, {
      attributes: true,
      attributeFilter: ["data-chapter", "data-rail-moving"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (
      !isActiveChapter ||
      authenticated !== true ||
      cachedAlbums ||
      collectionState !== "idle"
    ) {
      return;
    }

    void loadCollection(authenticated)?.catch(() => undefined);
  }, [authenticated, cachedAlbums, isActiveChapter, collectionState]);

  const handleLoadGenres = useCallback(() => {
    if (authenticated !== true || loadingGenres || genresWait) return;
    void loadCollectionGenres(authenticated, true)?.catch(() => undefined);
  }, [authenticated, loadingGenres, genresWait]);

  // Metadata enrichment never blocks the album grid or depends on a button.
  // The shared cache deduplicates requests and rejects stale auth generations.
  useEffect(() => {
    if (!isActiveChapter || authenticated !== true || !cachedAlbums || genresState !== "idle") return;
    const root = chapterRef.current?.closest<HTMLElement>("[data-rail-ready]");
    if (!root) return;
    let cancel = () => {};
    let busy = getPlaybackState().busy;
    const schedule = () => {
      cancel();
      if (busy || root.dataset.chapter !== "3" || root.dataset.railMoving === "true" || root.dataset.albumDetailOpen === "true") return;
      cancel = scheduleAfterPaint(() => {
        void loadCollectionGenres(authenticated)?.catch(() => undefined);
      });
    };
    const observer = new MutationObserver(schedule);
    observer.observe(root, { attributes: true, attributeFilter: ["data-chapter", "data-rail-moving", "data-album-detail-open"] });
    const unsubscribe = subscribePlaybackState(() => {
      const next = getPlaybackState().busy;
      if (next === busy) return;
      busy = next;
      schedule();
    });
    schedule();
    return () => { unsubscribe(); observer.disconnect(); cancel(); };
  }, [authenticated, cachedAlbums, genresState, isActiveChapter]);

  const pickedGenres = useMemo(() => normalizeGenres([...(artist?.genres ?? []), ...artistGenres.genres]),
    [artist?.genres, artistGenres.genres]);
  const artistAlbums = useMemo(() => {
    if (artistCatalog.items.length === 0) return [];
    const saved = new Map(albums.map((album) => [album.id, album]));
    return [...artistCatalog.items].sort(compareArtistEditions).map((album) => {
      const stored = saved.get(album.id);
      const albumEvidence = [album, stored].find(hasEditionGenres);
      if (albumEvidence) return { ...album, genres: albumEvidence.genres, genreMetadata: albumEvidence.genreMetadata };
      const genres = normalizeGenres([...(album.genres ?? []), ...(stored?.genres ?? []), ...pickedGenres]);
      return { ...album, genres,
        genreMetadata: album.genreMetadata ?? stored?.genreMetadata ?? (genres.length && artistGenres.source
          ? { source: artistGenres.source, state: "complete" as const, resolvedArtists: 1, totalArtists: 1 }
          : undefined) };
    });
  }, [albums, artistCatalog.items, artistGenres.source, pickedGenres]);
  const gridAlbums = useMemo(() => {
    if (pickedAlbum) return [albums.find(({ id }) => id === pickedAlbum.id) ?? pickedAlbum];
    if (!searchingCatalog || !search.result?.albums.length) return albums;
    const byId = new Map(albums.map((album) => [album.id, album]));
    for (const album of search.result.albums) if (!byId.has(album.id)) byId.set(album.id, album);
    return [...byId.values()];
  }, [albums, pickedAlbum, search.result, searchingCatalog]);
  // Options cover the entire active catalog before filtering and pagination.
  const filterScope = artist ? artistAlbums : gridAlbums;
  const decades = useMemo(() => collectionDecades(filterScope), [filterScope]);
  const topGenres = useMemo(() => collectionGenres(filterScope), [filterScope]);
  const genreGroups = useMemo(() => genreExplorerOpen ? collectionGenreGroups(albums) : [], [albums, genreExplorerOpen]);
  const years = useMemo(() => collectionYears(filterScope, decade), [filterScope, decade]);
  const verificationActive = verification?.genre === genre ? verification : null;
  const matchingIds = useMemo(() => new Set(verificationActive?.matchedArtistIds), [verificationActive]);
  const genreFilter = useCallback((album: AlbumItem, selectedArtistId?: string) =>
    !verificationActive || matchingGenre(album, genre) ||
    (!hasEditionGenres(album) && (Boolean(selectedArtistId && matchingIds.has(selectedArtistId)) || album.artists.some(({ id }) => matchingIds.has(id)))),
  [genre, matchingIds, verificationActive]);
  const textMatches = useMemo(() => {
    if (!searchingCatalog) return gridAlbums;
    const matches = filterCollection(gridAlbums, query, "all", "all");
    const exact = matches.filter((album) => exactAlbumSearch(album, query));
    if (!exact.length) return matches;
    const savedIds = new Set(albums.map(({ id }) => id));
    const savedExact = exact.filter(({ id }) => savedIds.has(id));
    return savedExact.length ? savedExact : exact;
  }, [albums, gridAlbums, query, searchingCatalog]);
  useEffect(() => {
    if (!localQuery) return;
    const timer = window.setTimeout(() => setLocalTerm(normalizeSearchText(localQuery)), 180);
    return () => window.clearTimeout(timer);
  }, [localQuery]);

  useEffect(() => {
    if (authenticated === false) { setLocalQuery(""); setLocalTerm(""); }
  }, [authenticated]);

  const localActive = view.kind === "grid" && !searchingCatalog;
  const savedMatches = useMemo(() => {
    if (!localActive || !localTerm) return textMatches;
    const weight = (album: AlbumItem) => {
      const title = normalizeSearchText(album.name);
      return title === localTerm ? 3 : title.startsWith(localTerm) ? 2 : title.includes(localTerm) ? 1 : 0;
    };
    return filterCollection(textMatches, localTerm, "all", "all")
      .map((album) => ({ album, weight: weight(album) }))
      .sort((a, b) => b.weight - a.weight)
      .map(({ album }) => album);
  }, [localActive, localTerm, textMatches]);
  const filtered = useMemo(() => filterCollection(savedMatches, "", decade, verificationActive ? "all" : genre, year)
    .filter((album) => genreFilter(album)), [savedMatches, decade, genre, year, verificationActive, genreFilter]);
  const filteredArtist = useMemo(() => filterCollection(artistAlbums, "", decade, verificationActive ? "all" : genre, year)
    .filter((album) => genreFilter(album, artist?.id)), [artist?.id, artistAlbums, decade, genre, year, verificationActive, genreFilter]);
  const verificationArtists = useMemo(() => {
    if (artist) return [artist];
    if (!genrePanelOpen) return [];
    const found = new Map<string, Pick<ArtistItem, "id" | "name">>();
    for (const album of filterCollection(textMatches, "", decade, "all", year)) {
      for (const artist of album.artists) if (!found.has(artist.id)) found.set(artist.id, artist);
    }
    return [...found.values()];
  }, [artist, decade, genrePanelOpen, textMatches, year]);
  const checkedForContext = useMemo(() => {
    if (!verificationActive) return 0;
    const checkedIds = new Set(verificationActive.checkedArtistIds);
    return verificationArtists.filter(({ id }) => checkedIds.has(id)).length;
  }, [verificationActive, verificationArtists]);
  const genreState = artist ? artistGenres.state : genresState;
  const genreError = artist ? artistGenres.error : genresError;
  const genreWait = artist ? artistGenres.waitSeconds : genresWait;
  const canRetryGenres = genreState === "partial" || genreState === "error" || genreState === "unavailable";
  const offerVerification = authenticated === true && (Boolean(artist) ||
    (genrePanelOpen ? verificationArtists.length > 0 : textMatches.length > 0));
  const genreNotice = genreState === "loading" ? "Consultando géneros de los artistas…"
    : genreState === "empty" ? "Sin géneros informados para estos discos."
      : genreState === "unavailable" ? "Sin coincidencias en el índice público. Spotify no informó géneros de los artistas."
        : genreState === "partial" ? "Géneros parciales · El catálogo conserva las coincidencias disponibles."
          : genreState === "error" ? genreError?.message : null;
  const explorerNotice = loading ? "Cargando colección…"
    : collectionError && !albums.length ? collectionError.message
      : genresState === "idle" && albums.length ? "Preparando géneros…" : genreNotice;
  const albumCoverage = useMemo(() => {
    const classified = albums.filter((album) => album.genres?.length).length;
    const sourced = albums.filter(hasEditionGenres).length;
    return { classified, sourced };
  }, [albums]);

  const filterKey = JSON.stringify([decade, genre, year]);
  const unclassified = genre === UNCLASSIFIED_GENRE;
  const genreLabel = unclassified ? "Sin clasificar" : genre;
  const resetKey = JSON.stringify([query, pickedAlbum?.id, filterKey, exploringArtist, localTerm]);
  const { totalPages, start, last, page: safePage } = collectionRailBounds(filtered.length, layout.rows, layout.columns, column);
  const indexById = useMemo(() => new Map(filtered.map(({ id }, index) => [id, index])), [filtered]);
  const renderedAlbums = [];
  if (layout.rows && layout.columns) {
    // A full adjacent page covers pagination and drag without eagerly mounting
    // the second neighboring page on either side of the viewport.
    const overscan = pageSize;
    const from = Math.max(0, start * layout.rows - overscan);
    const through = Math.min(filtered.length, (start + layout.columns) * layout.rows + overscan);
    const pinned = anchorIdRef.current ? indexById.get(anchorIdRef.current) : undefined;
    // Keep the selected case mounted for flight geometry and focus restoration.
    if (pinned !== undefined && pinned < from) renderedAlbums.push(pinned);
    for (let index = from; index < through; index++) renderedAlbums.push(index);
    if (pinned !== undefined && pinned >= through) renderedAlbums.push(pinned);
  }
  const grab = useCollectionGrab(gridRef, stride, isActiveChapter && !exploringArtist && !genreExplorerOpen, resetKey);
  const stopGrabAnimation = grab.stopAnimation;
  const scrollToColumn = useCallback((target: number, smooth = false) => {
    const node = gridRef.current;
    if (!node || !stride) return;
    stopGrabAnimation();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollTo({ left: target * stride, behavior: smooth && !reduced ? "smooth" : "instant" });
    if (!smooth || reduced) setColumn(Math.round(node.scrollLeft / stride));
  }, [stride, stopGrabAnimation]);

  useLayoutEffect(() => {
    if (exploringArtist) return;
    stopGrabAnimation();
    const target = returnPending.current && savedPage.current.filters === filterKey ? savedPage.current.column : 0;
    if (gridRef.current) gridRef.current.scrollLeft = target * (strideRef.current || 0);
    columnRef.current = target;
    setColumn(target);
    if (returnPending.current) { returnPending.current = false; gridHeading.current?.focus({ preventScroll: true }); }
  }, [resetKey, filterKey, exploringArtist, stopGrabAnimation]);

  useLayoutEffect(() => {
    if (exploringArtist || !pageSize) return;
    if (restoringAlbum.current !== null) {
      scrollToColumn(Math.min(last, Math.floor(restoringAlbum.current / layout.rows)));
      restoringAlbum.current = null;
    } else {
      scrollToColumn(Math.min(columnRef.current, last));
    }
  }, [exploringArtist, last, layout.rows, pageSize, scrollToColumn]);

  useEffect(() => {
    if (!exploringArtist && !query && !pickedAlbum) savedPage.current = { column: start, filters: filterKey };
  }, [exploringArtist, filterKey, start, pickedAlbum, query]);

  const handleSelect = useCallback((album: AlbumItem, origin: HTMLElement) => {
    anchorIdRef.current = album.id;
    openAlbum(album, origin);
  }, [openAlbum]);
  const { canOpen } = grab;
  const selectCard = useCallback((origin: HTMLElement, album: AlbumItem) => {
    if (canOpen()) handleSelect(album, origin);
  }, [canOpen, handleSelect]);

  const clearFilters = useCallback(() => { setDecade("all"); setGenre("all"); setYear("all"); }, []);
  useEffect(() => {
    if (!isActiveChapter || view.kind !== "album" || !view.openOnArrival) return;
    if (!filtered.length) {
      clearFilters();
      return;
    }
    const origin = pageSize
      ? gridRef.current?.querySelector<HTMLElement>("[data-collection-album-id]")
      : document.querySelector<HTMLElement>("[data-nav-catalog-search] input");
    if (!origin || origin.closest("[inert]")) return;
    handleSelect(filtered[0], origin);
    finishOpeningAlbum(view.album.id);
  }, [clearFilters, filtered, finishOpeningAlbum, handleSelect, isActiveChapter, pageSize, view]);

  const changeDecade = (value: string) => {
    setDecade(value);
    if (!collectionYears(filterScope, value).some((option) => option.id === year)) setYear("all");
  };
  const returnToCollection = () => {
    returnPending.current = true;
    changeQuery("");
  };
  const applyVerification = (result: VerifiedGenre) => {
    setVerification((previous) => previous?.genre === result.genre ? {
      ...result,
      matchedArtistIds: [...new Set([...previous.matchedArtistIds, ...result.matchedArtistIds])],
      checkedArtistIds: [...new Set([...previous.checkedArtistIds, ...result.checkedArtistIds])],
    } : result);
    setGenre(result.genre);
  };
  const hasActiveFilters = decade !== "all" || genre !== "all" || year !== "all";

  return (
    <div
      ref={chapterRef}
      className={styles.chapter}
      data-collection-transition-lite="true"
      data-artist-exploring={exploringArtist}
    >
      <div className={styles.collectionMain}>
      <div className={styles.controls} data-discography={exploringArtist}>
      {artist ? <header className={styles.discographyHeader}>
        <button type="button" className={styles.pageButton} onClick={returnToCollection}><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m7 3-5 5 5 5M2 8h12"/></svg> Volver a Colección</button>
        <h2 className={styles.discographyTitle} title={artist.name}>{artist.name}</h2>
      </header> : <div className={styles.collectionHeading}>
        <h2 ref={gridHeading} tabIndex={-1} className={localActive ? styles.srOnly : styles.title}>
          {localActive ? "Tu colección" : "Resultados"}
        </h2>
        {localActive && <div className={styles.localSearch}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><path d="m12 12 4 4"/></svg>
          <input ref={localSearch} type="search" aria-label="Buscar en tu colección" placeholder="Buscar en tu colección"
            value={localQuery} onChange={(event) => {
              setLocalQuery(event.target.value);
              if (!event.target.value) setLocalTerm("");
            }} />
          {localQuery && <button type="button" aria-label="Limpiar búsqueda local" onClick={() => {
            setLocalQuery(""); setLocalTerm(""); localSearch.current?.focus();
          }}>?</button>}
        </div>}
      </div>}

      <div className={styles.toolbar}>
        {artist ? <div className={`${styles.field} ${styles.genreField}`} onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setGenrePanelOpen(false);
        }} onKeyDown={(event) => {
          if (event.key !== "Escape" || !genrePanelOpen) return;
          event.preventDefault();
          event.stopPropagation();
          setGenrePanelOpen(false);
          genreSelect.current?.focus();
        }}>
          <div className={styles.fieldTitle}>
            <label htmlFor="collection-genre">Género del artista</label>
            {(offerVerification || genreNotice) && <button type="button" className={styles.genreDisclosure} aria-expanded={genrePanelOpen}
              aria-controls="collection-genre-panel" aria-label="Buscar género en Spotify" onClick={() => setGenrePanelOpen(!genrePanelOpen)}>Opciones</button>}
          </div>
          <select ref={genreSelect} id="collection-genre" value={genre} onChange={(event) => {
            if (event.target.value === "__verify") setGenrePanelOpen(true);
            else { setGenre(event.target.value); setGenrePanelOpen(false); }
          }} aria-label="Filtrar por género">
            <option value="all">Todos</option>
            {genre !== "all" && !topGenres.some((item) => item.id === genre) && <option value={genre}>{genreLabel}</option>}
            {topGenres.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            {offerVerification && <option value="__verify">Buscar en Spotify…</option>}
          </select>
          {genrePanelOpen && <div className={styles.genrePanel} id="collection-genre-panel" data-lenis-prevent>
            {genreNotice && <p role="status">{genreNotice}
              {genreError?.status === 401 && <a href="/api/auth/login"> Conectar Spotify</a>}
            </p>}
            {genreWait > 0 && <p role="status">Reintento disponible en {genreWait} s.</p>}
            {offerVerification && <GenreVerification key={artist?.id ?? "saved"}
              artists={verificationArtists} previous={verification} onApply={applyVerification} />}
            {verificationActive && verificationArtists.length > 0 && <p role="status">
              Género comprobado en Spotify · {checkedForContext} de {verificationArtists.length} artistas.
              {checkedForContext < verificationArtists.length && " Resultados parciales."}
            </p>}
            {canRetryGenres && <button type="button" className={styles.retryGenres}
              onClick={artist ? artistGenres.retry : handleLoadGenres} disabled={genreWait > 0 || (!artist && !albums.length)}>
              Reintentar géneros
            </button>}
          </div>}
        </div> : <div className={`${styles.field} ${styles.genreField}`}>
          <span>Género</span>
          <button ref={genreExplorerTrigger} type="button" className={styles.genreExplorerButton} data-collection-genre={genre}
            aria-haspopup="dialog" aria-label="Explorar géneros" onClick={() => setGenreExplorerOpen(true)}>
            <span>{genre === "all" ? "Explorar géneros" : genreLabel}</span><span aria-hidden="true">▾</span>
          </button>
        </div>}
        <label className={styles.field}>
          <span>Década de edición</span>
          <select value={decade} onChange={(event) => changeDecade(event.target.value)} aria-label="Filtrar por década">
            {decades.map((item) => <option key={item.id} value={item.id}>{item.id === "all" ? "Todas" : item.label}</option>)}
            {decade !== "all" && !decades.some((item) => item.id === decade) && <option value={decade}>{decade === "unknown" ? "Sin fecha" : decade}</option>}
          </select>
        </label>
        <label className={styles.field}>
          <span>Año de edición</span>
          <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Filtrar por año de edición">
            {years.map((item) => <option key={item.id} value={item.id}>{item.id === "all" ? "Todos" : item.label}</option>)}
            {year !== "all" && !years.some((item) => item.id === year) && <option value={year}>{year === "unknown" ? "Sin fecha" : year}</option>}
          </select>
        </label>
      </div>
      </div>

      {genreExplorerOpen && !artist && <CollectionGenreExplorer groups={genreGroups} selected={genre}
        onClose={() => setGenreExplorerOpen(false)}
        onFilter={(id) => { setVerification(null); setGenre(id); }}
        onAlbum={(album) => {
          const origin = genreExplorerTrigger.current;
          if (origin) openAlbum(album, origin);
        }}
        status={(explorerNotice || canRetryGenres || albumCoverage.classified > 0) ? <div className={styles.genreExplorerStatus}>
          {albumCoverage.classified > 0 && <p>{albumCoverage.classified} de {albums.length} discos con género
            {!!albumCoverage.sourced && ` · ${albumCoverage.sourced} con fuente del álbum o edición`}.</p>}
          {!loading && genresState !== "loading" && albumCoverage.classified < albums.length &&
            <button type="button" className={styles.retryGenres} onClick={() => {
              setVerification(null); setGenre(UNCLASSIFIED_GENRE); setGenreExplorerOpen(false);
            }}>Ver sin clasificar ({albums.length - albumCoverage.classified})</button>}
          {explorerNotice && <p role="status">{explorerNotice}{(genreError?.status === 401 || collectionError?.status === 401) && <a href="/api/auth/login"> Conectar Spotify</a>}</p>}
          {canRetryGenres && <button type="button" className={styles.retryGenres}
            onClick={handleLoadGenres} disabled={genreWait > 0 || !albums.length}>
            {genreWait ? `Reintentar en ${genreWait} s` : "Reintentar géneros"}
          </button>}
        </div> : undefined}
      />}

      {hasActiveFilters && <div className={styles.activeFilters} aria-label="Filtros activos">
        {genre !== "all" && <button type="button" aria-label={unclassified ? "Quitar filtro sin clasificar" : `Quitar género: ${genre}`} onClick={() => setGenre("all")}>{unclassified ? genreLabel : `Género: ${genreLabel}`} <span aria-hidden="true">×</span></button>}
        {decade !== "all" && <button type="button" aria-label={`Quitar década: ${decade}`} onClick={() => setDecade("all")}>Década: {decade === "unknown" ? "Sin fecha" : decade} <span aria-hidden="true">×</span></button>}
        {year !== "all" && <button type="button" aria-label={`Quitar año: ${year}`} onClick={() => setYear("all")}>Año: {year === "unknown" ? "Sin fecha" : year} <span aria-hidden="true">×</span></button>}
        {hasActiveFilters && <button type="button" className={styles.clearFilters}
          onClick={() => { clearFilters(); if (view.kind === "grid") changeQuery(""); }}>Limpiar filtros</button>}
      </div>}

      <div ref={gridRef} className={styles.gridFrame} hidden={exploringArtist} data-page-size={pageSize} data-filtered-count={filtered.length}
        data-lenis-prevent-touch data-lenis-prevent={grab.dragging ? true : undefined} data-grabbing={grab.dragging} {...grab.handlers}
        onKeyDownCapture={grab.onKeyDownCapture}
        onScroll={(event) => {
          if (!stride || exploringArtist) return;
          const visible = Math.round(event.currentTarget.scrollLeft / stride);
          leadingAlbum.current = visible * layout.rows;
          setColumn(visible);
        }}
        onFocusCapture={(event) => {
        const card = (event.target as HTMLElement).closest<HTMLElement>("[data-collection-album-id]");
        if (!card) return;
        anchorIdRef.current = card.dataset.collectionAlbumId ?? null;
        const index = anchorIdRef.current ? indexById.get(anchorIdRef.current) : undefined;
        if (index !== undefined) leadingAlbum.current = index;
      }}>
        {collectionState === "error" && !searchingCatalog && !pickedAlbum ? (
          <div className={styles.emptyState} role="alert"><div>{collectionError?.message}<div className={styles.recoveryActions}><button type="button" onClick={() => { setNow(Date.now()); void loadCollection(authenticated)?.catch(() => undefined); }} disabled={collectionWait > 0}>Reintentar colección</button>{collectionError?.status === 401 && <a href="/api/auth/login">Conectar Spotify</a>}</div>{collectionWait > 0 && <p>Reintento disponible en {collectionWait} s.</p>}</div></div>
        ) : loading && !searchingCatalog && !pickedAlbum ? (
          <div className={styles.emptyState} role="status">Cargando colección…</div>
        ) : authenticated === false && !cachedAlbums ? (
          <div className={styles.emptyState} role="status"><p>Conectá Spotify para ver tu colección. <a href="/api/auth/login">Conectar Spotify</a></p></div>
        ) : searchingCatalog && !textMatches.length && search.loading ? (
          <div className={styles.emptyState} role="status">Buscando discos…</div>
        ) : searchingCatalog && !textMatches.length && search.error ? (
          <div className={styles.emptyState} role="alert"><div>{search.error.message}
            <div className={styles.recoveryActions}><button type="button" onClick={search.retry}>Reintentar búsqueda</button></div>
          </div></div>
        ) : !pageSize && filtered.length > 0 ? (
          <div className={styles.emptyState} role="status">Ampliá la ventana para ver los discos.</div>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyState} role="status">{searchingCatalog || gridAlbums.length ? "Sin resultados para estos filtros" : "Colección vacía"}</div>
        ) : (
          <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${Math.ceil(filtered.length / layout.rows)}, var(--collection-case-width))` }}>
            {renderedAlbums.map((index) => {
              const album = filtered[index];
              const slot = Math.floor(index / layout.rows);
              const outside = slot < start || slot >= start + layout.columns;
              return <JewelCaseFront key={album.id} album={album} presentation="collection"
                activation="double" tabIndex={outside ? -1 : 0}
                artworkPriority={outside || !isActiveChapter ? "low" : index < start * layout.rows + 2 ? "high" : "auto"}
                gridColumn={slot + 1} gridRow={index % layout.rows + 1}
                onSelect={selectCard} />;
            })}
          </div>
        )}
      </div>

      {!exploringArtist && <footer className={styles.footer}>
        {pageSize > 0 && totalPages > 1 && <>
          <button type="button" className={styles.pageButton} disabled={start === 0} onClick={() => scrollToColumn(Math.max(0, start - layout.columns), true)}>Anterior</button>
          <span className={styles.pageLabel}>Página {safePage + 1} de {totalPages}</span>
          <button type="button" className={styles.pageButton} disabled={start >= last} onClick={() => scrollToColumn(Math.min(last, start + layout.columns), true)}>Siguiente</button>
        </>}
      </footer>}
      {exploringArtist && <section className={styles.artistArea} aria-label={artist ? `Discos de ${artist.name}` : "Discos del artista"}
        data-testid="artist-discography" data-artist-id={artist?.id}>
        {artistCatalog.error && <div className={styles.artistNotice} role="alert">
          {artistCatalog.error.message} <button type="button" className={styles.retryGenres} onClick={artistCatalog.retry}>Reintentar catálogo</button>
          {artistCatalog.error.status === 401 && <a href="/api/auth/login"> Conectar Spotify</a>}
        </div>}
        {authenticated === true && !catalogHasOrder && <p className={styles.artistNotice} role="status">Cargando discos…</p>}
        {artist && catalogHasOrder && <ArtistDiscography3D key={artist.id} albums={filteredArtist} active={artistActive} onOpen={openAlbum} />}
        {!filteredArtist.length && (catalogHasOrder || authenticated === false) && !artistCatalog.error && <div className={styles.emptyState} role="status">
            {authenticated === false ? <p>Conectá Spotify para buscar artistas. <a href="/api/auth/login">Conectar Spotify</a></p>
              : !artist ? "Elegí un artista en el buscador." : artistAlbums.length ? "Sin resultados para estos filtros" : "Este artista no tiene álbumes disponibles."}
          </div>}
      </section>}
      </div>
    </div>
  );
}
