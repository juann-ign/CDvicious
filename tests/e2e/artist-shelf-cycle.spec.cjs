const { test, expect, functionalFixture } = require("./support/b2-harness.cjs");

const catalog = (page) => page.getByTestId("artist-catalog-3d");
const stage = (page) => page.getByTestId("artist-disc-stage");
const selected = (page, index) => expect(catalog(page)).toHaveAttribute("data-selected-album", `demo-vertice-album-${index}`);

async function browse(page) {
  await page.goto("/?chapter=collection", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-chapter", "3", { timeout: 90000 });
  await page.getByRole("combobox", { name: "Buscar discos o artistas", exact: true }).fill("vertice");
  await page.getByRole("option", { name: "Explorar artista Vértice Magnético", exact: true }).click();
  await expect(catalog(page)).toHaveAttribute("data-selected-album", "demo-vertice-album-0", { timeout: 30000 });
}

test("Catálogo 3D usa la portada real del proveedor activo y reproduce desde el panel", async ({ page, request }, testInfo) => {
  const reply = await request.get("/api/artists/demo-vertice/albums?group=album");
  const { images } = (await reply.json()).items.find(({ id }) => id === "demo-vertice-album-0");
  const artwork = page.waitForResponse((response) => new URL(response.url()).pathname === images[0].url);
  const plays = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/play") plays.push(request.postDataJSON());
  });
  await browse(page);
  await expect(stage(page).locator("canvas")).toBeVisible();
  expect((await artwork).ok()).toBe(true);
  await expect(catalog(page).getByRole("heading", { level: 2 })).toHaveText("Campo magnético");
  const panel = page.getByTestId("artist-album-panel");
  const list = panel.getByRole("list", { name: "Pistas del álbum" });
  await expect(panel).toContainText("1994");
  await expect(list.getByRole("listitem").first()).toContainText("Órbita de papel");
  await expect(list.getByRole("listitem").first()).toContainText(/\d{2}:\d{2}/);
  await list.hover();
  await page.mouse.wheel(0, 190);
  await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  await selected(page, 0);
  await catalog(page).getByRole("button", { name: "Álbum siguiente", exact: true }).click();
  await selected(page, 1);
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText("Frecuencia cero");
  await expect(list.getByText("Órbita de papel", { exact: true })).toHaveCount(0);
  const source = await request.get("/api/album/demo-vertice-album-1/tracks");
  const { tracks } = await source.json();
  await expect(list.getByRole("listitem").first()).toContainText(tracks[0].name);
  await catalog(page).getByRole("button", { name: "Álbum anterior", exact: true }).click();
  await selected(page, 0);
  await expect(list.getByRole("listitem").first()).toContainText("Órbita de papel");
  await page.screenshot({ path: testInfo.outputPath("artist-3d.png") });
  await catalog(page).getByRole("button", { name: "Reproducir", exact: true }).click();
  await expect(page.locator("[data-rail-overlay]")).toHaveAttribute("data-playback-phase", "confirmed", { timeout: 30000 });
  await expect(page.getByTestId("deck-now-playing-track")).toHaveText("Órbita de papel");
  expect(plays.map(({ uri }) => uri)).toEqual(["spotify:album:demo-vertice-album-0"]);
});

test("Teclado, rueda, arrastre y límites funcionan sin WebGL", async ({ page }) => {
  await functionalFixture(page);
  await browse(page);
  await expect(page.getByTestId("artist-catalog-fallback")).toBeVisible();
  const next = catalog(page).getByRole("button", { name: "Álbum siguiente", exact: true });
  const previous = catalog(page).getByRole("button", { name: "Álbum anterior", exact: true });
  await expect(previous).toBeDisabled();
  await next.press("End");
  await selected(page, 26);
  await expect(next).toBeDisabled();
  await previous.press("Home");
  await selected(page, 0);
  await next.press("ArrowRight");
  await selected(page, 1);
  await stage(page).hover();
  await page.mouse.wheel(0, 70);
  await selected(page, 2);
  const box = await stage(page).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 70, box.y + 25, { steps: 5 });
  await page.mouse.up();
  await selected(page, 3);
  await expect(page.getByTestId("album-detail-page")).toHaveCount(0);
  await page.getByTestId("artist-catalog-fallback").getByRole("button", { name: "Órbita interior", exact: true }).click();
  await selected(page, 2);
  await catalog(page).getByRole("button", { name: "Ver álbum", exact: true }).click();
  await expect(page.getByTestId("album-detail-page")).toHaveAttribute("data-album-id", "demo-vertice-album-2");
});
test("Artist 3D retargets fast presses in both directions and keeps the album actions aligned with the panel", async ({ page }, testInfo) => {
  await browse(page);
  await expect(stage(page).locator("canvas")).toBeVisible();
  const panel = page.getByTestId("artist-album-panel");
  const next = catalog(page).getByRole("button", { name: /siguiente$/ });
  const previous = catalog(page).getByRole("button", { name: /anterior$/ });
  const open = panel.getByRole("button", { name: /^ver /i });
  const prefix = "demo-vertice-album-";
  const panelId = () => open.getAttribute("data-album-id");

  await next.evaluate((button) => {
    button.click();
    button.click();
    button.click();
    button.click();
    button.click();
  });
  expect(await panelId()).toBe(prefix + "0");
  await selected(page, 5);
  expect(await panelId()).toBe(prefix + "5");
  await previous.evaluate((button) => {
    button.click();
    button.click();
    button.click();
    button.click();
  });
  await next.evaluate((button) => button.click());
  await selected(page, 2);
  await expect(open).toHaveAttribute("data-album-id", prefix + "2");
  await expect(panel.getByRole("list")).toBeVisible();

  await open.click();
  await expect(page.getByTestId("album-detail-page")).toHaveAttribute("data-album-id", prefix + "2");
});

