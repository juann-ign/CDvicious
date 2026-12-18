const { test, expect } = require("@playwright/test");

const liveURL = process.env.CDV_LIVE_VISUAL_URL;
const albumId = "AbCdEf1234567890AbCdEf";
const album = {
  id: albumId,
  name: "Álbum de comprobación",
  uri: `spotify:album:${albumId}`,
  artists: [{ id: "ZaYbXc1234567890ZaYbXc", name: "Artista de comprobación" }],
  images: [{ url: "/images/mock-albums/01.webp", width: 600, height: 600 }],
  release_date: "2001-01-01",
  genres: ["synth-pop"],
  genreMetadata: { source: "wikidata-album", sourceId: "Q123", match: "spotify-id", state: "complete", resolvedArtists: 0, totalArtists: 0 },
};

test("la presentación real atribuye Spotify y conserva una portada íntegra con datos de prueba", async ({ page }) => {
  test.skip(!liveURL, "Requiere un build Spotify independiente para verificar su presentación con fixtures.");
  // The fixture deliberately never initiates Spotify audio or sends a token to Spotify.
  const origin = new URL(liveURL).origin;
  await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.route("**/api/auth/session", route => route.fulfill({ json: { authenticated: true, accessToken: "fixture-only" } }));
  await page.route("**/api/auth/me", route => route.fulfill({ json: { displayName: "Cuenta de prueba", avatarUrl: null, accountKey: "fixture-account" } }));
  await page.route("**/api/collection?*", route => route.fulfill({
    json: [album], headers: { "X-CDV-Genres-State": "complete", "X-CDV-Genres-Resolved-Artists": "1", "X-CDV-Genres-Total-Artists": "1" },
  }));
  await page.route("**/api/now-playing**", route => route.fulfill({ json: { track: null, isPlaying: false, progressMs: 0, durationMs: 0 } }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(liveURL + "/?chapter=collection");
  const collection = page.getByRole("region", { name: "La Colección", exact: true });
  const card = collection.locator(`[data-collection-album-id="${albumId}"]`);
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("[data-spotify-brand] img")).toHaveAttribute("src", "/images/spotify-logo-black.svg");
  await expect(card.locator("img")).toHaveCSS("object-fit", "contain");
  await card.dblclick();
  const details = page.getByTestId("album-detail-page");
  const credit = details.getByRole("link", { name: /Abrir .* en Spotify/ });
  await expect(credit).toHaveAttribute("href", `https://open.spotify.com/album/${albumId}`);
  await expect(credit.locator("img").first()).toHaveCSS("object-fit", "contain");
  await details.getByRole("button", { name: "Volver", exact: true }).click();
  await page.getByRole("button", { name: "Ir al capítulo Batea" }).click();
  const spine = page.locator(`[data-batea-album-id="${albumId}"]`).first();
  await expect(spine).toBeVisible();
  await expect(spine).toHaveCSS("--cover", "none");
  await expect(spine).toContainText(album.name);
});
