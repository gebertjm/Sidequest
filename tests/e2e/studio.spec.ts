import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const png = await readFile("public/icons/icon-192.png");
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", {
      value: () => false,
      configurable: true,
    });
  });
});
test("generates once, saves/export prompts and images, then views and deletes offline", async ({
  page,
  context,
}) => {
  let requests = 0;
  await page.route("**/api/images", async (route) => {
    requests++;
    expect(route.request().postDataJSON()).toMatchObject({
      prompt: "A tiny wizard cottage",
    });
    await route.fulfill({ status: 200, contentType: "image/png", body: png });
  });
  await page.goto("/#studio");
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("A tiny wizard cottage");
  await page.getByRole("button", { name: "Generate image" }).dblclick();
  await expect(page.getByRole("status")).toContainText("Saved on this device");
  expect(requests).toBe(1);
  await expect(
    page.getByRole("img", { name: "A tiny wizard cottage" }),
  ).toBeVisible();
  const exportPrompt = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export prompt" }).click();
  const metadata = JSON.parse(
    await readFile(await (await exportPrompt).path(), "utf8"),
  );
  expect(metadata.prompt).toBe("A tiny wizard cottage");
  const exportArt = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export image" }).click();
  expect((await exportArt).suggestedFilename()).toMatch(/\.png$/);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(
    page.getByText("Ready · Your gallery works offline."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Update & reload" }),
  ).not.toBeVisible();
  await page.getByRole("link", { name: "Gallery", exact: true }).click();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("img", { name: "A tiny wizard cottage" }),
  ).toBeVisible();
  await expect(page.getByText("Offline", { exact: true })).toBeVisible();
  await page.screenshot({
    path: "artifacts/sidequest-gallery-iphone.png",
    fullPage: true,
  });
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("0 saved images")).toBeVisible();
  expect(requests).toBe(1);
});
test("retains an interrupted job across reloads and recovers with GET only", async ({
  page,
}) => {
  let posts = 0,
    gets = 0;
  await page.route("**/api/images", async (route) => {
    posts++;
    await route.abort("failed");
  });
  await page.route(/\/api\/images\/[a-f0-9-]+$/, async (route) => {
    gets++;
    expect(route.request().method()).toBe("GET");
    await route.fulfill({ status: 200, contentType: "image/png", body: png });
  });
  await page.goto("/#studio");
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("An interrupted castle");
  await page.getByRole("button", { name: "Generate image" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "connection was interrupted",
  );
  await page.reload();
  expect(posts).toBe(1);
  await expect(
    page.getByRole("button", { name: "Generate image" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Check request" }).click();
  await expect(
    page.getByRole("img", { name: "An interrupted castle" }),
  ).toBeVisible();
  expect(posts).toBe(1);
  expect(gets).toBe(1);
});
test("persists quota cooldown across reloads and offers manual import without network calls", async ({
  page,
  context,
}) => {
  let posts = 0;
  await page.route("**/api/images", async (route) => {
    posts++;
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "quota_exhausted",
          message: "Daily free quota exhausted",
          retryAt: Date.now() + 3600_000,
        },
      }),
    });
  });
  await page.goto("/#studio");
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("A saved imported portrait");
  await page.getByRole("button", { name: "Generate image" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Daily free quota exhausted",
  );
  await page.reload();
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("A saved imported portrait");
  await expect(
    page.getByRole("button", { name: "Generate image" }),
  ).toBeDisabled();
  expect(posts).toBe(1);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page
    .getByRole("checkbox", {
      name: "Show the optional Perchance link in the studio",
    })
    .check();
  await page.locator("nav").getByRole("link", { name: "My tools" }).click();
  await page.getByRole("link", { name: "Open studio" }).click();
  await expect(
    page.getByRole("link", { name: "Open Perchance" }),
  ).toHaveAttribute("href", "https://perchance.org/ai-text-to-image-generator");
  await context.setOffline(true);
  await page
    .getByLabel("Import an image")
    .setInputFiles({ name: "picture.png", mimeType: "image/png", buffer: png });
  await expect(
    page.getByRole("status").filter({ hasText: "Imported and saved" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Gallery", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "A saved imported portrait" }),
  ).toBeVisible();
  expect(posts).toBe(1);
});
test("rejects SVG imports, displays errors, and fits small and wide screens", async ({
  page,
}) => {
  await page.goto("/#studio");
  await page
    .getByLabel("Import an image")
    .setInputFiles({
      name: "unsafe.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg onload="alert(1)"></svg>'),
    });
  await expect(page.getByRole("alert")).toContainText("JPEG, PNG, or WebP");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/sidequest-studio-iphone.png",
    fullPage: true,
  });
});
test("keeps a completed preview exportable when IndexedDB is full, without regenerating", async ({
  page,
}) => {
  let posts = 0;
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    (window as unknown as { restorePut: () => void }).restorePut = () => {
      IDBObjectStore.prototype.put = original;
    };
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "images")
        throw new DOMException("Storage full", "QuotaExceededError");
      return original.apply(this, args);
    };
  });
  await page.route("**/api/images", async (route) => {
    posts++;
    await route.fulfill({ status: 200, contentType: "image/png", body: png });
  });
  await page.goto("/#studio");
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("A portrait worth keeping");
  await page.getByRole("button", { name: "Generate image" }).click();
  await expect(page.getByRole("alert")).toContainText("storage could not save");
  await expect(
    page.getByRole("img", { name: "A portrait worth keeping" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Generate image" }),
  ).toBeDisabled();
  const exported = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export image" }).click();
  await exported;
  await page.evaluate(() =>
    (window as unknown as { restorePut: () => void }).restorePut(),
  );
  await page.getByRole("button", { name: "Save again" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Image saved on this device",
  );
  expect(posts).toBe(1);
});
