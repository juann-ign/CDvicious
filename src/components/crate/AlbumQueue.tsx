"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSpotifyPlayer } from "@/components/SpotifyPlayerProvider";
import { useNowPlaying } from "@/hooks/useNowPlaying";
import { getClientUserProfile } from "@/lib/clientProfile";
import { isCollectionAlbum } from "@/lib/collectionFilters";
import type { AlbumItem } from "@/types/crate";
import { useAlbumDetailActions } from "./AlbumDetailNavigation";
import styles from "./TunerChapter.module.css";

const DEMO = process.env.NEXT_PUBLIC_SPOTIFY_MOCK === "1";
type Queue = { owner: string; albums: AlbumItem[] };
const QueueContext = createContext<{
  albums: AlbumItem[];
  add: (album: AlbumItem) => void;
  remove: (id: string) => void;
  move: (id: string, by: -1 | 1) => void;
  clear: () => void;
  ready: boolean;
  owner: string | null;
} | null>(null);

function storageKey(owner: string) { return `cdvicious:album-queue:v1:${owner}`; }

function restore(owner: string): AlbumItem[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey(owner)) ?? "[]");
    return Array.isArray(value)
      ? [...new Map(value.filter(isCollectionAlbum).filter(album => DEMO ? /^spotify:album:[\w-]+$/.test(album.uri)
        : album.uri === `spotify:album:${album.id}`).map(album => [album.id, album])).values()]
      : [];
  } catch { return []; }
}

export function AlbumQueueProvider({ children }: { children: ReactNode }) {
  const { authenticated } = useSpotifyPlayer();
  const [queue, setQueue] = useState<Queue | null>(null);
  useEffect(() => {
    if (authenticated !== true) { setQueue(null); return; }
    if (DEMO) { setQueue({ owner: "demo", albums: restore("demo") }); return; }
    let active = true;
    void getClientUserProfile().then(profile => {
      if (active && profile.accountKey) setQueue({ owner: profile.accountKey, albums: restore(profile.accountKey) });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [authenticated]);

  const active = authenticated === true ? queue : null;
  useEffect(() => {
    if (!active) return;
    try { sessionStorage.setItem(storageKey(active.owner), JSON.stringify(active.albums)); } catch { /* Keep the queue in memory. */ }
  }, [active]);

  const update = (change: (albums: AlbumItem[]) => AlbumItem[]) => {
    if (!active) return;
    setQueue(previous => previous?.owner === active.owner ? { ...previous, albums: change(previous.albums) } : previous);
  };

  return <QueueContext.Provider value={{
    albums: active?.albums ?? [], ready: Boolean(active), owner: active?.owner ?? null,
    add: album => update(albums => albums.some(item => item.id === album.id) ? albums : [...albums, album]),
    remove: id => update(albums => albums.filter(album => album.id !== id)),
    move: (id, by) => update(albums => {
      const from = albums.findIndex(album => album.id === id);
      const to = from + by;
      if (from < 0 || to < 0 || to >= albums.length) return albums;
      const next = [...albums];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    }),
    clear: () => update(() => []),
  }}>{children}</QueueContext.Provider>;
}

export function useAlbumQueue() { return useContext(QueueContext); }

export function AlbumQueuePanel() {
  const queue = useAlbumQueue();
  const { openAlbum } = useAlbumDetailActions();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { data } = useNowPlaying(open && Boolean(queue?.ready));
  const lastFocused = useRef<string | null>(null);
  useEffect(() => {
    if (open) {
      const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button[data-queue-id]") ?? []);
      (buttons.find(button => button.dataset.queueId === lastFocused.current) ?? buttons[0])?.focus();
    }
  }, [open]);
  if (!queue) return null;
  return <div className={styles.queueAnchor} data-lenis-prevent onKeyDown={event => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    setOpen(false);
    trigger.current?.focus();
  }}>
    <button ref={trigger} data-queue-trigger className={styles.control} type="button" aria-expanded={open} aria-controls="album-queue"
      onClick={() => setOpen(!open)}>Cargador {queue.albums.length > 0 && `· ${queue.albums.length}`}</button>
    {open && <div ref={panel} id="album-queue" className={styles.queue} role="region" aria-label="Cargador de álbumes">
      {data?.track && <p><strong>{data.isPlaying ? "Sonando" : "En pausa"}</strong> · {data.track.album.name}</p>}
      {!queue.ready ? <p>El Cargador necesita identificar la sesión.</p> : !queue.albums.length ? <p>No hay álbumes pendientes.</p> : <>
        <ol>{queue.albums.map((album, index) => <li key={album.id}>
          <button className={styles.control} type="button" data-queue-id={album.id}
            aria-label={`Cargar ${album.name}`} onFocus={() => { lastFocused.current = album.id; }}
            onClick={event => { openAlbum(album, event.currentTarget, true, () => queue.remove(album.id)); setOpen(false); }}>
            ▶ {album.name}
          </button>
          <button className={styles.control} type="button" aria-label={`Subir ${album.name}`} disabled={!index} onClick={() => queue.move(album.id, -1)}>↑</button>
          <button className={styles.control} type="button" aria-label={`Bajar ${album.name}`} disabled={index === queue.albums.length - 1} onClick={() => queue.move(album.id, 1)}>↓</button>
          <button className={styles.control} type="button" aria-label={`Quitar ${album.name}`} onClick={() => queue.remove(album.id)}>×</button>
        </li>)}</ol>
        <button className={styles.control} type="button" onClick={queue.clear}>Vaciar Cargador</button>
      </>}
    </div>}
  </div>;
}
