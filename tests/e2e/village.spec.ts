import { test, expect, type Page } from "@playwright/test";
import { readFile, writeFile, rm } from "node:fs/promises";

test.afterEach(async () => {
  await rm("dist/sw-update-fixture.js", { force: true });
});

async function start(page: Page) {
  await page.goto("/#games");
  await page.getByRole("link", { name: /Visit Merewick/ }).click();
  await page.getByLabel("World seed").fill("river-test");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  await expect(
    page.getByText("Village saved on this device.", { exact: true }),
  ).toBeVisible();
}
async function backup(page: Page, name = "Export village backup") {
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: true }).click();
  return JSON.parse(await readFile(await (await downloading).path(), "utf8"));
}
async function importFile(page: Page, value: unknown) {
  await page
    .getByLabel("Import village backup", { exact: true })
    .setInputFiles({
      name: "village.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        typeof value === "string" ? value : JSON.stringify(value),
      ),
    });
}

test("starts, discovers, backs up and resumes offline without touching studio drafts", async ({
  page,
  context,
}) => {
  let calls = 0;
  await page.route("**/api/**", async (route) => {
    calls++;
    await route.abort();
  });
  await page.goto("/#prompts");
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  await page
    .getByLabel("Image prompt", { exact: true })
    .fill("Keep this unrelated studio draft");
  await start(page);
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .dblclick();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  const exported = await backup(page);
  expect(exported.state.discoveries).toHaveLength(1);
  expect(exported.state.resources).toEqual({
    wood: 6,
    stone: 4,
    food: 3,
    goods: 0,
  });
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(
    page.getByText("Ready · Your gallery works offline."),
  ).toBeVisible();
  await context.setOffline(true);
  // The route's lazy-loaded chunks/CSS must be precached, not merely present in a component.
  await page.goto("http://127.0.0.1:4173/#village");
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Look at the river landing", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".village-discovery")).toHaveCount(2);
  await page.getByRole("link", { name: "My tools", exact: true }).click();
  await page.getByRole("link", { name: /Build a prompt/ }).click();
  await expect(page.getByLabel("Image prompt", { exact: true })).toHaveValue(
    "Keep this unrelated studio draft",
  );
  expect(calls).toBe(0);
});

test("imports only after confirmation, rejects invalid/future/oversized backups and migrates legacy saves", async ({
  page,
}) => {
  await start(page);
  const original = await backup(page);
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await importFile(page, original);
  await expect(
    page.getByRole("heading", { name: "Import “Merewick”?" }),
  ).toBeVisible();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await page.getByRole("button", { name: "Cancel import" }).click();
  await expect(
    page.getByLabel("Import village backup", { exact: true }),
  ).toBeFocused();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  for (const value of [
    "invalid",
    { ...original, schemaVersion: 99 },
    { ...original, state: { ...original.state, resources: {} } },
  ]) {
    await importFile(page, value);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Confirm import" }),
    ).not.toBeVisible();
    await expect(page.locator(".village-discovery")).toHaveCount(1);
  }
  await importFile(page, " ".repeat(5 * 1024 * 1024 + 1));
  await expect(page.getByRole("alert")).toContainText("5 MiB");
  const { clock, economy, narrative, ...state } = original.state;
  await importFile(page, {
    ...original,
    schemaVersion: 1,
    state: { ...state, lastSeen: clock.creditedThrough },
  });
  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.locator(".village-discovery")).toHaveCount(0);
  expect((await backup(page)).schemaVersion).toBe(4);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Merewick", exact: true }),
  ).toBeVisible();
});

