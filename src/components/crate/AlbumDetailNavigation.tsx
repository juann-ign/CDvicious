"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRailActions } from "@/components/scroll/RailContext";
import { useDiscPlaybackLaunch } from "@/hooks/useDiscPlaybackLaunch";
import { useAlbumMetadata } from "@/hooks/useAlbumMetadata";
import { getPlaybackState } from "@/lib/playbackSnapshotCoordinator";
import { useCollectionCache } from "@/lib/collectionClient";
import { hasEditionGenres } from "@/lib/collectionFilters";
import { bestAlbumMetadata } from "@/lib/albumMetadata";
import { relatedAlbums, type RelatedAlbum } from "@/lib/relatedAlbums";
import { scheduleAfterPaint } from "@/lib/scheduleAfterPaint";
import type { AlbumItem } from "@/types/crate";
import { AlbumDetailPage } from "./AlbumDetailPage";
import { RailFlyingDisc } from "./RailFlyingDisc";
import styles from "./AlbumDetailNavigation.module.css";
import { useAlbumQueue } from "./AlbumQueue";

type Selection = { album: AlbumItem; origin: HTMLElement; originAlbumId: string; sourceChapter: number; playOnOpen?: boolean; error?: string; onConfirmed?: () => void };
type Actions = {
  openAlbum: (album: AlbumItem, origin: HTMLElement, playOnOpen?: boolean, onConfirmed?: () => void) => void;
  browseAlbum: (album: AlbumItem) => void;
  closeAlbum: (restoreFocus?: boolean) => boolean;
  recoverAlbum: (selection: Selection, error: string) => void;
};

const AlbumDetailActions = createContext<Actions | null>(null);
const AlbumDetailSelection = createContext<Selection | null>(null);

export function useAlbumDetailActions() {
  const actions = useContext(AlbumDetailActions);
  if (!actions) throw new Error("Album detail requires its navigation provider");
  return actions;
}

