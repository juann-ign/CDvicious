"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { representativeGenreAlbums, type GenreGroup } from "@/lib/collectionFilters";
import { normalizeSearchText } from "@/lib/searchText";
import type { AlbumItem } from "@/types/crate";
import { JewelCaseFront } from "./JewelCaseFront";
import styles from "./CollectionGenreExplorer.module.css";

interface Props {
  groups: GenreGroup[];
  selected: string;
  status?: ReactNode;
  onFilter: (genre: string) => void;
  onAlbum: (album: AlbumItem) => void;
  onClose: () => void;
}

export function CollectionGenreExplorer({ groups, selected, status, onFilter, onAlbum, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const familyScroll = useRef(0);
  const subgenreControls = useRef(new Map<string, HTMLButtonElement>());
  const [family, setFamily] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const category = groups.find(({ id }) => id === family);
  const term = normalizeSearchText(query);
  const visible = useMemo(() => {
    if (!term || category) return category?.subgenres ?? groups;
    const matches = new Map<string, GenreGroup>();
    for (const item of groups) {
      for (const candidate of [item, ...item.subgenres]) {
        if (normalizeSearchText(candidate.id).includes(term)) matches.set(candidate.id, candidate);
      }
    }
    return [...matches.values()];
  }, [category, groups, term]);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    heading.current?.focus();
    return () => element.close();
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="collection-genre-heading"
    data-lenis-prevent onClick={(event) => { if (event.target === dialog.current) close(); }}
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className={styles.surface}>
      <header className={styles.header}>
        <div className={styles.title}>
          {category && <button type="button" className={styles.control}
            onClick={() => {
              setFamily(null);
              requestAnimationFrame(() => {
                if (content.current) content.current.scrollTop = familyScroll.current;
                subgenreControls.current.get(category.id)?.focus({ preventScroll: true });
              });
            }}>← Géneros</button>}
          <h2 ref={heading} id="collection-genre-heading" tabIndex={-1}>{category?.id ?? "Géneros de tu colección"}</h2>
        </div>
        <div className={styles.actions}>
          {!category && groups.length > 0 && <input type="search" className={styles.search}
            aria-label="Buscar géneros y subgéneros" placeholder="Buscar géneros" value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (content.current) content.current.scrollTop = 0;
            }} />}
          <button type="button" className={styles.control} aria-label="Cerrar explorador de géneros" onClick={close}>×</button>
        </div>
      </header>
      <div ref={content} className={styles.content} data-lenis-prevent>
        {status}
        {term && !category && !visible.length && <p role="status">No hay géneros que coincidan con la búsqueda.</p>}
        {!visible.length && !status && <p role="status">Tu colección todavía no tiene géneros disponibles.</p>}
        <ul className={styles.groups}>
          {visible.map((group) => {
            const covers = representativeGenreAlbums(group.albums);
            return <li key={group.id} className={styles.group}>
              <ul className={styles.stack} data-spotify-static={process.env.NEXT_PUBLIC_SPOTIFY_MOCK !== "1" || undefined} aria-label={`Álbumes de ${group.id}`}>
                {covers.map((album, index) => <li key={album.id} style={{ "--offset": index, "--layer": covers.length - index } as CSSProperties}>
                  <JewelCaseFront album={album} onSelect={() => { close(); onAlbum(album); }} />
                  <span className={styles.inspection} aria-hidden="true">
                    <strong>{album.name}</strong><span>{album.artists.map(({ name }) => name).join(", ")}</span>
                  </span>
                </li>)}
              </ul>
              <div className={styles.actions}>
                <button type="button" className={styles.filter} aria-pressed={selected === group.id}
                  onClick={() => { close(); onFilter(group.id); }}>{group.id}<span aria-hidden="true"> · {group.albums.length}</span></button>
                {!!group.subgenres.length && <button type="button" className={styles.control}
                  ref={(button) => {
                    if (button) subgenreControls.current.set(group.id, button);
                    else subgenreControls.current.delete(group.id);
                  }}
                  aria-label={`Subgéneros de ${group.id}`}
                  onClick={() => {
                    familyScroll.current = content.current?.scrollTop ?? 0;
                    setFamily(group.id);
                    requestAnimationFrame(() => {
                      if (content.current) content.current.scrollTop = 0;
                      heading.current?.focus({ preventScroll: true });
                    });
                  }}>Subgéneros ›</button>}
              </div>
            </li>;
          })}
        </ul>
      </div>
    </div>
  </dialog>;
}
