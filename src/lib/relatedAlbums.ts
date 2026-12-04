import type { AlbumItem } from "@/types/crate";
import { genreFamilies, hasEditionGenres, normalizeGenres } from "./collectionFilters";

export type RelatedAlbum = {
  album: AlbumItem;
  genres: string[];
  match: "genre" | "family";
  artistFallback: boolean;
};

export function relatedAlbums(selected: AlbumItem, albums: readonly AlbumItem[]): RelatedAlbum[] {
  const selectedGenres = new Set(normalizeGenres(selected.genres));
  if (!selectedGenres.size) return [];

  const selectedFamilies = new Set([...selectedGenres].flatMap((genre) => [genre, ...genreFamilies(genre)]));
  const selectedArtists = new Set(selected.artists.map(({ id }) => id));
  const seen = new Set([selected.id]);
  const candidates = [];

  for (const album of albums) {
    if (seen.has(album.id)) continue;
    seen.add(album.id);
    const genres = normalizeGenres(album.genres);
    const exact = genres.filter((genre) => selectedGenres.has(genre));
    const specific = exact.filter((genre) => genreFamilies(genre).length);
    const family = [...new Set(genres.flatMap((genre) => [genre, ...genreFamilies(genre)]))]
      .filter((genre) => selectedFamilies.has(genre));
    if (!family.length) continue;

    const result: RelatedAlbum = {
      album,
      genres: specific.length ? specific : exact.length ? exact : family,
      match: exact.length ? "genre" : "family",
      artistFallback: selected.genreMetadata?.source === "spotify-artist" || album.genreMetadata?.source === "spotify-artist",
    };
    candidates.push({
      result,
      relevance: specific.length ? 2 : exact.length ? 1 : 0,
      confirmed: hasEditionGenres(album),
      shared: result.genres.length,
      differentArtist: !album.artists.some(({ id }) => selectedArtists.has(id)),
    });
  }

  return candidates.sort((a, b) => b.relevance - a.relevance
    || Number(b.confirmed) - Number(a.confirmed)
    || b.shared - a.shared
    || Number(b.differentArtist) - Number(a.differentArtist))
    .slice(0, 6)
    .map(({ result }) => result);
}
