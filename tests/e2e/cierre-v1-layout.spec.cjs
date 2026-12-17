const { test, expect, go } = require("./support/b2-harness.cjs");
test.skip(process.env.RAIL_FLAG === "0", "La botonera requiere el rail.");

for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080]]) {
  test(`acciones del equipo en ${width}×${height}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?chapter=deck");
    const actions = page.locator("[data-deck-context-actions]");
    const track = actions.getByRole("button", { name: "Pistas", exact: true });
    const more = actions.getByRole("button", { name: "Más discos", exact: true });
    for (const [chapter, index] of [["Deck", 0], ["Split", 1]]) {
      await go(page, chapter, index);
      await expect(track).toBeVisible();
      await expect(more).toBeVisible();
      const check = async locator => {
        const rect = await locator.boundingBox();
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
        expect(rect.y + rect.height).toBeLessThanOrEqual(height + 1);
      };
      await check(actions);
      if (width === 1440) await page.screenshot({ path: testInfo.outputPath(`${chapter}-alineado-cerrado.png`) });
      await track.click();
      const listing = page.getByRole("region", { name: "Pistas del álbum" });
      await expect(listing).toBeVisible();
      await check(listing);
      if (width === 1440) await page.screenshot({ path: testInfo.outputPath(`${chapter}-alineado-pistas.png`) });
      await more.click();
      await expect(listing).toBeHidden();
      await expect(page.locator("[data-next-listen-panel] [data-batea-tray]")).toBeVisible();
      await expect(page.locator("[data-rail-overlay]")).toHaveAttribute("data-next-listen-motion", "false");
      await check(page.locator("[data-next-listen-panel] [data-batea-tray]"));
      await page.screenshot({ path: testInfo.outputPath(`${chapter}-alineado-abierto.png`) });
      await page.keyboard.press("Escape");
      await expect(more).toBeFocused();
      if (index === 1) await expect(page.getByTestId("lyrics-booklet")).toBeVisible();

      if (width === 1440) {
        const alternate = await page.addStyleTag({ content: `
          [data-deck-context-actions] { left: 50% !important; transform: translateX(-50%); }
          [data-lift-chapter="split"] > [data-deck-context-actions] { left: 24% !important; }
          [data-next-listen-open="true"] > [data-deck-context-actions] { left: 50% !important; }
        ` });
        await page.screenshot({ path: testInfo.outputPath(`${chapter}-centrado-cerrado.png`) });
        await more.click();
        await expect(page.locator("[data-rail-overlay]")).toHaveAttribute("data-next-listen-motion", "false");
        await page.screenshot({ path: testInfo.outputPath(`${chapter}-centrado-abierto.png`) });
        await page.keyboard.press("Escape");
        await alternate.evaluate(element => element.remove());
      }
    }
  });
}
