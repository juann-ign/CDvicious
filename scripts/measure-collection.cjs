const { chromium } = require("@playwright/test");

async function measure(browser, base, size) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    const source = await (await page.request.get(base + "/api/collection?includeGenres=1")).json();
    const albums = Array.from({ length: size }, (_, index) => {
      const album = source[index % source.length];
      return { ...album, id: `scale-${index}`, name: `${album.name} ${index}` };
    });
    await page.route("**/api/collection?*", route => route.fulfill({ json: albums, headers: {
      "X-CDV-Genres-State": route.request().url().includes("includeGenres=1") ? "complete" : "not-requested",
    } }));
    await page.goto(base + "/?chapter=collection");
    const frame = page.locator("[data-page-size]");
    const cards = frame.locator("[data-collection-album-id]");
    await cards.first().waitFor({ timeout: 45_000 });
    const counts = await frame.evaluate(node => ({
      mounted: node.querySelectorAll("[data-collection-album-id]").length,
      nodes: node.querySelectorAll("*").length,
      images: node.querySelectorAll("img").length,
      width: node.scrollWidth,
    }));

    await page.evaluate(() => {
      const intervals = [];
      let previous = performance.now();
      let frame;
      function record(now) { intervals.push(now - previous); previous = now; frame = requestAnimationFrame(record); }
      frame = requestAnimationFrame(record);
      window.stopCollectionMeasure = () => {
        cancelAnimationFrame(frame);
        return intervals.sort((a, b) => a - b);
      };
    });
    const rect = await frame.boundingBox();
    await page.mouse.move(rect.x + rect.width * .7, rect.y + 80);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width * .3, rect.y + 80, { steps: 16 });
    await page.mouse.up();
    const intervals = await page.evaluate(() => window.stopCollectionMeasure());
    const start = Date.now();
    await page.getByRole("searchbox", { name: "Buscar en tu colección" }).fill(albums.at(-1).name);
    await page.waitForFunction(id => document.querySelector("[data-page-size] [data-collection-album-id]")
      ?.getAttribute("data-collection-album-id") === id, `scale-${size - 1}`);
    const searchMs = Date.now() - start;
    console.log(JSON.stringify({ size, ...counts, searchMs, frames: intervals.length,
      p95FrameMs: Math.round(intervals[Math.floor(intervals.length * .95)] ?? 0) }));
  } finally { await page.close(); }
}

(async () => {
  const base = process.argv[2] || "http://127.0.0.1:3026";
  const browser = await chromium.launch();
  try {
    for (const size of [100, 500, 1000, 2000]) await measure(browser, base, size);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
