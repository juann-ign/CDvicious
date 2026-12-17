export function spotifyAlbumUrl(id?: string) {
  return process.env.NEXT_PUBLIC_SPOTIFY_MOCK !== "1" && id && /^[A-Za-z0-9]{22}$/.test(id)
    ? `https://open.spotify.com/album/${id}` : undefined;
}