export function AlbumDetailNavigation({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const current = useRef<Selection | null>(null);
  const select = useCallback((next: Selection | null) => {
    current.current = next;
    setSelection(next);
  }, []);
  const openAlbum = useCallback((album: AlbumItem, origin: HTMLElement, playOnOpen = false, onConfirmed?: () => void) => {
    if (current.current || getPlaybackState().busy) return;
    select({ album, origin, originAlbumId: album.id, playOnOpen, onConfirmed, sourceChapter: Number(document.documentElement.dataset.chapter ?? 0) });
  }, [select]);
  const browseAlbum = useCallback((album: AlbumItem) => {
    const entry = current.current;
    if (!entry || getPlaybackState().busy) return;
    select({ ...entry, album, playOnOpen: false, error: undefined, onConfirmed: undefined });
  }, [select]);
  const closeAlbum = useCallback((restoreFocus = true) => {
    const entry = current.current;
    if (!entry) return false;
    select(null);
    if (restoreFocus) requestAnimationFrame(() => {
      if (current.current) return;
      const origin = entry.origin.isConnected ? entry.origin : [...document.querySelectorAll<HTMLElement>(
        "[data-collection-album-id], [data-batea-album-id], button[data-album-id]",
      )].find((node) => !node.closest("[inert]") &&
        (node.dataset.collectionAlbumId ?? node.dataset.bateaAlbumId ?? node.dataset.albumId) === entry.originAlbumId);
      if (origin && !origin.closest("[inert]")) origin.focus({ preventScroll: true });
      else if (entry.onConfirmed) document.querySelector<HTMLButtonElement>("[data-queue-trigger]")?.focus({ preventScroll: true });
    });
    return true;
  }, [select]);
  const recoverAlbum = useCallback((entry: Selection, error: string) => {
    select({ ...entry, playOnOpen: false, error });
  }, [select]);
  const actions = useMemo(() => ({ openAlbum, browseAlbum, closeAlbum, recoverAlbum }), [openAlbum, browseAlbum, closeAlbum, recoverAlbum]);
  return <AlbumDetailActions.Provider value={actions}>
    <AlbumDetailSelection.Provider value={selection}>{children}</AlbumDetailSelection.Provider>
  </AlbumDetailActions.Provider>;
}

export function AlbumDetailHost() {
  const queue = useAlbumQueue();
  const selection = useContext(AlbumDetailSelection);
  const { browseAlbum, closeAlbum, recoverAlbum } = useAlbumDetailActions();
  const { albums } = useCollectionCache();
  const { start, stop } = useRailActions();
  const { flight, launch, onArrive, onDone } = useDiscPlaybackLaunch<AlbumItem>();
  const host = useRef<HTMLDivElement>(null);
  const sourceChapter = selection?.sourceChapter;
  const selectedAlbum = selection?.album;
  const cachedAlbum = albums?.find(({ id }) => id === selectedAlbum?.id);
  const existing = selectedAlbum ? bestAlbumMetadata(selectedAlbum, cachedAlbum) : undefined;
  const metadata = useAlbumMetadata(existing?.id, Boolean(existing && !hasEditionGenres(existing) && !selection?.playOnOpen));
  const [related, setRelated] = useState<{ album: AlbumItem; catalog: AlbumItem[]; items: RelatedAlbum[] } | null>(null);
  const album = useMemo(() => {
    if (!selectedAlbum) return undefined;
    return bestAlbumMetadata(bestAlbumMetadata(selectedAlbum, cachedAlbum), metadata.data?.album);
  }, [selectedAlbum, cachedAlbum, metadata.data]);
  const suggestions = related && related.album === album && related.catalog === albums ? related.items : undefined;
  const playOnOpen = selection?.playOnOpen;
  useEffect(() => {
    if (!album || !albums || playOnOpen) return;
    return scheduleAfterPaint(() => {
      if (!getPlaybackState().busy) setRelated({ album, catalog: albums, items: relatedAlbums(album, albums) });
    });
  }, [album, albums, playOnOpen]);

  useLayoutEffect(() => {
    if (sourceChapter === undefined) return;
    const root = host.current?.closest<HTMLElement>("[data-rail-ready]");
    const rail = root?.querySelector<HTMLElement>("[data-rail-wrapper]");
    if (!root || !rail) return;
    const token = Symbol("album-detail");
    const wasInert = rail.inert;
    rail.inert = true;
    root.dataset.albumDetailOpen = "true";
    root.dataset.albumDetailChapter = String(sourceChapter);
    stop(token);
    return () => {
      rail.inert = wasInert;
      delete root.dataset.albumDetailOpen;
      delete root.dataset.albumDetailChapter;
      start(token);
    };
  }, [sourceChapter, start, stop]);

  return <>
    {selection && album && <div ref={host} className={styles.host} data-album-detail-host data-lenis-prevent>
      <AlbumDetailPage key={album.id} album={album} initialPlayError={selection.error} playOnOpen={selection.playOnOpen}
        queueState={queue?.ready ? queue.albums.some(item => item.id === album.id) ? "added" : "available" : undefined}
        onAddToQueue={() => queue?.add(album)}
        metadataStatus={metadata.loading ? "Consultando géneros…" : metadata.error ? "No se pudieron consultar los géneros." :
          metadata.data?.state === "ambiguous" ? "Hay datos contradictorios sobre este álbum." :
          metadata.data?.state === "partial" ? "Metadata parcial." : !album.genres?.length ? "Géneros sin informar." : undefined}
        onRetryMetadata={metadata.error || metadata.data?.state === "partial" ? metadata.retry : undefined}
        suggestions={suggestions} onBrowseAlbum={browseAlbum}
        onClose={() => closeAlbum()} onLoad={() => closeAlbum(false)}
        onPlay={(origin, execution) => launch(selection.album, origin, execution, {
          sourceChapter: selection.sourceChapter,
          onCaptured: () => closeAlbum(false),
          onConfirmed: selection.onConfirmed,
          onRecover: (message) => recoverAlbum(selection, message),
        })} />
    </div>}
    {flight && <RailFlyingDisc key={flight.execution.attempt.attemptId} origin={flight.origin}
      execution={flight.execution} onArrive={onArrive} onDone={onDone} />}
  </>;
}
