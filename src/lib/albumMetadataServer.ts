import wikidata from "@/data/wikidata-genre-index.json";
import publicAlbums from "@/data/public-album-genres.json";
import { buildAlbumGenreIndex } from "./albumGenreIndex";
import { isCollectionAlbum, normalizeCollectionAlbum, normalizeGenres } from "./collectionFilters";
import type { AlbumItem } from "@/types/crate";

export const classifyAlbum = buildAlbumGenreIndex(wikidata.records, publicAlbums, process.env.CDV_MUSICBRAINZ_RELEASE_GENRES);

export function classifyCatalogAlbums(albums: unknown[]) {
  return albums.map(album => isCollectionAlbum(album) ? classifyAlbum(normalizeCollectionAlbum(album)) : album);
}

export function demoAlbumMetadata<T extends AlbumItem>(album: T): T {
  const genres = normalizeGenres(album.genres);
  return { ...album, genres, genreMetadata: {
    source: "demo", state: genres.length ? "complete" : "unavailable",
    resolvedArtists: 0, totalArtists: album.artists.length,
  } };
}
