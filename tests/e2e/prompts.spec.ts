import { test, expect } from "@playwright/test";

test("builds an adult figure prompt offline, preserves edits, and hands off without inference", async ({
  page,
  context,
}) => {
  let apiCalls = 0;
  await page.route("**/api/**", async (route) => {
    apiCalls++;
    await route.abort();
  });
  await page.goto("/#tools");
  await page.getByRole("link").filter({ hasText: "Build a prompt" }).click();
  await page.getByRole("button", { name: "Figure study", exact: true }).click();
  await page.getByLabel("Presentation", { exact: true }).selectOption("woman");
  await page.getByLabel("Adult age").selectOption("mature");
  await page
    .getByLabel("Specific details to include")
    .fill("Freckles and a silver bracelet");
  await page.getByLabel("Things to avoid").fill("Hats and neon colors");
  await page
    .getByText("Color & repeatable randomness", { exact: true })
    .click();
  await page.getByLabel("Seed (optional)").fill("atelier-42");
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  const output = page.getByLabel("Image prompt", { exact: true });
  const original = await output.inputValue();
  expect(original).toContain("clearly adult woman, age 51–65");
  expect(original).toContain("Nonsexual adult nude figure study");
  expect(original).toContain("Freckles and a silver bracelet");
  await expect(
    page.getByLabel("Negative prompt", { exact: true }),
  ).toContainText("Hats and neon colors");
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  await expect(output).toHaveValue(original);
  await output.fill(original + " Hand-drawn study.");
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(
    page.getByText("Ready · Your gallery works offline."),
  ).toBeVisible();
  await context.setOffline(true);
  await page.goto("/#prompts");
  await page.reload();
  await expect(output).toHaveValue(original + " Hand-drawn study.");
  await page.getByRole("button", { name: "Use in image studio" }).click();
  await expect(page.getByLabel("Prompt", { exact: true })).toHaveValue(
    original + " Hand-drawn study.",
  );
  expect(apiCalls).toBe(0);
  await expect(
    page.getByRole("button", { name: "Generate image", exact: true }),
  ).toBeDisabled();
});

test("offers nonhuman variety, fresh random variations and mobile layouts", async ({
  page,
}) => {
  await page.goto("/#prompts");
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  const first = await page
    .getByLabel("Image prompt", { exact: true })
    .inputValue();
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  expect(
    await page.getByLabel("Image prompt", { exact: true }).inputValue(),
  ).not.toBe(first);
  await page.getByLabel("Subject", { exact: true }).selectOption("landscape");
  await page.getByText("People, figure & anatomy", { exact: true }).click();
  await expect(page.getByLabel("Figure / coverage")).toBeDisabled();
  await page.getByLabel("Style", { exact: true }).selectOption("watercolor");
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  const landscape = await page
    .getByLabel("Image prompt", { exact: true })
    .inputValue();
  expect(landscape).toContain("Watercolor painting");
  expect(landscape).not.toContain("adult");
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
    path: "artifacts/sidequest-prompt-generator-iphone.png",
    fullPage: true,
  });
});

test("copies both prompts and remains usable when clipboard or draft storage is unavailable", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#prompts");
  await page
    .getByRole("button", { name: "Generate prompt", exact: true })
    .click();
  const positive = page.getByLabel("Image prompt", { exact: true });
  await page.getByRole("button", { name: "Copy prompt", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await positive.inputValue(),
  );
  await page
    .getByRole("button", { name: "Copy negative prompt", exact: true })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await page.getByLabel("Negative prompt", { exact: true }).inputValue(),
  );
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
    navigator.clipboard.writeText = async () => {
      throw new DOMException("Not allowed", "NotAllowedError");
    };
  });
  await positive.fill("An edited adult portrait");
  await expect(
    page.getByText("Device storage couldn’t save this draft.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Copy prompt", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("highlighted prompt");
  expect(
    await positive.evaluate((node) => {
      const textarea = node as HTMLTextAreaElement;
      return textarea.selectionEnd - textarea.selectionStart;
    }),
  ).toBe("An edited adult portrait".length);
});
