export function artistIdentity(id: string) {
  if (process.env.NEXT_PUBLIC_SPOTIFY_MOCK !== "1") return id;
  if (id === "mock-artist-01") return "demo-vertice";
  if (id === "mock-artist-02") return "demo-satelite";
  if (id === "mock-artist-03") return "demo-inerciales";
  return id;
}
