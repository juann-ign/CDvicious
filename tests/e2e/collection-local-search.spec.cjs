const { selectCollectionGenre } = require("./support/collection-genre.cjs");
﻿const { test, expect } = require("./support/b2-harness.cjs");

test("local search combines saved titles and artist names with edition filters without catalog requests", async ({ page }) => {
  await page.goto("/?chapter=collection");
  const collection = page.getByRole("region", { name: "La Colección", exact: true });
  const input = collection.getByRole("searchbox", { name: /Buscar en tu colecci/ });
  const albums = collection.locator("[data-collection-album-id]");
  await expect(albums.first()).toBeVisible();
  const requests = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/search") requests.push(request.url());
  });
  await input.fill("CAMPO MAGNETICO");
  await expect(albums.first()).toHaveAttribute("data-collection-album-id", "demo-vertice-album-0");
  await expect(albums).toHaveCount(1);
  await collection.getByRole("combobox", { name: /Filtrar por d.cada/ }).selectOption("1990s");
  await collection.getByRole("combobox", { name: /Filtrar por a.o/ }).selectOption("1994");
  await selectCollectionGenre(page, "electronic");
  await albums.first().dblclick();
  const detail = page.getByTestId("album-detail-page");
  await expect(detail).toHaveAttribute("data-album-id", "demo-vertice-album-0");
  await detail.getByRole("button", { name: /Volver/ }).click();
  await expect(input).toHaveValue("CAMPO MAGNETICO");
  await expect(albums.first()).toBeFocused();
  await input.fill("vertice");
  await expect(albums.first()).toHaveAttribute("data-collection-album-id", "demo-vertice-album-0");
  await input.fill("no existe este disco 89375");
  await expect(albums).toHaveCount(0);
  await collection.getByRole("button", { name: /Limpiar b.squeda local/ }).click();
  await expect(input).toBeFocused();
  await expect(albums.first()).toBeVisible();
  expect(requests).toEqual([]);
});

test("columns follow the pointer and double click, keyboard and pagination share the same collection", async ({ page, request }) => {
  const source = await (await request.get("/api/collection?includeGenres=0")).json();
  const records = Array.from({ length: 163 }, (_, i) => ({ ...source[i % source.length], id: "drag-" + i }));
  await page.route("**/api/collection?*", route => route.fulfill({ json: records }));
  await page.goto("/?chapter=collection");
  const frame = page.locator("[data-page-size]");
  const track = page.getByTestId("album-detail-page");
  const start = frame.locator('[data-collection-album-id="drag-0"]');
  await expect(start).toBeVisible();
  await start.click();
  await expect(track).toHaveCount(0);
  const other = frame.locator('[data-collection-album-id="drag-18"]');
  const bounds = await other.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 3);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 - 320, bounds.y + bounds.height / 3, { steps: 8 });
  await expect(frame).toHaveAttribute("data-grabbing", "true");
  expect(await frame.evaluate(node => node.scrollLeft)).toBeGreaterThan(190);
  await page.mouse.up();
  await expect(frame).toHaveAttribute("data-grabbing", "false");
  await expect(track).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-chapter", "3");
  // A new press must hold the current position, even during the release glide.
  await page.mouse.down();
  const grabbedAt = await frame.evaluate(node => node.scrollLeft);
  await page.waitForFunction(() => new Promise(resolve => {
    const began = performance.now();
    const frame = (now) => now - began > 280 ? resolve(true) : requestAnimationFrame(frame);
    requestAnimationFrame(frame);
  }));
  expect(Math.abs(await frame.evaluate(node => node.scrollLeft) - grabbedAt)).toBeLessThanOrEqual(1);
  await page.mouse.up();
  await page.mouse.wheel(180, 0);
  await expect.poll(() => frame.evaluate(node => node.scrollLeft)).toBeGreaterThan(grabbedAt + 80);
  await expect(page.locator("html")).toHaveAttribute("data-chapter", "3");
  const prev = page.getByRole("button", { name: "Anterior", exact: true });
  await prev.click();
  await expect.poll(() => frame.evaluate(node => node.scrollLeft)).toBe(0);
  await start.dblclick();
  await expect(track).toHaveAttribute("data-album-id", "drag-0");
  await track.getByRole("button", { name: /Volver/ }).click();
  await expect(start).toBeFocused();
  await start.press("Enter");
  await expect(track).toHaveAttribute("data-album-id", "drag-0");
  await track.getByRole("button", { name: /Volver/ }).click();

  const next = page.getByRole("button", { name: "Siguiente", exact: true });
  for (let step = 0; step < 12 && await next.isEnabled(); step++) {
    const target = await frame.evaluate(node => {
      const grid = node.firstElementChild;
      const pitch = grid.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(grid).columnGap);
      const rows = getComputedStyle(grid).gridTemplateRows.split(" ").length;
      return Math.min(node.scrollWidth - node.clientWidth, (Math.round(node.scrollLeft / pitch) + Number(node.dataset.pageSize) / rows) * pitch);
    });
    await next.click();
    await expect.poll(() => frame.evaluate(node => node.scrollLeft)).toBeGreaterThanOrEqual(target - 2);
  }
  await expect(next).toBeDisabled();
  await expect(frame.locator('[data-collection-album-id="drag-162"]')).toBeInViewport();
});
