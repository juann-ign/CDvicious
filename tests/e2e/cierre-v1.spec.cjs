const { test, expect, go } = require("./support/b2-harness.cjs");
test.skip(process.env.RAIL_FLAG === "0", "La candidata de escritorio requiere el rail.");

const rail = page => page.locator("[data-rail-ready=true]");
const detail = page => page.getByTestId("album-detail-page");
const collection = page => page.getByRole("region", { name: "La Colección", exact: true });
const confirmed = page => page.locator('[data-rail-overlay][data-playback-phase="confirmed"]');
const queue = page => page.getByRole("region", { name: "Cargador de álbumes" });

test("recorrido de candidata con reproducción confirmada y Cargador", async ({ page, request }, testInfo) => {
  const catalog = await (await request.get("/api/collection?includeGenres=0")).json();
  const requests = [];
  page.on("request", request => { if (request.url().endsWith("/api/play")) requests.push(request); });
  await page.goto("/");
  await expect(rail(page)).toHaveAttribute("data-chapter", "3");
  const search = collection(page).getByRole("searchbox", { name: "Buscar en tu colección" });
  const neon = collection(page).getByRole("button", { name: /Neon Rooms/ });
  await search.fill("vertice");
  await expect(neon).toBeVisible();
  await search.fill("vértice");
  await expect(neon).toBeVisible();
  await search.fill("neon rooms");
  await expect(collection(page).locator("[data-collection-album-id]")).toHaveCount(1);
  await page.getByRole("button", { name: "Explorar géneros" }).click();
  const genres = page.getByRole("dialog");
  await genres.getByRole("searchbox").fill("synth-pop");
  await genres.getByRole("button", { name: "synth-pop", exact: true }).click();
  await expect(neon).toBeVisible();
  await collection(page).getByRole("combobox", { name: /Filtrar por década/ }).selectOption("2020s");
  await expect(neon).toBeVisible();
  await neon.dblclick();
  await detail(page).getByRole("button", { name: "Abrir caja", exact: true }).click();
  await expect(detail(page).getByText("Ventana de neón").first()).toBeVisible();
  await detail(page).getByRole("button", { name: "Reproducir Neon Rooms" }).click();
  await expect(confirmed(page)).toBeAttached({ timeout: 30_000 });
  await expect(page.getByTestId("deck-now-playing-track")).toHaveText(/Ventana de neón/i);
  expect(requests).toHaveLength(1);
  await page.screenshot({ path: testInfo.outputPath("deck.png") });

  await go(page, "Split", 1);
  await expect(page.getByTestId("lyrics-booklet")).toHaveAttribute("data-status", "available");
  await page.getByRole("button", { name: "Pistas", exact: true }).click();
  await page.getByRole("button", { name: /Ascensor azul/ }).click();
  await expect(page.getByTestId("deck-now-playing-track")).toHaveText(/Ascensor azul/i);
  await expect(page.getByTestId("lyrics-booklet")).toHaveAttribute("data-status", "available");
  await page.screenshot({ path: testInfo.outputPath("split.png") });

  await page.getByRole("button", { name: "Más discos", exact: true }).click();
  await expect(page.getByText("A partir de Neon Rooms")).toBeVisible();
  await page.getByRole("tab", { name: "De otros artistas" }).click();
  await expect(page.getByText(/Dentro de tu colección/)).toBeVisible();
  await expect(page.locator('[data-next-listen-panel] :is([data-match-explanation*="synth-pop"], [aria-description*="synth-pop"])').first()).toBeAttached();
  await page.getByRole("tab", { name: "Del mismo artista" }).click();
  const catalogCase = page.locator('[data-next-listen-panel] [data-batea-album-id="demo-vertice-album-1"]');
  await expect(catalogCase).toBeVisible();
  expect(catalog.some(album => album.id === "demo-vertice-album-1")).toBe(false);
  await catalogCase.press("Enter");
  await expect(detail(page)).toHaveAttribute("data-album-id", "demo-vertice-album-1");
  await detail(page).getByRole("button", { name: /Reproducir Frecuencia cero/ }).click();
  await expect(confirmed(page)).toBeAttached({ timeout: 30_000 });
  await page.getByRole("button", { name: "Más discos", exact: true }).click();
  await expect(page.getByText("A partir de Frecuencia cero")).toBeVisible();
  await page.getByRole("tab", { name: "De otros artistas" }).click();
  await expect(page.locator('[data-next-listen-panel] :is([data-match-explanation*="synth-pop"], [aria-description*="synth-pop"])').first()).toBeAttached();
  await page.keyboard.press("Escape");

  await go(page, "Tuner", 4);
  const tuner = page.locator('section[aria-labelledby="tuner-title"]');
  await tuner.getByLabel("Familia").selectOption("electronic");
  await tuner.getByLabel("Estilo").selectOption("synth-pop");
  await tuner.getByRole("button", { name: /Satélite Sur — Nocturnal FM/ }).click();
  await expect(detail(page)).toBeVisible();
  await detail(page).getByRole("button", { name: "Agregar al Cargador" }).click();
  await detail(page).getByRole("button", { name: "Volver" }).click();
  await tuner.getByRole("button", { name: "Agregar Neon Rooms al Cargador" }).click();
  await page.getByRole("button", { name: /Cargador · 2/ }).click();
  await queue(page).getByRole("button", { name: "Subir Neon Rooms" }).click();
  await expect(queue(page).getByRole("listitem").first()).toContainText("Neon Rooms");
  await page.route("**/api/play", route => route.fulfill({ status: 403, json: { error: "PLAYBACK_REJECTED" } }), { times: 1 });
  await queue(page).getByRole("button", { name: "Cargar Neon Rooms" }).evaluate(button => {
    button.click();
    button.click();
  });
  await expect(detail(page).getByRole("alert")).toBeVisible({ timeout: 30_000 });
  await detail(page).getByRole("button", { name: "Volver" }).click();
  await page.getByRole("button", { name: /Cargador · 2/ }).click();
  await expect(queue(page).getByRole("listitem").first()).toContainText("Neon Rooms");
  await queue(page).getByRole("button", { name: "Cargar Neon Rooms" }).click();
  await expect(confirmed(page)).toBeAttached({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /Cargador · 1/ })).toBeVisible();
  expect(requests).toHaveLength(4);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [name, index] of [["Deck", 0], ["Split", 1], ["Batea", 2], ["Colección", 3], ["Tuner", 4]]) {
    const button = page.getByRole("button", { name: `Ir al capítulo ${name}`, exact: true });
    await button.press("Enter");
    await expect(rail(page)).toHaveAttribute("data-chapter", String(index));
  }
});
