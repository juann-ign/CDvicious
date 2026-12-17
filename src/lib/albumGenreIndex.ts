import type { AlbumItem } from "@/types/crate";
import { collectionYear, normalizeGenres, readEditionGenres } from "./collectionFilters";
import { normalizeSearchText, searchWords } from "./searchText";

type AlbumSource = "musicbrainz-release" | "musicbrainz-release-group" | "wikidata-album";
type Evidence = { source: AlbumSource; id: string; genres: string[] };
type PublicRecord = { source: Exclude<AlbumSource, "musicbrainz-release">; id: string; title: string; artists: string[]; year: number; genres: string[]; spotifyId?: string };

const spotifyId = /^[A-Za-z0-9]{22}$/;
const wikidataId = /^Q[1-9][0-9]*$/;
const musicBrainzId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function albumKey(title: string, artists: readonly string[], year: number) {
  const words = (text: string) => searchWords(normalizeSearchText(text)).join(" ");
  // Only strip explicitly marked remasters. Keep names of compilations,
  // deluxe/live editions and other editions intact for matching.
  const cleanTitle = title.replace(/\s*(?:\((?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?\)|[-–]\s+(?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?)\s*$/iu, "");
  const credits = artists.map(words).filter(Boolean).sort();
  return Number.isInteger(year) && year > 0 && credits.length && words(cleanTitle)
    ? JSON.stringify([words(cleanTitle), credits, year])
    : "";
}

function putEvidence(index: Map<string, Evidence | null>, key: string, entry: Evidence) {
  const previous = index.get(key);
  if (previous === null) return;
  if (previous && (previous.id !== entry.id || previous.source !== entry.source)) {
    index.set(key, null);
  } else {
    index.set(key, previous ? { ...entry, genres: normalizeGenres([...previous.genres, ...entry.genres]) } : entry);
  }
}

export function buildAlbumGenreIndex(wikidataRecords: unknown, publicRecords: unknown, manualInput?: string) {
  const exact = new Map<string, Evidence | null>();
  const byAlbum = new Map<string, Evidence | null>();
  const conflictingReleases = new Set<string>();
  const manual = readEditionGenres(manualInput, conflictingReleases);
  for (const record of Array.isArray(wikidataRecords) ? wikidataRecords : []) {
    if (!Array.isArray(record)) continue;
    const [id, itemId, values] = record;
    if (typeof id !== "string" || !spotifyId.test(id) || typeof itemId !== "string" || !wikidataId.test(itemId)) continue;
    const genres = normalizeGenres(values);
    if (genres.length) putEvidence(exact, id, { source: "wikidata-album", id: itemId, genres });
  }
  for (const value of Array.isArray(publicRecords) ? publicRecords : []) {
    const entry = value as Partial<PublicRecord> | null;
    if (!entry || typeof entry.id !== "string" || typeof entry.title !== "string" || typeof entry.year !== "number"
      || !Array.isArray(entry.artists) || !entry.artists.every((artist) => typeof artist === "string")) continue;
    const { source, id } = entry;
    if (source !== "wikidata-album" && source !== "musicbrainz-release-group") continue;
    if (!(source === "wikidata-album" ? wikidataId : musicBrainzId).test(id)) continue;
    const key = albumKey(entry.title, entry.artists, entry.year);
    const genres = normalizeGenres(entry.genres);
    if (!genres.length) continue;
    const evidence = { source, id, genres };
    if (key) putEvidence(byAlbum, key, evidence);
    if (source === "wikidata-album" && entry.spotifyId && spotifyId.test(entry.spotifyId)) putEvidence(exact, entry.spotifyId, evidence);
  }
  function resolve(album: AlbumItem) {
    const release = manual.get(album.id);
    if (release?.genres.length) {
      return { evidence: { source: "musicbrainz-release", id: release.releaseId, genres: release.genres } satisfies Evidence, match: "spotify-id" as const };
    }
    if (conflictingReleases.has(album.id)) return { evidence: null, match: "spotify-id" as const };
    if (exact.has(album.id)) return { evidence: exact.get(album.id), match: "spotify-id" as const };
    const key = albumKey(album.name, album.artists.map(({ name }) => name), Number(collectionYear(album.release_date)));
    return { evidence: byAlbum.get(key), match: "title-credits-year" as const };
  }

  function classify(album: AlbumItem): AlbumItem {
    const { evidence, match } = resolve(album);
    if (!evidence) return album;
    const { source, id, genres } = evidence;
    return { ...album, genres, genreMetadata: {
      source, sourceId: id, match, state: "complete", resolvedArtists: 0, totalArtists: 0,
      ...(source === "musicbrainz-release" ? { releaseId: id } : {}),
    } };
  }
  return Object.assign(classify, { isAmbiguous: (album: AlbumItem) => resolve(album).evidence === null });
}
