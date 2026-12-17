"use client";

import { useEffect, useState } from "react";
import { isCollectionAlbum } from "@/lib/collectionFilters";
import type { AlbumMetadata } from "@/lib/albumMetadata";

type Result = { data?: AlbumMetadata; error?: boolean; retryAt?: number };
type Entry = { controller: AbortController; promise: Promise<Result>; users: number; until: number };
const entries = new Map<string, Entry>();

function subscribe(id: string) {
  const cached = entries.get(id);
  if (cached && cached.until > Date.now() && !cached.controller.signal.aborted) {
    cached.users++;
    return cached;
  }
  const controller = new AbortController();
  const entry: Entry = {
    controller, users: 1, until: Infinity,
    promise: fetch(`/api/album/${encodeURIComponent(id)}/release-meta`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const after = response.headers.get("Retry-After");
        const retryAt = after ? Date.now() + (Number(after) || 0) * 1000 : undefined;
        if (!response.ok) return { error: true, retryAt };
        const data = await response.json() as AlbumMetadata;
        if (!isCollectionAlbum(data.album) || data.album.id !== id) return { error: true };
        return { data, retryAt };
      })
      .catch(() => ({ error: true } as Result))
      .then(result => {
        entry.until = Math.max(result.retryAt ?? 0, Date.now() + (result.data?.state === "complete" ? 300_000 : 15_000));
        return result;
      }),
  };
  if (entries.size >= 128) {
    for (const [key, old] of entries) {
      if (!old.users) { entries.delete(key); break; }
    }
  }
  entries.set(id, entry);
  return entry;
}

export function useAlbumMetadata(id: string | undefined, active = true) {
  const [value, setValue] = useState<{ id: string; result: Result }>();
  const [revision, setRevision] = useState(0);
  const current = active && value?.id === id ? value?.result : undefined;
  useEffect(() => {
    if (!id || !active) return;
    const entry = subscribe(id);
    let current = true;
    void entry.promise.then(result => { if (current) setValue({ id, result }); });
    return () => {
      current = false;
      entry.users--;
      queueMicrotask(() => {
        if (!entry.users && entry.until === Infinity) {
          entry.controller.abort();
          if (entries.get(id) === entry) entries.delete(id);
        }
      });
    };
  }, [id, active, revision]);
  return { ...current, loading: Boolean(id && active && !current), retry: () => {
    if (!id || (current?.retryAt ?? 0) > Date.now()) return;
    if (entries.get(id)?.until !== Infinity) entries.delete(id);
    setValue(undefined);
    setRevision(previous => previous + 1);
  } };
}
