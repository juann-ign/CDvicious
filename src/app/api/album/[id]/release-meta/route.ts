import { NextResponse } from "next/server";
import { catalogRequest } from "@/lib/catalogServer";
import { classifyAlbum, demoAlbumMetadata } from "@/lib/albumMetadataServer";
import { hasEditionGenres, isCollectionAlbum, normalizeCollectionAlbum, normalizeGenres } from "@/lib/collectionFilters";
import { fetchArtistGenresDetailed } from "@/lib/spotify";
import { getValidAccessToken } from "@/lib/session";
import { getMockAlbum } from "@/mocks/demoCatalog";
import type { AlbumMetadata } from "@/lib/albumMetadata";

const headers = { "Cache-Control": "private, no-store" };

function respond(album: AlbumMetadata["album"], state: AlbumMetadata["state"]) {
  return NextResponse.json({ album, state, year: album.release_date?.slice(0, 4), label: album.label, tags: album.genres ?? [] }, { headers });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (process.env.NEXT_PUBLIC_SPOTIFY_MOCK === "1") {
    const demo = getMockAlbum(id);
    if (!demo) return NextResponse.json({ error: "ALBUM_NOT_FOUND" }, { status: 404, headers });
    return respond(demoAlbumMetadata(demo), demo.genres?.length ? "complete" : "unavailable");
  }
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return NextResponse.json({ error: "INVALID_ALBUM_ID" }, { status: 400, headers });

  try {
    const data = await catalogRequest(`albums/${id}`, "GET /v1/albums/:id", request.signal);
    if (data instanceof Response) return data;
    if (!isCollectionAlbum(data) || data.id !== id) return NextResponse.json({ error: "INVALID_ALBUM" }, { status: 502, headers });
    const album = classifyAlbum(normalizeCollectionAlbum(data));
    if (hasEditionGenres(album)) return respond(album, "complete");
    if (classifyAlbum.isAmbiguous(album)) return respond({ ...album, genres: [] }, "ambiguous");

    const ids = [...new Set(album.artists.map(artist => artist.id).filter(Boolean))];
    const token = await getValidAccessToken();
    if (!token || !ids.length || request.signal.aborted) return respond({ ...album, genres: [] }, "unavailable");
    try {
      const result = await fetchArtistGenresDetailed(token, ids, { signal: request.signal });
      const genres = normalizeGenres(ids.flatMap(artist => result.byArtist[artist] ?? []));
      const resolved = ids.filter(artist => Object.hasOwn(result.byArtist, artist)).length;
      const state = genres.length ? resolved === ids.length ? "complete" : "partial" : result.error ? "partial" : "unavailable";
      const response = respond({ ...album, genres, genreMetadata: {
        source: "spotify-artist", state, resolvedArtists: resolved, totalArtists: ids.length,
      } }, state);
      if (result.error?.retryAfter) response.headers.set("Retry-After", result.error.retryAfter);
      return response;
    } catch {
      return respond({ ...album, genres: [] }, "partial");
    }
  } catch {
    return NextResponse.json({ error: "NETWORK_ERROR" }, { status: 502, headers });
  }
}
