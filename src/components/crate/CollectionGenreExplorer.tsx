"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { representativeGenreAlbums, type GenreGroup } from "@/lib/collectionFilters";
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
  const subgenreControls = useRef(new Map<string, HTMLButtonElement>());
  const [family, setFamily] = useState<string | null>(null);
  const category = groups.find(({ id }) => id === family);
  const visible = category?.subgenres ?? groups;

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
              requestAnimationFrame(() => subgenreControls.current.get(category.id)?.focus());
            }}>← Géneros</button>}
          <h2 ref={heading} id="collection-genre-heading" tabIndex={-1}>{category?.id ?? "Géneros de tu colección"}</h2>
        </div>
        <button type="button" className={styles.control} aria-label="Cerrar explorador de géneros" onClick={close}>×</button>
      </header>
      <div className={styles.content} data-lenis-prevent>
        {status}
        {!visible.length && !status && <p role="status">Tu colección todavía no tiene géneros disponibles.</p>}
        <ul className={styles.groups}>
          {visible.map((group) => {
            const covers = representativeGenreAlbums(group.albums);
            return <li key={group.id} className={styles.group}>
              <ul className={styles.stack} aria-label={`Álbumes de ${group.id}`}>
                {covers.map((album, index) => <li key={album.id} style={{ "--offset": index, "--layer": covers.length - index } as CSSProperties}>
                  <JewelCaseFront album={album} onSelect={() => { close(); onAlbum(album); }} />
                </li>)}
              </ul>
              <div className={styles.actions}>
                <button type="button" className={styles.filter} aria-pressed={selected === group.id}
                  onClick={() => { close(); onFilter(group.id); }}>{group.id}</button>
                {!!group.subgenres.length && <button type="button" className={styles.control}
                  ref={(button) => {
                    if (button) subgenreControls.current.set(group.id, button);
                    else subgenreControls.current.delete(group.id);
                  }}
                  aria-label={`Subgéneros de ${group.id}`}
                  onClick={() => {
                    setFamily(group.id);
                    requestAnimationFrame(() => heading.current?.focus());
                  }}>Subgéneros ›</button>}
              </div>
            </li>;
          })}
        </ul>
      </div>
    </div>
  </dialog>;
}
