const { test, expect, collection } = require("./support/b2-harness.cjs");
const { trigger, explorer, option } = require("./support/collection-genre.cjs");

test("explores Music genres, inspects the fifth cover and opens the exact album", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?chapter=collection");
  await expect(collection(page).locator("[data-collection-album-id]").first()).toBeVisible();
  await trigger(page).click();
  await expect(explorer(page).getByRole("heading", { name: "Géneros de tu colección" })).toBeFocused();
  const electronic = explorer(page).getByRole("list", { name: "Álbumes de electronic", exact: true });
  await expect(electronic.getByRole("button")).toHaveCount(5);
  const album = electronic.getByRole("button").nth(4);
  const name = (await album.getAttribute("aria-label")).split(" — ").at(-1);
  await album.hover();
  await expect(album).toHaveCSS("transform", "none");
  await expect(album.locator("[data-jewel-material]")).toHaveCSS("z-index", "6");
  await page.screenshot({ path: info.outputPath("generos-1440x900.png") });
  await album.click();
  await expect(explorer(page)).toBeHidden();
  const detail = page.getByTestId("album-detail-page");
  await expect(detail.getByRole("heading", { name, exact: true })).toBeVisible();
  await detail.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(trigger(page)).toBeFocused();

  await trigger(page).press("Enter");
  await expect(explorer(page)).toBeVisible();
  await expect(option(page, "Subgéneros de electronic")).toBeVisible();
  await option(page, "Subgéneros de electronic").press("Enter");
  await expect(explorer(page).getByRole("heading", { name: "electronic", exact: true })).toBeFocused();
  await option(page, "ambient").click();
  await expect(trigger(page)).toHaveAttribute("data-collection-genre", "ambient");
  await expect(collection(page).getByRole("button", { name: "Quitar género: ambient" })).toBeVisible();
  await expect(collection(page).getByRole("button", { name: /Nocturnal FM/ })).toBeVisible();
  await trigger(page).click();
  await page.keyboard.press("Escape");
  await expect(explorer(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
});

test("the five stack positions remain individually actionable with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?chapter=collection");
  await expect(collection(page).locator("[data-collection-album-id]").first()).toBeVisible();
  const electronic = explorer(page).getByRole("list", { name: "Álbumes de electronic", exact: true });
  for (let index = 0; index < 5; index++) {
    await trigger(page).click();
    const album = electronic.getByRole("button").nth(index);
    await expect(album).toBeVisible();
    const name = (await album.getAttribute("aria-label")).split(" — ").at(-1);
    await album.focus();
    await expect(album.locator("[data-jewel-material]")).toHaveCSS("transform", "none");
    await page.keyboard.press("Enter");
    const detail = page.getByTestId("album-detail-page");
    await expect(detail.getByRole("heading", { name, exact: true })).toBeVisible();
    await detail.getByRole("button", { name: "Volver", exact: true }).click();
    await expect(trigger(page)).toBeFocused();
  }
});

test("genre search finds subgenres, and returning restores the initiating control", async ({ page }) => {
  await page.goto("/?chapter=collection");
  await expect(collection(page).locator("[data-collection-album-id]").first()).toBeVisible();
  await trigger(page).click();
  const search = explorer(page).getByRole("searchbox", { name: "Buscar géneros y subgéneros" });
  await search.fill("amBIÉNT");
  await expect(option(page, "ambient")).toBeVisible();
  await expect(option(page, "rock")).toHaveCount(0);
  await search.fill("");
  const electronic = option(page, "Subgéneros de electronic");
  await electronic.click();
  await expect(option(page, "ambient")).toBeVisible();
  await option(page, "← Géneros").click();
  await expect(electronic).toBeFocused();
});

test("suggests records by shared genre and keeps the original collection focus", async ({ page }) => {
  await page.goto("/?chapter=collection");
  await expect(collection(page).locator("[data-collection-album-id]").first()).toBeVisible();
  await trigger(page).click();
  const electronic = explorer(page).getByRole("list", { name: "Álbumes de electronic", exact: true });
  await electronic.getByRole("button").first().click();
  const detail = page.getByTestId("album-detail-page");
  const original = await detail.getAttribute("data-album-id");
  await detail.getByRole("button", { name: "Discos afines", exact: true }).press("Enter");
  const suggestions = detail.getByRole("region", { name: "Discos afines de tu colección" });
  const candidate = suggestions.getByRole("button").first();
  await expect(candidate).toContainText(/Género|Familia/);
  await candidate.click();
  await expect(detail).not.toHaveAttribute("data-album-id", original);
  const back = detail.getByRole("button", { name: "Volver", exact: true });
  await expect(back).toBeFocused();
  await back.press("Enter");
  await expect(trigger(page)).toBeFocused();
});
