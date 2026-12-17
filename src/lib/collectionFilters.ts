import type { AlbumItem } from "@/types/crate";
import { createSearchMatcher, normalizeSearchText } from "./searchText";

export type CollectionFilterOption = { id: string; label: string; count: number };
export type GenreGroup = { id: string; albums: AlbumItem[]; subgenres: GenreGroup[] };
export const UNCLASSIFIED_GENRE = "__unclassified";

const genreAliases = new Map([
  ["rock music", "rock"], ["pop music", "pop"], ["jazz music", "jazz"],
  ["electronic music", "electronic"], ["heavy metal music", "heavy metal"],
  ["argentine rock", "rock argentino"], ["argentinian rock", "rock argentino"],
  ["electronica", "electronic"], ["musica electronica", "electronic"],
  ["hip-hop", "hip hop"], ["hiphop", "hip hop"],
  ["post punk", "post-punk"], ["shoegazing", "shoegaze"],
  ["dream-pop", "dream pop"],
  ["synth pop", "synth-pop"], ["synthpop", "synth-pop"],
  ["indie-rock", "indie rock"], ["alternative-rock", "alternative rock"],
  ["kraut rock", "krautrock"], ["kraut-rock", "krautrock"],
  ["trip-hop", "trip hop"], ["boom-bap", "boom bap"], ["jazz-rap", "jazz rap"],
  ["neo-soul", "neo soul"], ["avant garde jazz", "avant-garde jazz"],
  ["funk music", "funk"], ["soul music", "soul"],
  ["intelligent dance music", "idm"], ["musica popular brasileira", "mpb"],
  ["folklore argentino", "folclore argentino"], ["latin american rock", "rock latinoamericano"],
]);

const genreParents = new Map<string, readonly string[]>([
  ["alternative rock", ["rock"]], ["indie rock", ["rock", "indie"]],
  ["post-punk", ["rock", "punk"]], ["shoegaze", ["rock", "indie"]],
  ["art rock", ["rock"]], ["glam rock", ["rock"]], ["progressive rock", ["rock"]],
  ["ambient", ["electronic"]], ["synth-pop", ["electronic", "pop"]],
  ["dream pop", ["indie", "pop"]], ["jazz fusion", ["jazz"]],
  ["rock argentino", ["rock"]], ["rock en español", ["rock"]],
  ["hard rock", ["rock"]], ["blues rock", ["rock", "blues"]], ["pop rock", ["rock", "pop"]],
  ["psychedelic rock", ["rock"]], ["garage rock", ["rock"]],
  ["heavy metal", ["metal"]], ["thrash metal", ["metal"]], ["progressive metal", ["metal"]],
  ["alternative hip hop", ["hip hop"]], ["east coast hip hop", ["hip hop"]],
  ["southern hip hop", ["hip hop"]], ["hardcore hip hop", ["hip hop"]],
  ["krautrock", ["rock", "experimental"]], ["new wave", ["rock", "pop"]],
  ["noise rock", ["rock", "experimental"]], ["space rock", ["rock", "experimental"]],
  ["post-rock", ["rock", "experimental"]], ["rock and roll", ["rock"]],
  ["rock latinoamericano", ["rock"]], ["latin rock", ["rock"]],
  ["boom bap", ["hip hop"]], ["jazz rap", ["hip hop", "jazz"]],
  ["experimental hip hop", ["hip hop", "experimental"]],
  ["bebop", ["jazz"]], ["hard bop", ["jazz"]], ["modal jazz", ["jazz"]],
  ["free jazz", ["jazz", "experimental"]], ["avant-garde jazz", ["jazz", "experimental"]],
  ["neo soul", ["soul"]], ["psychedelic soul", ["soul"]],
  ["p-funk", ["funk"]], ["jazz-funk", ["jazz", "funk"]],
  ["idm", ["electronic"]], ["downtempo", ["electronic"]], ["trip hop", ["electronic", "hip hop"]],
  ["drum and bass", ["electronic"]], ["dub techno", ["electronic"]],
  ["bossa nova", ["musica brasileira"]], ["mpb", ["musica brasileira"]],
  ["nuevo tango", ["tango"]], ["folclore argentino", ["folclore"]],
  ["death metal", ["metal"]], ["black metal", ["metal"]], ["doom metal", ["metal"]],
  ["shoegaze metal", ["metal"]], ["industrial metal", ["metal"]],
  ["musique concrete", ["experimental"]], ["electroacoustic music", ["experimental"]],
]);

const knownGenres = new Set([...genreParents.keys(), ...[...genreParents.values()].flat(), "classical", "reggae", "country"]);
export function isKnownGenre(genre: string) { return knownGenres.has(genre); }

