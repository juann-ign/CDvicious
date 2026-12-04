import type { AlbumItem } from "@/types/crate";
import { genreFamilies, hasEditionGenres, musicalAlbumKey, normalizeGenres } from "./collectionFilters";

export type RelatedAlbum = {
  album: AlbumItem;
  genres: string[];
  match: "genre" | "family";
  artistFallback: boolean;
};

const broadGenres = new Set(["rock", "pop", "indie", "hip hop", "jazz", "metal", "electronic", "experimental"]);
const liveOrCompilation = /(?:\(|\[|\s[-–:]\s)(?:en vivo|live|in concert|greatest hits|compilation|compilaci[oó]n)\b/i;

export function relatedAlbums(selected: AlbumItem, albums: readonly AlbumItem[]): RelatedAlbum[] {
  const selectedGenres = new Set(normalizeGenres(selected.genres));
  if (!selectedGenres.size) return [];

  const selectedFamilies = new Set([...selectedGenres].flatMap((genre) => [genre, ...genreFamilies(genre)]));
  const selectedArtists = new Set(selected.artists.map(({ id }) => id));
  const selectedKey = musicalAlbumKey(selected);
  const selectedHasEvidence = hasEditionGenres(selected);
  const seen = new Set([selected.id]);
  const candidates = [];

  for (const album of albums) {
    if (seen.has(album.id)) continue;
    seen.add(album.id);
    const key = musicalAlbumKey(album);
    if (key === selectedKey) continue;
    const genres = normalizeGenres(album.genres);
    const exact = genres.filter((genre) => selectedGenres.has(genre));
    const specific = exact.filter((genre) => !broadGenres.has(genre));
    const family = [...new Set(genres.flatMap((genre) => [genre, ...genreFamilies(genre)]))]
      .filter((genre) => selectedFamilies.has(genre));
    const narrowFamily = family.filter((genre) => !broadGenres.has(genre));
    const confirmed = hasEditionGenres(album) && selectedHasEvidence;
    if (!specific.length && !(confirmed && (exact.length >= 2 || narrowFamily.length))) continue;
    const direct = specific.length ? specific : exact.length >= 2 ? exact : [];

    const result: RelatedAlbum = {
      album,
      genres: direct.length ? direct : narrowFamily,
      match: direct.length ? "genre" : "family",
      artistFallback: selected.genreMetadata?.source === "spotify-artist" || album.genreMetadata?.source === "spotify-artist",
    };
    candidates.push({
      result,
      key,
      relevance: specific.length ? 2 : direct.length ? 1 : 0,
      confirmed,
      shared: result.genres.length,
      sameFormat: liveOrCompilation.test(selected.name) === liveOrCompilation.test(album.name),
      differentArtist: !album.artists.some(({ id }) => selectedArtists.has(id)),
    });
  }

  const ranked = candidates.sort((a, b) => b.relevance - a.relevance
    || Number(b.confirmed) - Number(a.confirmed)
    || b.shared - a.shared
    || Number(b.sameFormat) - Number(a.sameFormat)
    || Number(b.differentArtist) - Number(a.differentArtist)
    || a.result.album.id.localeCompare(b.result.album.id));
  const editions = new Set<string>();
  const artists = new Map<string, number>();
  const results: RelatedAlbum[] = [];
  for (const { result, key } of ranked) {
    if (editions.has(key)) continue;
    const artist = result.album.artists[0]?.id;
    if (artist && (artists.get(artist) ?? 0) >= 2) continue;
    if (artist) artists.set(artist, (artists.get(artist) ?? 0) + 1);
    editions.add(key);
    results.push(result);
    if (results.length === 6) break;
  }
  return results;
}