test("Artist 3D searches local titles and travels through intermediate positions before presenting the destination", async ({ page, request }) => {
  const pages = await Promise.all([0, 10, 20].map(async (offset) => {
    const response = await request.get("/api/artists/demo-vertice/albums?group=album&offset=" + offset);
    return (await response.json()).items;
  }));
  const releases = pages.flat();
  await browse(page);
  await expect(stage(page).locator("canvas")).toBeVisible();
  const search = page.getByRole("combobox", { name: /Buscar álbum/ });
  const module = catalog(page).getByRole("group", { name: /Recorrer discograf/ });
  const [searchFace, controls, heading, back] = await Promise.all([
    search.locator("..").boundingBox(),
    module.boundingBox(),
    page.getByRole("heading", { name: /^Discograf/ }).boundingBox(),
    page.getByRole("button", { name: /^Volver a Colec/ }).boundingBox(),
  ]);
  expect(searchFace.width).toBe(360);
  expect(Math.abs((searchFace.x + searchFace.width / 2) - (controls.x + controls.width / 2))).toBeLessThan(2);
  expect(Math.abs((heading.y + heading.height / 2) - (back.y + back.height / 2))).toBeLessThan(2);
  const progress = catalog(page).locator("[data-position]");
  const searchRequests = [];
  page.on("request", (request) => {
    if (/\/(search|artists)\b/.test(new URL(request.url()).pathname)) searchRequests.push(request.url());
  });

  await search.fill("ORBITA");
  const accented = page.getByRole("option", { name: /^Órbita interior 1996$/ });
  await expect(accented.locator("mark").first()).toHaveText("Órbita");
  await selected(page, 0);
  await search.press("Escape");
  await expect(accented).toHaveCount(0);
  await search.fill("órbita");
  await expect(accented).toBeVisible();
  await search.fill("album que no existe 1846");
  await expect(page.getByText("Sin coincidencias")).toBeVisible();
  await selected(page, 0);

  for (const [from, to] of [[0,26],[26,10],[10,24],[24,2],[2,3]]) {
    const title = releases.find(({ id }) => id === "demo-vertice-album-" + to).name;
    await search.fill(title);
    const result = page.getByRole("listbox", { name: /encontrados/ }).getByRole("option").filter({ hasText: title }).first();
    await expect(result).toBeVisible();
    await progress.evaluate((node) => {
      window.artistPositions = [];
      const capture = new MutationObserver(() => window.artistPositions.push(Number(node.dataset.position)));
      capture.observe(node, { attributes: true, attributeFilter: ["data-position"] });
      window.stopArtistCapture = () => capture.disconnect();
    });
    if (to === 26) await result.click();
    else await search.press("Enter");
    await selected(page, to);
    const positions = await progress.evaluate(() => {
      window.stopArtistCapture();
      return window.artistPositions;
    });
    expect(positions.some((value) => value > Math.min(from,to) && value < Math.max(from,to))).toBe(true);
    await expect(progress).toHaveAttribute("data-position", to.toFixed(3));
  }

  const segments = catalog(page).getByRole("group", { name: /Posición en la discografía/ }).getByRole("button");
  await expect(segments).toHaveCount(27);
  await expect(segments.nth(3)).toHaveAttribute("aria-current", "true");
  expect(await segments.nth(10).evaluate(node => getComputedStyle(node).cursor)).toBe("pointer");
  await segments.nth(10).click();
  await expect(segments.nth(10)).toHaveAttribute("data-seek-target", "true");
  await selected(page, 10);
  await expect(segments.nth(10)).toHaveAttribute("aria-current", "true");

  const origin = await segments.nth(12).boundingBox();
  const end = await segments.nth(18).boundingBox();
  await page.mouse.move(origin.x + origin.width / 2, origin.y + origin.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 4 });
  await selected(page, 10);
  await expect(progress).toHaveAttribute("data-preview", "true");
  await page.mouse.up();
  await selected(page, 18);
  await expect(catalog(page).getByRole("button", { name: /^ver /i })).toHaveAttribute("data-album-id", "demo-vertice-album-18");
  expect(searchRequests).toEqual([]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await segments.nth(18).press("End");
  await expect(segments.nth(26)).toBeFocused();
  await segments.nth(26).press("Enter");
  await selected(page, 26);
  await expect(progress).toHaveAttribute("data-position", "26.000");
  await page.getByRole("button", { name: "Limpiar búsqueda de álbum" }).click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
});
