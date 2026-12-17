"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { supportsDiscFlightMotion } from "@/lib/discFlightGeometry";
import { useAlbumTracks } from "@/hooks/useAlbumTracks";
import { collectionYear } from "@/lib/collectionFilters";
import { formatTime } from "../ProgressBar";
import type { ArtistRelease } from "@/types/artist";
import { ArtistDiscScene, discCover } from "./ArtistDiscScene";
import type { DiscNavigation } from "@/lib/artistDiscScroll";
import { ArtistAlbumSearch } from "./ArtistAlbumSearch";
import { ArtistAlbumNavigation } from "./ArtistAlbumNavigation";
import { SpotifyAlbumCredit } from "@/components/SpotifyAlbumCredit";
import styles from "./ArtistDiscography3D.module.css";

class SceneBoundary extends Component<{ children: ReactNode; onUnavailable: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onUnavailable(); }
  render() { return this.state.failed ? null : this.props.children; }
}

type OpenAlbum = (album: ArtistRelease, origin: HTMLElement, playOnOpen?: boolean) => void;
type Props = { albums: ArtistRelease[]; active: boolean; onOpen: OpenAlbum };

function ArtistTrackList({ albumId, active }: { albumId: string; active: boolean }) {
  const { tracks, loading, error, errorMessage, canRetry, retry } = useAlbumTracks(albumId, active);
  const multiDisc = tracks?.some((track) => track.disc_number > 1);

  return <section className={styles.tracks} aria-label="Lista de pistas" aria-busy={loading}>
    <h3>Pistas</h3>
    {loading ? <p role="status">Cargando pistas…</p>
      : error ? <div className={styles.trackError} role="alert">
        <p>{errorMessage ?? "No se pudieron cargar las pistas."}</p>
        {canRetry && <button type="button" onClick={retry}>Reintentar</button>}
      </div>
      : tracks?.length ? <ol className={styles.trackList} tabIndex={0} aria-label="Pistas del álbum" data-lenis-prevent
        onKeyDown={(event) => {
          if (["Home", "End", "ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(event.key)) event.stopPropagation();
        }}>
        {tracks.map((track) => <li key={track.position}>
          <span>{multiDisc ? track.disc_number + "." : ""}{track.track_number}</span>
          <span>{track.name}</span>
          <span>{track.duration_ms > 0 ? formatTime(track.duration_ms) : "—"}</span>
        </li>)}
      </ol> : <p role="status">El álbum no informa pistas.</p>}
  </section>;
}

export function ArtistDiscography3D({ albums, active, onOpen }: Props) {
  const [choice, setChoice] = useState({ id: "", index: 0, navigation: null as DiscNavigation | null });
  const [presentedId, setPresentedId] = useState("");
  const [webgl, setWebgl] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [dragging, setDragging] = useState(false);
  const progress = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panelContent = useRef<HTMLDivElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ pointer: number; x: number; last: number; moved: boolean } | null>(null);
  const draggedAt = useRef(-Infinity);
  const found = albums.findIndex(({ id }) => id === choice.id);
  const index = found >= 0 ? found : Math.min(choice.index, Math.max(0, albums.length - 1));
  const target = albums[index];
  const animateSelection = Boolean(active && webgl && !reduced && choice.navigation && target?.id === choice.id && index === choice.index);
  const current = (animateSelection && albums.find(({ id }) => id === presentedId)) || target;

  useEffect(() => {
    if (!animateSelection) setPresentedId(target?.id ?? "");
  }, [animateSelection, target?.id]);

  useEffect(() => {
    if (!animateSelection || current?.id !== target?.id) return;
    const animation = panelContent.current?.animate([{ opacity: .76 }, { opacity: 1 }], {
      duration: 190, easing: "ease-out",
    });
    return () => animation?.cancel();
  }, [animateSelection, current?.id, target?.id]);

  useEffect(() => {
    if (target && (target.id !== choice.id || index !== choice.index)) {
      setChoice({ id: target.id, index, navigation: null });
    }
  }, [choice, target, index]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    setWebgl(supportsDiscFlightMotion());
    return () => motion.removeEventListener("change", update);
  }, []);

  const unavailable = useCallback(() => setWebgl(false), []);
  const navigate = useCallback((value: number, navigation: DiscNavigation, relative = false) => {
    setChoice((previous) => {
      const present = albums.findIndex(({ id }) => id === previous.id);
      const from = present >= 0 ? present : previous.index;
      const index = Math.max(0, Math.min(albums.length - 1, relative ? from + value : value));
      const album = albums[index];
      return album && album.id !== previous.id ? { id: album.id, index, navigation } : previous;
    });
  }, [albums]);
  const step = useCallback((delta: number) => navigate(delta, "step", true), [navigate]);
  const seek = useCallback((index: number) => navigate(index, "seek"), [navigate]);
  const showPosition = useCallback((position: number) => {
    const scale = progress.current;
    if (!scale) return;
    scale.style.setProperty("--position", String(position));
    scale.dataset.position = position.toFixed(3);
    const viewport = scale.parentElement;
    if (!viewport || viewport.scrollWidth <= viewport.clientWidth || scale.dataset.preview === "true"
      || scale.contains(document.activeElement)) return;
    const x = (position + .5) / scale.childElementCount * scale.clientWidth;
    if (x < viewport.scrollLeft || x > viewport.scrollLeft + viewport.clientWidth) {
      viewport.scrollLeft = x - viewport.clientWidth / 2;
    }
  }, []);
  useEffect(() => { if (!animateSelection) showPosition(index); }, [animateSelection, index, showPosition]);

  const hasCurrent = Boolean(current);
  useEffect(() => {
    const surface = stage.current;
    if (!surface) return;
    let sum = 0;
    let previous = 0;
    let accepted = false;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      event.preventDefault();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const now = performance.now();
      if (now - previous > 160) { sum = 0; accepted = false; }
      previous = now;
      sum += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 64 : 1);
      if (!accepted && Math.abs(sum) >= 38) { step(Math.sign(sum)); accepted = true; }
    };
    surface.addEventListener("wheel", wheel, { passive: false });
    return () => surface.removeEventListener("wheel", wheel);
  }, [step, hasCurrent]);

  if (!current) return null;
  const chooseDisc = (next: number) => {
    if (performance.now() - draggedAt.current < 180 || gesture.current?.moved) return;
    if (next === index && current.id === target?.id && openButton.current) onOpen(current, openButton.current);
    else navigate(next, "step");
  };
  const finishDrag = (pointer: number) => {
    if (gesture.current?.pointer !== pointer) return;
    if (gesture.current.moved) draggedAt.current = performance.now();
    gesture.current = null;
    setDragging(false);
  };
  const year = collectionYear(current.release_date);
  const genres = current.genres?.join(" · ");
  const neighbors = albums.slice(Math.max(0, index - 2), index + 3);
  return <div className={styles.catalog} data-testid="artist-catalog-3d" data-selected-album={current.id}
    onKeyDown={(event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "ArrowRight") step(1);
      else if (event.key === "Home") seek(0);
      else if (event.key === "End") seek(albums.length - 1);
      else return;
      event.preventDefault();
      event.stopPropagation();
    }}>
    <div className={styles.viewer}
      onPointerMove={(event) => {
        const move = gesture.current;
        if (!move || move.pointer !== event.pointerId) return;
        if (!move.moved && Math.abs(event.clientX - move.x) > 9) {
          move.moved = true;
          stage.current?.setPointerCapture(event.pointerId);
          setDragging(true);
        }
        const distance = event.clientX - move.last;
        if (move.moved && Math.abs(distance) >= 62) {
          const count = Math.trunc(distance / 62);
          move.last += count * 62;
          step(-count);
        }
      }}
      onPointerUp={(event) => finishDrag(event.pointerId)}
      onPointerCancel={(event) => finishDrag(event.pointerId)}
      onLostPointerCapture={(event) => finishDrag(event.pointerId)}
      onPointerLeave={(event) => { if (!gesture.current?.moved) finishDrag(event.pointerId); }}>
      <ArtistAlbumSearch albums={albums} currentId={current.id} onChoose={seek}/>
      <div ref={stage} data-testid="artist-disc-stage" className={styles.stage} data-lenis-prevent data-dragging={dragging}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          draggedAt.current = -Infinity;
          gesture.current = { pointer: event.pointerId, x: event.clientX, last: event.clientX, moved: false };
        }}>
        {webgl ? <SceneBoundary onUnavailable={unavailable}>
          <ArtistDiscScene albums={albums} selected={index} active={active} reduced={reduced}
            animateSelection={animateSelection} navigation={choice.navigation ?? "step"}
            onPresent={setPresentedId} onPosition={showPosition}
            onChoose={chooseDisc} onUnavailable={unavailable} />
        </SceneBoundary> : <div className={styles.fallback} data-testid="artist-catalog-fallback">
          {neighbors.map((album) => <button type="button" key={album.id} aria-label={album.name}
            aria-current={album.id === current.id} onClick={() => chooseDisc(albums.indexOf(album))}>
            {discCover(album) ? <span style={{ backgroundImage: `url("${discCover(album)}")` }} />
              : <span />}
          </button>)}
        </div>}
      </div>
      <ArtistAlbumNavigation albums={albums} index={index} currentId={current.id} progress={progress} step={step} navigate={seek}/>
    </div>
    <article className={styles.info} data-testid="artist-album-panel">
      <div ref={panelContent}>
        <header className={styles.metadata} aria-live="polite" aria-atomic="true">
          <h2>{current.name}</h2>
          <p className={styles.artist}>{current.artists.map(({ name }) => name).join(", ")}</p>
          <dl className={styles.edition}>
            <div><dt>Año</dt><dd>{year === "unknown" ? "Sin informar" : year}</dd></div>
            <div><dt>{current.genreMetadata?.source === "spotify-artist" ? "Género del artista" : "Género del álbum"}</dt><dd title={genres}>{genres || "Sin informar"}</dd></div>
          </dl>
          <SpotifyAlbumCredit id={current.id} name={current.name} cover={current.images[0]?.url} />
        </header>
        <ArtistTrackList key={current.id} albumId={current.id} active={active} />
      </div>
      <div className={styles.actions}>
        <button ref={openButton} type="button" data-album-id={current.id} onClick={(event) => onOpen(current, event.currentTarget)}>
          Ver álbum
        </button>
        <button type="button" onClick={(event) => onOpen(current, event.currentTarget, true)}><span aria-hidden="true">▶</span> Reproducir</button>
      </div>
    </article>
  </div>;
}
