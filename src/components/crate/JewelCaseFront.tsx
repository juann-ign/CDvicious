"use client";

import Image from "next/image";
import { memo } from "react";
import type { AlbumItem } from "@/types/crate";
import styles from "./JewelCaseFront.module.css";
import material from "./JewelCaseMaterial.module.css";
import { spotifyAlbumUrl } from "@/lib/spotifyArtwork";

interface JewelCaseFrontProps {
  album: AlbumItem;
  onSelect: (originEl: HTMLElement, album: AlbumItem) => void;
  activation?: "single" | "double";
  tabIndex?: number;
  gridColumn?: number;
  gridRow?: number;
  presentation?: "default" | "collection";
  artworkPriority?: "high" | "low" | "auto";
}

export const JewelCaseFront = memo(function JewelCaseFront({
  album,
  onSelect,
  presentation = "default",
  activation = "single",
  tabIndex,
  gridColumn,
  gridRow,
  artworkPriority = "auto",
}: JewelCaseFrontProps) {
  const artwork = presentation === "collection"
    ? album.images.reduce((best, image) => {
      if (!image.width || image.width < 300) return best;
      return !best?.width || best.width < 300 || image.width < best.width ? image : best;
    }, album.images[0])
    : album.images[0];
  const artist = album.artists.map((item) => item.name).join(", ");
  return (
    <button
      type="button"
      className={`${styles.case} ${material.finish}${presentation === "collection" ? ` ${styles.collectionCase}` : ""}`}
      tabIndex={tabIndex}
      style={{ gridColumn, gridRow }}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      onClick={(e) => {
        if (activation === "single" || e.detail === 0 || (e.nativeEvent as PointerEvent).pointerType === "touch") {
          onSelect(e.currentTarget, album);
        }
      }}
      onDoubleClick={activation === "double" ? (e) => onSelect(e.currentTarget, album) : undefined}
      aria-label={`${artist} — ${album.name}`}
      data-collection-album-id={presentation === "collection" ? album.id : undefined}
      data-spotify-artwork={Boolean(spotifyAlbumUrl(album.id)) || undefined}
    >
      <span className={`${styles.caseFace} ${material.face}`} data-jewel-material="shared">
        <span className={styles.cover}>
          {artwork?.url && (
            <Image src={artwork.url} alt="" fill sizes="140px" unoptimized className={styles.art}
              loading={artworkPriority === "high" ? "eager" : "lazy"} fetchPriority={artworkPriority} />
          )}
          <span className={material.bookletMold} data-jewel-detail="booklet-mold" aria-hidden="true" />
        </span>
        <span className={`${styles.hinge} ${material.hinge}`} aria-hidden="true" />
        <span className={`${styles.edge} ${material.lid}`} aria-hidden="true" />
      </span>
      {presentation === "collection" && <span className={styles.details}>
        <strong title={album.name}>{album.name}</strong>
        <span className={styles.artist} title={artist || undefined}>{artist}</span>
      </span>}
    </button>
  );
});
