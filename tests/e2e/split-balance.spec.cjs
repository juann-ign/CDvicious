const {
  test, expect, hardware, canonicalState, observeRequests, saveRecord, go,
} = require("./support/prototype-harness.cjs");
const { openRail } = require("./support/b2-harness.cjs");

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle"] } });
const screen = (page) => hardware(page).getByRole("group", { name: "Pantalla del equipo", exact: true });
const toggle = (page) => hardware(page).getByRole("button", { name: "Pausar/reanudar equipo", exact: true });
const knob = (page) => hardware(page).getByRole("slider", { name: "Volumen del equipo", exact: true });
test("Split balance normal mock: physical transport and knob keep canonical playback through resize and Deck return with one persistent CD", async ({ page }, testInfo) => {
  const requests = observeRequests(page);
  await openRail(page);
  await expect(toggle(page)).toBeEnabled();
  await page.locator("[data-deck-disc-target]").evaluate((node) => { window.__splitBalanceDisc = node; });
  await hardware(page).evaluate((node) => { window.__splitBalancePlayer = node; });
  await go(page, "Split", 1);
  const initial = await canonicalState(page);
  expect(initial.title).toBe("Ventana de neón");
  await toggle(page).click();
  await expect(page.getByTestId("deck-now-playing")).toHaveAttribute("data-is-playing", "false");
  await expect(screen(page).getByRole("status")).toHaveText("PAUSA");
  const paused = await canonicalState(page);
  await go(page, "Deck", 0); await go(page, "Split", 1);
  expect(await canonicalState(page)).toEqual(paused);
  await toggle(page).click();
  await expect(page.getByTestId("deck-now-playing")).toHaveAttribute("data-is-playing", "true");
  const next = () => hardware(page).getByRole("button", { name: "Pista siguiente del equipo", exact: true });
  await next().click();
  await expect(screen(page).locator("strong")).toHaveText("Ascensor azul");
  await next().click();
  await expect(screen(page).locator("strong")).toHaveText("Mapa de azoteas");
  await expect(page.getByTestId("lyrics-booklet")).toHaveAttribute("data-status", "available");
  await expect(page.getByTestId("lyrics-booklet")).toHaveAttribute("data-pagination-state", "ready");
  const longTrack = await canonicalState(page);
  expect(longTrack.duration).toBe(321);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByTestId("lyrics-booklet")).toHaveAttribute("data-pagination-state", "ready");
  expect((await canonicalState(page)).title).toBe(longTrack.title);
  expect((await canonicalState(page)).playing).toBe(true);
  await knob(page).focus();
  await page.keyboard.press("Home");
  for (let index = 0; index < 3; index++) await page.keyboard.press("PageUp");
  await expect(knob(page)).toHaveAttribute("aria-valuenow", "30");
  const bounds = await knob(page).boundingBox(), radius = Math.min(bounds.width, bounds.height) * .35;
  const point = (degrees) => ({ x: bounds.x + bounds.width / 2 + Math.cos(degrees * Math.PI / 180) * radius,
    y: bounds.y + bounds.height / 2 + Math.sin(degrees * Math.PI / 180) * radius });
  const start = point(-90);
  await page.mouse.move(start.x, start.y); await page.mouse.down();
  for (const angle of [-75, -60, -45, -30, -15, 0]) { const position = point(angle); await page.mouse.move(position.x, position.y); }
  const held = Number(await knob(page).getAttribute("aria-valuenow"));
  expect(held).toBeGreaterThan(30);
  await page.mouse.up();
  await expect(knob(page)).toHaveAttribute("aria-valuenow", String(held));
  const footerVolume = page.locator("[data-global-player]").getByRole("slider", { name: "Volumen del transporte", exact: true, includeHidden: true });
  await expect.poll(async () => Number(await footerVolume.inputValue()) * 100).toBeCloseTo(held, 0);
  await hardware(page).getByRole("button", { name: "Pista anterior del equipo", exact: true }).click();
  await expect(screen(page).locator("strong")).toHaveText("Ascensor azul");
  await expect(page.getByTestId("deck-now-playing-track")).toHaveText("Ascensor azul");
  await go(page, "Deck", 0);
  expect(await hardware(page).evaluate((node) => node === window.__splitBalancePlayer)).toBe(true);
  expect(await page.locator("[data-deck-disc-target]").evaluate((node) => node === window.__splitBalanceDisc)).toBe(true);
  expect(requests.play).toHaveLength(0);
  await saveRecord(testInfo, "split-canonical-controls", { initial, paused, longTrack, knobBounds: bounds, heldVolume: held, final: await canonicalState(page), playRequests: requests.play });
});
