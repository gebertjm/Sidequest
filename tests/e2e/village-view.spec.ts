import { test, expect, type Page } from "@playwright/test";

async function openVillage(page: Page) {
  await page.goto("/#village");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Zoom in", exact: true }),
  ).toBeEnabled();
}
test("keeps canvas/DOM selection consistent, supports keyboard and distinguishes restoration states", async ({
  page,
}) => {
  await openVillage(page);
  const canvas = page.locator("canvas.village-canvas");
  const picker = page.getByRole("group", { name: "Select a village place" });
  await picker.getByRole("button", { name: "The garden", exact: true }).click();
  await expect(
    picker.getByRole("button", { name: "The garden", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toHaveAttribute("aria-label", /The garden selected/);
  await picker
    .getByRole("button", { name: "The cottage", exact: true })
    .click();
  await canvas.focus();
  await page.keyboard.press("Escape");
  await expect(
    picker.getByRole("button", { name: "The cottage", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await expect(
    picker.getByRole("button", { name: "The cottage", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await canvas.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("+");
  await page.keyboard.press("Home");
  await page.getByLabel("Reduced effects", { exact: true }).check();
  await page
    .getByLabel("Village appearance", { exact: true })
    .selectOption("damaged");
  await page.waitForTimeout(100);
  const before = await canvas.screenshot({
    path: "artifacts/tiny-village-before.png",
  });
  await page
    .getByLabel("Village appearance", { exact: true })
    .selectOption("flourishing");
  await page.waitForTimeout(100);
  const after = await canvas.screenshot({
    path: "artifacts/tiny-village-flourishing.png",
  });
  expect(before.equals(after)).toBe(false);
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
});

test("respects reduced motion, retains DOM actions after context loss and can recover the view", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openVillage(page);
  await expect(
    page.getByLabel("Reduced effects", { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel("Reduced effects", { exact: true }),
  ).toBeDisabled();
  await page.locator("canvas").dispatchEvent("contextlost");
  await expect(
    page.getByRole("button", { name: "Zoom in", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Retry village view" }),
  ).toBeVisible();
  await page
    .getByRole("group", { name: "Select a village place" })
    .getByRole("button", { name: "The bakery", exact: true })
    .click();
  await expect(
    page.getByText("The bakery is selected.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Look at the cottage", exact: true })
    .click();
  await expect(page.locator(".village-discovery")).toHaveCount(1);
  await page.getByRole("button", { name: "Retry village view" }).click();
  await expect(
    page.getByRole("button", { name: "Zoom in", exact: true }),
  ).toBeEnabled();
});

test("releases animation frames and decoded atlases over ten navigation cycles", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const create = window.createImageBitmap.bind(window),
      request = window.requestAnimationFrame.bind(window),
      cancel = window.cancelAnimationFrame.bind(window);
    const metrics = { created: 0, closed: 0, pending: new Set<number>(), listeners: 0, observers: 0 };
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    const registered: { target: EventTarget; type: string; listener: EventListenerOrEventListenerObject | null }[] = [];
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (this instanceof HTMLCanvasElement) { registered.push({ target: this, type, listener }); metrics.listeners++; }
      return add.call(this, type, listener, options);
    };
    EventTarget.prototype.removeEventListener = function (type, listener, options) {
      const index = registered.findIndex(item => item.target === this && item.type === type && item.listener === listener);
      if (index >= 0) { registered.splice(index, 1); metrics.listeners--; }
      return remove.call(this, type, listener, options);
    };
    const NativeObserver = ResizeObserver;
    window.ResizeObserver = class extends NativeObserver {
      private targets = new Set<Element>();
      observe(target: Element, options?: ResizeObserverOptions) { if (!this.targets.has(target)) { this.targets.add(target); metrics.observers++; } super.observe(target, options); }
      unobserve(target: Element) { if (this.targets.delete(target)) metrics.observers--; super.unobserve(target); }
      disconnect() { metrics.observers -= this.targets.size; this.targets.clear(); super.disconnect(); }
    };
    Object.assign(window, { viewResourceProbe: metrics });
    window.createImageBitmap = (async (...args: Parameters<typeof create>) => {
      const bitmap = await create(...args);
      metrics.created++;
      const close = bitmap.close.bind(bitmap);
      let closed = false;
      bitmap.close = () => {
        if (!closed) {
          closed = true;
          metrics.closed++;
        }
        close();
      };
      return bitmap;
    }) as typeof create;
    window.requestAnimationFrame = (callback) => {
      let id = 0;
      id = request((time) => {
        metrics.pending.delete(id);
        callback(time);
      });
      metrics.pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      metrics.pending.delete(id);
      cancel(id);
    };
  });
  await openVillage(page);
  for (let i = 0; i < 10; i++) {
    await page.getByRole("link", { name: "Games", exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const probe = (
            window as unknown as {
              viewResourceProbe: {
                created: number;
                closed: number;
                pending: Set<number>;
                listeners: number;
                observers: number;
              };
            }
          ).viewResourceProbe;
          return {
            unclosed: probe.created - probe.closed,
            frames: probe.pending.size,
            listeners: probe.listeners,
            observers: probe.observers,
          };
        }),
      )
      .toEqual({ unclosed: 0, frames: 0, listeners: 0, observers: 0 });
    if (i < 9) {
      await page.getByRole("link", { name: /Visit Merewick/ }).click();
      await expect(
        page.getByRole("button", { name: "Zoom in", exact: true }),
      ).toBeEnabled();
    }
  }
});

test.describe("unavailable artwork", () => {
  test.use({ serviceWorkers: "block" });
  test("keeps discovery actions available when an atlas fails to download", async ({ page }) => {
    await page.route("**/assets/characters-*.png", route => route.abort());
    await page.goto("/#village");
    await page.getByRole("button", { name: "Start village", exact: true }).click();
    await expect(page.getByText(/village artwork could not load/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Zoom in", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Look at the cottage", exact: true }).click();
    await expect(page.locator(".village-discovery")).toHaveCount(1);
  });
});

test.describe("touch camera", () => {
  test.use({
    hasTouch: true,
    deviceScaleFactor: 3,
    viewport: { width: 390, height: 844 },
  });
  test("pans and pinches in portrait/landscape with capped backing resolution", async ({
    page,
    context,
  }) => {
    await openVillage(page);
    const canvas = page.locator("canvas.village-canvas");
    await canvas.scrollIntoViewIfNeeded();
    const cdp = await context.newCDPSession(page);
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport);
      await canvas.scrollIntoViewIfNeeded();
      const box = await canvas.boundingBox(),
        x = box!.x + box!.width / 2,
        y = Math.min(box!.y + box!.height / 2, viewport.height - 50);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 1 }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + 45, y: y + 20, id: 1 }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: x - 30, y, id: 1 },
          { x: x + 30, y, id: 2 },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: x - 60, y, id: 1 },
          { x: x + 60, y, id: 2 },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page
        .getByRole("button", { name: "Reset view", exact: true })
        .click();
      expect(
        await canvas.evaluate(
          (element) =>
            element.width <=
            Math.round(element.getBoundingClientRect().width * 1.5),
        ),
      ).toBe(true);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await canvas.screenshot({ path: "artifacts/tiny-village-phone.png" });
  });
});
