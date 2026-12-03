const { test, expect } = require("./support/b2-harness.cjs");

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
  await albums.first().click();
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
