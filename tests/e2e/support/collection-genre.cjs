const { expect } = require("@playwright/test");

const trigger = (page) => page.getByRole("button", { name: "Explorar géneros", exact: true });
const explorer = (page) => page.getByRole("dialog");
const option = (page, name) => explorer(page).getByRole("button", { name, exact: true });

async function selectCollectionGenre(page, name) {
  if (name === "all") {
    await page.getByRole("button", { name: /^Quitar género:/ }).click();
    return;
  }
  await trigger(page).click();
  await option(page, name).click();
  await expect(explorer(page)).toBeHidden();
}

async function expectCollectionGenre(page, name) {
  await expect(trigger(page)).toHaveAttribute("data-collection-genre", name);
}

module.exports = { trigger, explorer, option, selectCollectionGenre, expectCollectionGenre };