export function collectionGenreCoverage(albums: readonly AlbumItem[], ambiguous: (album: AlbumItem) => boolean) {
  const matches = { spotifyId: 0, releaseGroup: 0, titleCreditsYear: 0, artist: 0, demo: 0, unclassified: 0 };
  const labels = new Map<string, number>();
  let rejectedAmbiguities = 0;
  for (const album of albums) {
    if (ambiguous(album)) rejectedAmbiguities++;
    const genres = normalizeGenres(album.genres);
    const meta = album.genreMetadata;
    if (!genres.length || !meta) { matches.unclassified++; continue; }
    if (meta.source === "spotify-artist") matches.artist++;
    else if (meta.source === "demo") matches.demo++;
    else if (meta.source === "musicbrainz-release-group") matches.releaseGroup++;
    else if (meta.match === "title-credits-year") matches.titleCreditsYear++;
    else if (meta.match === "spotify-id") matches.spotifyId++;
    else { matches.unclassified++; continue; }
    for (const genre of genres) labels.set(genre, (labels.get(genre) ?? 0) + 1);
  }
  const distribution = [...labels].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([genre, count]) => ({ genre, count, families: genreFamilies(genre) }));
  return { total: albums.length, matches, rejectedAmbiguities, distribution,
    unknown: distribution.filter(({ genre }) => !isKnownGenre(genre)) };
}

const nonemptyText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
export function isCollectionAlbum(value: unknown): value is AlbumItem {
  if (!value || typeof value !== "object") return false;
  const album = value as Record<string, unknown>;
  return nonemptyText(album.id) && nonemptyText(album.name) && nonemptyText(album.uri)
    && Array.isArray(album.artists) && album.artists.every((artist: unknown) => artist && typeof artist === "object"
      && nonemptyText((artist as Record<string, unknown>).id) && nonemptyText((artist as Record<string, unknown>).name))
    && Array.isArray(album.images) && album.images.every((image: unknown) => image && typeof image === "object"
      && nonemptyText((image as Record<string, unknown>).url));
}

export function normalizeCollectionAlbum(album: AlbumItem): AlbumItem {
  return { ...album, release_date: typeof album.release_date === "string" ? album.release_date : undefined, genres: normalizeGenres(album.genres) };
}

export function normalizeGenres(values: unknown): string[] {
  const entries: unknown[] = Array.isArray(values) ? values : [];
  return [...new Set(entries.filter((value): value is string => typeof value === "string")
    .map((value) => normalizeSearchText(value).replace(/[‐‑–]/g, "-"))
    .map((value) => genreAliases.get(value) ?? value).filter(Boolean))];
}

export function matchingGenre(album: AlbumItem, genre: string) {
  return normalizeGenres(album.genres).some((id) => id === genre || genreParents.get(id)?.includes(genre));
}

export function genreFamilies(genre: string): readonly string[] {
  return genreParents.get(genre) ?? [];
}

export function hasEditionGenres(album: AlbumItem | undefined) {
  return Boolean(album?.genres?.length && album.genreMetadata?.source && album.genreMetadata.source !== "spotify-artist");
}

// Independently sourced release links only. Reused Spotify IDs with conflicting
// MusicBrainz releases are withheld. No title/artist guess crosses editions.
export function readEditionGenres(input: string | undefined, ambiguous = new Set<string>()) {
  const index = new Map<string, { releaseId: string; genres: string[] }>();
  if (!input) return index;
  let records: unknown;
  try { records = JSON.parse(input); } catch { return index; }
  if (!Array.isArray(records)) return index;
  for (const item of records) {
    if (typeof item?.spotifyId !== "string" || !/^[a-zA-Z0-9]{22}$/.test(item.spotifyId)
      || typeof item.releaseId !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(item.releaseId)) continue;
    const { spotifyId } = item;
    const releaseId = item.releaseId.toLowerCase();
    const previous = index.get(spotifyId);
    if (previous && previous.releaseId !== releaseId) {
      index.delete(spotifyId);
      ambiguous.add(spotifyId);
    } else if (!ambiguous.has(spotifyId)) {
      index.set(spotifyId, { releaseId, genres: normalizeGenres([...(previous?.genres ?? []), ...normalizeGenres(item.genres)]) });
    }
  }
  return index;
}

export function collectionGenreGroups(albums: readonly AlbumItem[]): GenreGroup[] {
  const families = new Map<string, { albums: Map<string, AlbumItem>; subgenres: Map<string, GenreGroup> }>();
  const seen = new Set<string>();
  for (const album of albums) {
    if (seen.has(album.id)) continue;
    seen.add(album.id);
    for (const genre of normalizeGenres(album.genres)) {
      const parents = genreParents.get(genre) ?? [genre];
      for (const family of parents) {
        let group = families.get(family);
        if (!group) families.set(family, group = { albums: new Map(), subgenres: new Map() });
        group.albums.set(album.id, album);
        if (family === genre) continue;
        let child = group.subgenres.get(genre);
        if (!child) group.subgenres.set(genre, child = { id: genre, albums: [], subgenres: [] });
        child.albums.push(album);
      }
    }
  }
  const sortGroups = (a: GenreGroup, b: GenreGroup) => b.albums.length - a.albums.length || a.id.localeCompare(b.id);
  return Array.from(families, ([id, group]) => ({
    id, albums: [...group.albums.values()], subgenres: [...group.subgenres.values()].sort(sortGroups),
  })).sort(sortGroups);
}

