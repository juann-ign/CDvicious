import type { AlbumItem } from "@/types/crate";
import { hasEditionGenres } from "./collectionFilters";

export type AlbumMetadata = {
  album: AlbumItem;
  state: "complete" | "partial" | "unavailable" | "ambiguous";
};

export function bestAlbumMetadata(primary: AlbumItem, secondary?: AlbumItem) {
  if (!secondary || primary.id !== secondary.id) return primary;
  if (hasEditionGenres(primary) && !hasEditionGenres(secondary)) return primary;
  if (primary.genres?.length && !secondary.genres?.length) return primary;
  return secondary;
}

export function verifiedReleaseKey(album: AlbumItem) {
  const metadata = album.genreMetadata;
  return metadata?.sourceId && ["musicbrainz-release", "musicbrainz-release-group", "wikidata-album"].includes(metadata.source)
    ? `${metadata.source}:${metadata.sourceId}` : album.id;
}