test("keeps the last saved village and an exportable draft after failed writes and guards explicit updates", async ({
  page,
}) => {
  await start(page);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(
    page.getByText("Ready · Your gallery works offline."),
  ).toBeVisible();
  const worker = (await readFile("dist/sw.js", "utf8"))
    .replace(/const BUILD = ([^;]+);/, 'const BUILD = $1 + "-test-update";')
    .replace(
      "self.skipWaiting()",
      "new Promise(resolve => setTimeout(() => self.skipWaiting().then(resolve), 1200))",
    );
  // Service-worker script requests bypass Playwright routing. Serve a temporary
  // real fixture from the ignored production output, with the real shell manifest.
  await writeFile("dist/sw-update-fixture.js", worker);
  await page.evaluate(() =>
    navigator.serviceWorker
      .register("/sw-update-fixture.js", { scope: "/" })
      .then(() => {}),
  );
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).toBeEnabled();
  await page.getByRole("link", { name: "Games", exact: true }).click();
  await page.getByRole("link", { name: /Visit Merewick/ }).click();
  await expect(
    page.getByRole("button", { name: "Look at the cottage", exact: true }),
  ).toBeEnabled();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    (
      window as unknown as { restoreVillageWrites: () => void }
    ).restoreVillageWrites = () => {
      IDBObjectStore.prototype.put = original;
    };
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === "slots" && key === "active")
        throw new DOMException("Full", "QuotaExceededError");
      return original.call(this, value, key);
    };
  });
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("not saved");
  await expect(page.locator(".village-discovery")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).toBeDisabled();
  expect(
    (await backup(page, "Export unsaved recovery")).state.discoveries,
  ).toHaveLength(1);
  expect((await backup(page)).state.discoveries).toHaveLength(0);
  await page.getByRole("link", { name: "Games", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).toBeDisabled();
  await page.getByRole("link", { name: /Visit Merewick/ }).click();
  await expect(
    page.getByRole("button", { name: "Export unsaved recovery" }),
  ).toBeVisible();
  await page.evaluate(() =>
    (
      window as unknown as { restoreVillageWrites: () => void }
    ).restoreVillageWrites(),
  );
  await page.getByRole("button", { name: "Retry saving" }).click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      async () => !!(await navigator.serviceWorker.getRegistration())?.waiting,
    ),
  ).toBe(true);
  const beforeUpdate = await backup(page);
  await page.getByRole("button", { name: "Update & reload" }).click();
  await expect(page.locator("main")).toHaveAttribute("inert", "");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  const revisionDuringActivation = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("sidequest-tiny-village");
      request.onsuccess = () => resolve(request.result);
    });
    const revision = await new Promise<number>((resolve) => {
      const req = db.transaction("slots").objectStore("slots").get("active");
      req.onsuccess = () => resolve(req.result.revision);
    });
    db.close();
    return revision;
  });
  expect(revisionDuringActivation).toBe(beforeUpdate.revision);
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).not.toBeVisible();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
});

test("opens the lazy game for the first time offline after installing only the Sidequest shell", async ({
  page,
  context,
}) => {
  await page.goto("/#settings");
  await expect(
    page.getByText("Ready · Your gallery works offline."),
  ).toBeVisible();
  await context.setOffline(true);
  await page.goto("http://127.0.0.1:4173/#village");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Merewick", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
});

test("rejects stale-tab writes, including an import with a coincident revision", async ({
  page,
  context,
}) => {
  // Silence advisory messages to exercise the transaction's authoritative token check.
  await context.addInitScript(() => {
    Object.defineProperty(window, "BroadcastChannel", { value: undefined });
  });
  await start(page);
  const other = await context.newPage();
  await other.goto("/#village");
  await expect(
    other.getByRole("button", {
      name: "Look at the river landing",
      exact: true,
    }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("latest save is loaded");
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await other
    .getByRole("button", { name: "Look at the river landing", exact: true })
    .click();
  await expect(other.getByRole("alert")).toContainText("latest save is loaded");
  const exported = await backup(other);
  // This import keeps the revision unchanged but must rotate the slot generation.
  await importFile(other, exported);
  await other.getByRole("button", { name: "Confirm import" }).click();
  await expect(
    other.getByText("Village saved on this device.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Look at the river landing", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("latest save is loaded");
  await page
    .getByRole("button", { name: "Look at the river landing", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(2);
  await other.close();
});

test("recovers a damaged stored village explicitly from its checkpoint and fits small/wide screens", async ({
  page,
}) => {
  await start(page);
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("sidequest-tiny-village");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("slots", "readwrite");
      const store = tx.objectStore("slots");
      const request = store.get("active");
      request.onsuccess = () => {
        const row = request.result;
        row.save.schemaVersion = 50;
        store.put(row, "active");
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("newer");
  expect((await backup(page, "Export stored backup")).schemaVersion).toBe(50);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Restore checkpoint" }).click();
  await expect(
    page.getByRole("heading", { name: "Merewick", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".village-discovery")).toHaveCount(0);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.screenshot({
    path: "artifacts/tiny-village-foundation.png",
    fullPage: true,
  });
});