export function musicalAlbumKey(album: AlbumItem) {
  const { source, sourceId } = album.genreMetadata ?? {};
  if (sourceId && (source === "musicbrainz-release-group" || source === "wikidata-album")) return `${source}:${sourceId}`;
  const title = normalizeSearchText(album.name).replace(/\s*\((?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?\)$/, "");
  return JSON.stringify([title, album.artists.map(({ id }) => id).sort(), collectionYear(album.release_date)]);
}

export function representativeGenreAlbums(albums: readonly AlbumItem[]): AlbumItem[] {
  const ranked = [...albums].sort((a, b) => Number(Boolean(b.images[0]?.url)) - Number(Boolean(a.images[0]?.url))
    || Number(hasEditionGenres(b)) - Number(hasEditionGenres(a))
    || (b.images[0]?.width ?? 0) - (a.images[0]?.width ?? 0));
  const covered = new Set<string>();
  const distinct = ranked.filter((album) => {
    const key = musicalAlbumKey(album);
    if (covered.has(key)) return false;
    covered.add(key);
    return true;
  });
  const seenArtists = new Set<string>();
  const selected = new Set<AlbumItem>();
  for (const album of distinct) {
    const artist = album.artists[0]?.id;
    if (artist && seenArtists.has(artist)) continue;
    if (artist) seenArtists.add(artist);
    selected.add(album);
    if (selected.size === 5) return [...selected];
  }
  for (const album of distinct) {
    selected.add(album);
    if (selected.size === 5) break;
  }
  return [...selected];
}

// Spotify dates have year, month or day precision. Reject malformed calendar
// values instead of silently assigning them to an older decade.
export function collectionYear(date: unknown): string {
  if (typeof date !== "string") return "unknown";
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(date);
  if (!match) return "unknown";
  const year = Number(match[1]);
  const month = match[2] === undefined ? 1 : Number(match[2]);
  const day = match[3] === undefined ? 1 : Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return "unknown";
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1] ? match[1] : "unknown";
}

export function collectionDecade(date: unknown): string {
  const year = collectionYear(date);
  return year === "unknown" ? year : `${Math.floor(Number(year) / 10) * 10}s`;
}

export function collectionDecades(albums: readonly AlbumItem[]): CollectionFilterOption[] {
  const counts = new Map<string, number>();
  for (const album of albums) {
    const decade = collectionDecade(album.release_date);
    counts.set(decade, (counts.get(decade) ?? 0) + 1);
  }
  return [{ id: "all", label: "TODAS", count: albums.length }, ...[...counts.keys()]
    .filter((decade) => decade !== "unknown").sort((a, b) => Number.parseInt(b) - Number.parseInt(a))
    .map((id) => ({ id, label: id, count: counts.get(id)! })),
  ...(counts.has("unknown") ? [{ id: "unknown", label: "SIN FECHA", count: counts.get("unknown")! }] : [])];
}

export function collectionGenres(albums: readonly AlbumItem[]): CollectionFilterOption[] {
  const counts = new Map<string, number>();
  for (const album of albums) {
    const genres = new Set(normalizeGenres(album.genres).flatMap((id) => [id, ...(genreParents.get(id) ?? [])]));
    for (const genre of genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id, count]) => ({ id, label: id.toLocaleUpperCase(), count }));
}

export function collectionYears(albums: readonly AlbumItem[], decade = "all"): CollectionFilterOption[] {
  const available = albums.filter((album) => decade === "all" || collectionDecade(album.release_date) === decade);
  const counts = new Map<string, number>();
  for (const album of available) {
    const year = collectionYear(album.release_date);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  return [{ id: "all", label: "TODOS", count: available.length }, ...[...counts.keys()]
    .filter((year) => year !== "unknown").sort((a, b) => Number(b) - Number(a))
    .map((id) => ({ id, label: id, count: counts.get(id)! })),
  ...(counts.has("unknown") ? [{ id: "unknown", label: "SIN FECHA", count: counts.get("unknown")! }] : [])];
}

export function filterCollection<T extends AlbumItem>(albums: readonly T[], query: string, decade: string, genre: string, year = "all"): T[] {
  const matches = query.trim() ? createSearchMatcher(query) : null;
  const normalizedGenre = genre === "all" || genre === UNCLASSIFIED_GENRE ? genre : normalizeGenres([genre])[0];
  return albums.filter((album) => (!matches || matches(album.name, ...album.artists.map((artist) => artist.name)))
    && (decade === "all" || collectionDecade(album.release_date) === decade)
    && (year === "all" || collectionYear(album.release_date) === year)
    && (genre === "all" || (genre === UNCLASSIFIED_GENRE
      ? !normalizeGenres(album.genres).length
      : matchingGenre(album, normalizedGenre))));
}
