const { test, expect, functionalFixture, go } = require("./support/b2-harness.cjs");

test("loads only settled chapters and reuses Collection while genre enrichment runs separately", async ({ page }) => {
  await functionalFixture(page);
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/collection") requests.push(url.searchParams.get("includeGenres"));
  });

  let resumeGenres;
  const genresGate = new Promise(resolve => { resumeGenres = resolve; });
  await page.route("**/api/collection?includeGenres=1", async route => {
    await genresGate;
    await route.continue();
  });

  try {
    await page.goto("/?chapter=deck");
    const rail = page.locator("[data-rail-ready=true]");
    const cards = page.locator("[data-collection-album-id]");
    const batea = page.locator('[aria-label="La Batea"] [data-shelf-presentation]');
    await expect(rail).toHaveAttribute("data-chapter", "0");
    await expect(page.locator("[data-physical-deck]")).toBeVisible();
    expect(requests).toEqual([]);

    await go(page, "Colección", 3);
    await expect(cards.first()).toBeVisible();
    await expect(batea).toHaveCount(0);
    await expect(cards.first().locator("img")).toHaveAttribute("fetchpriority", "high");
    await expect.poll(() => requests).toEqual(["0", "1"]);
    const response = page.waitForResponse("**/api/collection?includeGenres=1");
    resumeGenres();
    expect((await response).ok()).toBe(true);

    await go(page, "Batea", 2);
    await expect(batea).toBeVisible();
    await go(page, "Colección", 3);
    await expect(cards.first()).toBeVisible();
    expect(requests).toEqual(["0", "1"]);
  } finally {
    resumeGenres();
  }
});
