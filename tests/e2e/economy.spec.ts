import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function backup(page: Page) {
  const done = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export village backup", exact: true })
    .click();
  return JSON.parse(await readFile(await (await done).path(), "utf8"));
}
async function restore(page: Page, name: string) {
  await page
    .getByRole("button", { name: `Review ${name} restoration`, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm restoration", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: `Review ${name} restoration`,
      exact: true,
    }),
  ).not.toBeVisible();
}
test("plays the active opening construction loop, confirms costs and persists the community", async ({
  page,
}) => {
  const started = Date.now();
  await page.goto("/#village");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  const review = page.getByRole("button", {
    name: "Review cottage restoration",
    exact: true,
  });
  await review.click();
  await page.getByRole("button", { name: "Cancel restoration" }).click();
  await expect(review).toBeFocused();
  await restore(page, "cottage");
  expect((await backup(page)).state.resources).toEqual({
    wood: 2,
    stone: 2,
    food: 3,
    goods: 0,
  });
  await page
    .getByRole("button", { name: "Gather wood (+2)", exact: true })
    .click();
  await restore(page, "workshop");
  await page
    .getByRole("button", { name: "Gather wood (+2)", exact: true })
    .click();
  await restore(page, "garden");
  expect(Date.now() - started).toBeLessThan(5 * 60 * 1000);
  const gather = async (resource: string, count: number) => {
    for (let i = 0; i < count; i++)
      await page
        .getByRole("button", { name: `Gather ${resource} (+2)`, exact: true })
        .click();
  };
  await gather("wood", 1);
  await gather("stone", 1);
  await page
    .getByRole("button", { name: "Handcraft one good", exact: true })
    .click();
  await gather("wood", 2);
  await gather("stone", 1);
  await restore(page, "river landing");
  await gather("wood", 3);
  await gather("stone", 2);
  await page
    .getByRole("button", { name: "Handcraft one good", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Handcraft one good", exact: true })
    .click();
  await restore(page, "lantern square");
  await page
    .getByRole("button", { name: "Hold a village gathering", exact: true })
    .click();
  let saved = await backup(page);
  expect(saved.schemaVersion).toBe(4);
  expect(saved.state.economy.celebrated).toBe(true);
  expect(saved.state.economy.restored).toHaveLength(5);
  expect(saved.state.resources).toEqual({
    wood: 1,
    stone: 0,
    food: 3,
    goods: 0,
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Rebuild your village", exact: true }),
  ).toBeVisible();
  saved = await backup(page);
  expect(saved.state.economy.celebrated).toBe(true);
  expect(saved.state.resources.wood).toBe(1);
  await page.getByLabel("Reduced effects", { exact: true }).check();
  await page
    .locator("canvas")
    .screenshot({ path: "artifacts/phase4-community.png" });
});
test("preserves old backups and keeps a failed restoration unspent until retry commits", async ({
  page,
}) => {
  await page.goto("/#village");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  const review = page.getByRole("button", {
    name: "Review cottage restoration",
    exact: true,
  });
  // The click starts an asynchronous transaction. Install the failure only
  // after creation commits, and target the restoration rather than background
  // resume writes, so slower runners exercise the intended recovery boundary.
  await expect(review).toBeEnabled();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    (window as unknown as { restoreWrites: () => void }).restoreWrites = () => {
      IDBObjectStore.prototype.put = put;
    };
    IDBObjectStore.prototype.put = function (value, key) {
      if (
        this.name === "slots" &&
        key === "active" &&
        value.save.state.economy.restored.includes("cottage")
      )
        throw new DOMException("Full", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  await review.click();
  await page
    .getByRole("button", { name: "Confirm restoration", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("not saved");
  let saved = await backup(page);
  expect(saved.state.resources.wood).toBe(6);
  expect(saved.state.economy.restored).toEqual([]);
  await page.evaluate(() =>
    (window as unknown as { restoreWrites: () => void }).restoreWrites(),
  );
  await page.getByRole("button", { name: "Retry saving", exact: true }).click();
  saved = await backup(page);
  expect(saved.state.resources.wood).toBe(2);
  expect(saved.state.economy.restored).toEqual(["cottage"]);
  const { economy, narrative, ...oldState } = saved.state;
  oldState.resources.wood = 100;
  await page
    .getByLabel("Import village backup", { exact: true })
    .setInputFiles({
      name: "old-village.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ ...saved, schemaVersion: 2, state: oldState }),
      ),
    });
  await page
    .getByRole("button", { name: "Confirm import", exact: true })
    .click();
  saved = await backup(page);
  expect(saved.state.resources.wood).toBe(60);
  expect(saved.state.economy.pending.wood).toBe(40);
  expect(saved.state.economy.restored).toEqual([]);
});
