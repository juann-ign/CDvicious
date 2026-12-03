"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { collectionYear } from "@/lib/collectionFilters";
import { matchesSearchText, normalizeSearchText, searchWords } from "@/lib/searchText";
import type { ArtistRelease } from "@/types/artist";
import collectionStyles from "./CollectionChapter.module.css";
import styles from "./ArtistDiscography3D.module.css";

function HighlightedTitle({ title, query }: { title: string; query: string }) {
  const words = searchWords(normalizeSearchText(query));
  return title.normalize("NFC").split(/([\p{L}\p{N}]+)/u).map((part, index) => {
    const value = normalizeSearchText(part);
    const term = words.find((word) => value.includes(word));
    if (!term) return part;
    const start = value.indexOf(term);
    return <span key={index}>{part.slice(0, start)}<mark>{part.slice(start, start + term.length)}</mark>{part.slice(start + term.length)}</span>;
  });
}

export function ArtistAlbumSearch({ albums, currentId, onChoose }: {
  albums: ArtistRelease[]; currentId: string; onChoose: (index: number) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const normalized = normalizeSearchText(query);
  const editing = term !== normalized;
  const expanded = open && Boolean(normalized);

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(normalized), 150);
    return () => window.clearTimeout(timer);
  }, [normalized]);

  const results = useMemo(() => {
    if (!term) return [];
    return albums.flatMap((album, index) => matchesSearchText(term, album.name) ? [{
      album, index, weight: normalizeSearchText(album.name) === term ? 2 : normalizeSearchText(album.name).startsWith(term) ? 1 : 0,
    }] : []).sort((a, b) => b.weight - a.weight);
  }, [albums, term]);
  const activeIndex = editing ? -1 : Math.min(highlight, results.length - 1);

  useEffect(() => {
    const container = list.current;
    const option = container?.children[activeIndex];
    if (!expanded || !container || !option) return;
    const frame = container.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.top < frame.top) container.scrollTop += row.top - frame.top;
    else if (row.bottom > frame.bottom) container.scrollTop += row.bottom - frame.bottom;
  }, [activeIndex, expanded, results]);

  const choose = (result: typeof results[number]) => {
    setOpen(false);
    setQuery(result.album.name);
    onChoose(result.index);
    input.current?.focus();
  };

  return <div className={styles.albumSearch} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <div className={`${collectionStyles.search} ${styles.searchInput}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
      <input ref={input} role="combobox" type="text" aria-label="Buscar álbum en la discografía"
        autoComplete="off" placeholder="Buscar un álbum" value={query}
        aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded ? id : undefined}
        aria-activedescendant={expanded && activeIndex >= 0 ? id + "-" + activeIndex : undefined}
        onClick={() => setOpen(true)} onFocus={() => setOpen(true)}
        onChange={(event) => { setQuery(event.target.value); setHighlight(0); setOpen(true); }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape" && expanded) {
            event.preventDefault();
            setOpen(false);
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (!editing && results.length) {
              const delta = event.key === "ArrowDown" ? 1 : -1;
              setHighlight(expanded ? (activeIndex + delta + results.length) % results.length : delta > 0 ? 0 : results.length - 1);
            }
          } else if (event.key === "Enter" && expanded) {
            event.preventDefault();
            if (activeIndex >= 0) choose(results[activeIndex]);
          }
        }} />
      {query && <button type="button" aria-label="Limpiar búsqueda de álbum" onClick={() => {
        setQuery(""); setHighlight(0); setOpen(false); input.current?.focus();
      }}>×</button>}
    </div>
    {expanded && <div className={styles.suggestions} data-lenis-prevent>
      <div role="listbox" id={id} aria-label="Álbumes encontrados" ref={list} className={styles.suggestionList}>
        {!editing && results.map((result, slot) => {
          const { album } = result;
          const year = collectionYear(album.release_date);
          return <div key={album.id} role="option" id={id + "-" + slot}
            aria-selected={activeIndex === slot} aria-current={album.id === currentId || undefined}
            onMouseDown={(event) => event.preventDefault()} onClick={() => choose(result)}>
            <span><HighlightedTitle title={album.name} query={term}/>{album.id === currentId && <small>En la ficha</small>}</span>
            {year !== "unknown" && <time>{year}</time>}
          </div>;
        })}
      </div>
      <div role="status" className={styles.searchStatus} data-visible={editing || !results.length}>
        {editing ? "Buscando…" : results.length ? `${results.length} ${results.length === 1 ? "álbum encontrado" : "álbumes encontrados"}` : "Sin coincidencias"}
      </div>
    </div>}
  </div>;
}
