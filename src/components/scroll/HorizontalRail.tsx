"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CatalogNavigation } from "@/components/crate/CatalogNavigation";
import { AlbumDetailHost, AlbumDetailNavigation } from "@/components/crate/AlbumDetailNavigation";
import { ChapterNavigation } from "./ChapterNavigation";
import { DeckPinnedLayer } from "./DeckPinnedLayer";
import { RailProvider } from "./RailContext";
import { RailEntryNavigation } from "./RailEntryNavigation";
import { AlbumQueueProvider } from "@/components/crate/AlbumQueue";
import styles from "./HorizontalRail.module.css";

const DESKTOP_QUERY = "(min-width: 761px)";
const CollectionChapter = dynamic(() => import("@/components/crate/CollectionChapter").then(module => module.CollectionChapter), { ssr: false });
const CrateChapter = dynamic(() => import("@/components/crate/CrateChapter").then(module => module.CrateChapter), { ssr: false });
const TunerChapter = dynamic(() => import("@/components/crate/TunerChapter").then(module => module.TunerChapter), { ssr: false });

const PANELS = [
  { id: "deck", label: "Deck" },
  { id: "split", label: "Split / Booklet" },
];

function useIsDesktop() {
  // This rail is client-only. Select the correct scene before mounting its canvas.
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(mediaQuery.matches);

    update();
    mediaQuery.addEventListener("change", update);

    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

function ChapterContent({ index, children }: { index: number; children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const [visited, setVisited] = useState(false);

  useEffect(() => {
    if (visited) return;
    const root = content.current?.closest<HTMLElement>("[data-rail-ready]");
    if (!root) return;
    const observer = new MutationObserver(check);
    function check() {
      if (root?.dataset.chapter !== String(index) || root.dataset.railMoving === "true") return;
      observer.disconnect();
      setVisited(true);
    }
    observer.observe(root, { attributes: true, attributeFilter: ["data-chapter", "data-rail-moving"] });
    check();
    return () => observer.disconnect();
  }, [index, visited]);

  // Keep a visited panel mounted so browsing and queue state survive a jump.
  return <div ref={content} className={styles.chapterContent}>{visited ? children : null}</div>;
}

export function HorizontalRail({ fallback }: { fallback: ReactNode }) {
  const isDesktop = useIsDesktop();

  if (!isDesktop) {
    return <>{fallback}</>;
  }

  return <AlbumQueueProvider><AlbumDetailNavigation>
    <CatalogNavigation>
    <RailProvider
      overlay={<><DeckPinnedLayer /><AlbumDetailHost /></>}
      navigation={<ChapterNavigation />}
    >
      <RailEntryNavigation />
      {PANELS.map((panel) => (
        <section
          key={panel.id}
          className={styles.panel}
          aria-label={panel.label}
        >
        </section>
      ))}

      <section
        className={styles.panel + " " + styles.panelChapter}
        aria-label="La Batea"
      >
        <ChapterContent index={2}>
          <CrateChapter />
        </ChapterContent>
      </section>

      <section
        className={styles.panel + " " + styles.panelChapter}
        aria-label="La Colección"
      >
        <ChapterContent index={3}>
          <CollectionChapter />
        </ChapterContent>
      </section>

      <section
        className={styles.panel + " " + styles.panelChapter}
        aria-label="Tuner"
      >
        <ChapterContent index={4}>
          <TunerChapter />
        </ChapterContent>
      </section>
    </RailProvider>
    </CatalogNavigation>
  </AlbumDetailNavigation></AlbumQueueProvider>;
}
