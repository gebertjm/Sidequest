import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function backup(page: Page, label = "Export village backup") {
  const done = page.waitForEvent("download");
  await page.getByRole("button", { name: label, exact: true }).click();
  return JSON.parse(await readFile(await (await done).path(), "utf8"));
}
async function restore(page: Page, name: string) {
  const review = page.getByRole("button", {
    name: `Review ${name} restoration`,
    exact: true,
  });
  await review.click();
  await page
    .getByRole("button", { name: "Confirm restoration", exact: true })
    .click();
  await expect(review).not.toBeVisible();
}
async function welcome(page: Page, name: string, response: string) {
  const talk = page.getByRole("button", {
    name: `Talk to ${name}`,
    exact: true,
  });
  // Keyboard focus does not wait for a disabled control to become enabled.
  // Let the previous journal save commit before pressing Enter on this button.
  await expect(talk).toBeEnabled();
  await talk.focus();
  await page.keyboard.press("Enter");
  const conversation = page.getByRole("region", {
    name: `Conversation with ${name}`,
  });
  await expect(conversation).toBeFocused();
  await conversation
    .getByRole("button", { name: "Skip to conversation summary" })
    .click();
  await conversation
    .getByRole("button", { name: response, exact: true })
    .click();
  await expect(conversation.getByLabel("Welcome confirmation")).toBeFocused();
  await conversation
    .getByRole("button", { name: "Confirm welcome", exact: true })
    .click();
  await expect(
    conversation.getByText(/Your introduction is recorded/),
  ).toBeVisible();
  await conversation
    .getByRole("button", { name: "Close conversation" })
    .click();
  await expect(talk).toBeFocused();
}
for (const branch of ["shared", "quiet"] as const) {
  test(`remembers the ${branch} welcome, useful relationships and journal after offline reload`, async ({
    page,
    context,
  }) => {
    await page.goto("/#village");
    await page
      .getByRole("button", { name: "Start village", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Talk to Jun", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("heading", { name: "A light in the window", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("The marked tool", { exact: true }),
    ).toHaveCount(0);
    await welcome(page, "Mara", "Let's make the homes safe first.");
    await welcome(page, "Ivo", "We'll repair the landing together.");
    await welcome(page, "Nell", "Keep a page for what we learn.");
    await restore(page, "cottage");
    await page
      .getByRole("button", {
        name: "Read the keeper's delayed letter",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Search the cottage shelf", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Record progress: A light in the window",
        exact: true,
      })
      .click();
    await welcome(
      page,
      "Jun",
      branch === "shared"
        ? "Plan a shared harvest and meals together."
        : "Make a quiet seed exchange that everyone can use.",
    );
    await restore(page, "workshop");
    await page
      .getByRole("button", { name: "Gather wood (+2)", exact: true })
      .click();
    await restore(page, "garden");
    await page
      .getByRole("button", {
        name: "Record progress: A bench worth keeping",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", {
        name: "Record progress: Room to put down roots",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Gather wood (+2)", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Handcraft one good", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Record progress: A practice lantern",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", {
        name: "Record progress: Something that will grow",
        exact: true,
      })
      .click();
    await expect(page.getByText("Trusted", { exact: true })).toHaveCount(2);
    await expect(
      page.getByRole("button", {
        name: "Record progress: The marked tool",
        exact: true,
      }),
    ).toBeDisabled();
    await page
      .getByLabel("Story text size", { exact: true })
      .selectOption("1.3");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const saved = await backup(page);
    expect(saved.schemaVersion).toBe(4);
    expect(saved.state.narrative.completed).toHaveLength(5);
    expect(saved.state.narrative.choices["jun.garden"]).toBe(branch);
    expect(saved.state.resources).toEqual({
      wood: 1,
      stone: 0,
      food: 5,
      goods: 0,
    });
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await expect(
      page.getByText("Ready · Your gallery works offline."),
    ).toBeVisible();
    await page.goto("/#village");
    await expect(
      page.getByRole("button", { name: "Talk to Jun", exact: true }),
    ).toBeEnabled();
    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Village journal", exact: true }),
    ).toBeVisible();
    const reloaded = await backup(page);
    expect(reloaded.state.narrative).toEqual(saved.state.narrative);
    expect(reloaded.state.resources).toEqual(saved.state.resources);
    await page
      .getByRole("button", { name: "Talk to Jun", exact: true })
      .click();
    const conversation = page.getByRole("region", {
      name: "Conversation with Jun",
    });
    await expect(conversation).toContainText(
      branch === "shared" ? "shared-harvest sign" : "seed-exchange shelf",
    );
    await expect(
      conversation.getByRole("button", { name: "Confirm welcome" }),
    ).toHaveCount(0);
    await conversation.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await conversation.screenshot({
      path: `artifacts/phase5-${branch}-conversation.png`,
    });
    await conversation
      .getByRole("button", { name: "Close conversation" })
      .click();
    await page.getByLabel("Reduced effects", { exact: true }).check();
    await page
      .locator("canvas")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page
      .locator("canvas")
      .screenshot({ path: `artifacts/phase5-${branch}-village.png` });
    await context.setOffline(false);
  });
}
test("keeps a failed quest reward unclaimed until retry and imports schema 3 without losing supplies", async ({
  page,
}) => {
  await page.goto("/#village");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  await restore(page, "cottage");
  await page
    .getByRole("button", {
      name: "Read the keeper's delayed letter",
      exact: true,
    })
    .click();
  const record = page.getByRole("button", {
    name: "Record progress: A light in the window",
    exact: true,
  });
  await expect(record).toBeEnabled();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    (window as unknown as { restoreWrites: () => void }).restoreWrites = () => {
      IDBObjectStore.prototype.put = put;
    };
    IDBObjectStore.prototype.put = function (value, key) {
      if (
        this.name === "slots" &&
        key === "active" &&
        value.save.state.narrative.completed.includes("q1.roof")
      )
        throw new DOMException("Full", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  await record.click();
  await expect(page.getByRole("alert")).toContainText("not saved");
  const saved = await backup(page);
  expect(saved.state.narrative.completed).toEqual([]);
  expect(saved.state.resources.wood).toBe(2);
  const draft = await backup(page, "Export unsaved recovery");
  expect(draft.state.narrative.completed).toEqual(["q1.roof"]);
  expect(draft.state.resources.wood).toBe(4);
  await page.evaluate(() =>
    (window as unknown as { restoreWrites: () => void }).restoreWrites(),
  );
  await page.getByRole("button", { name: "Retry saving", exact: true }).click();
  await expect(record).not.toBeVisible();
  const committed = await backup(page);
  expect(committed.state.narrative.completed).toEqual(["q1.roof"]);
  expect(committed.state.resources.wood).toBe(4);
  const { narrative, ...state } = committed.state;
  state.economy.pending.food = 8;
  await page
    .getByLabel("Import village backup", { exact: true })
    .setInputFiles({
      name: "schema3.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ ...committed, schemaVersion: 3, state }),
      ),
    });
  await page
    .getByRole("button", { name: "Confirm import", exact: true })
    .click();
  const migrated = await backup(page);
  expect(migrated.state.narrative.completed).toEqual([]);
  expect(migrated.state.narrative.evidence).toEqual([]);
  expect(migrated.state.economy).toEqual(state.economy);
  expect(migrated.state.resources).toEqual(state.resources);
  await expect(
    page.getByRole("button", {
      name: "Read the keeper's delayed letter",
      exact: true,
    }),
  ).toBeEnabled();
});
test("clears a pending welcome when a same-ID backup replaces the village", async ({
  page,
}) => {
  await page.goto("/#village");
  await page
    .getByRole("button", { name: "Start village", exact: true })
    .click();
  await restore(page, "cottage");
  const original = await backup(page);
  await page.getByRole("button", { name: "Talk to Jun", exact: true }).click();
  const conversation = page.getByRole("region", {
    name: "Conversation with Jun",
  });
  await conversation
    .getByRole("button", {
      name: "Make a quiet seed exchange that everyone can use.",
      exact: true,
    })
    .click();
  await expect(
    conversation.getByRole("button", { name: "Confirm welcome", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Import village backup", { exact: true })
    .setInputFiles({
      name: "same-id.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(original)),
    });
  await page
    .getByRole("button", { name: "Confirm import", exact: true })
    .click();
  await expect(conversation).toHaveCount(0);
  const replaced = await backup(page);
  expect(replaced.id).toBe(original.id);
  expect(replaced.state.narrative.choices).toEqual({});
  await page.getByRole("button", { name: "Talk to Jun", exact: true }).click();
  await expect(
    conversation.getByRole("button", { name: "Confirm welcome", exact: true }),
  ).toHaveCount(0);
  await expect(
    conversation.getByRole("button", {
      name: "Plan a shared harvest and meals together.",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    conversation.getByRole("button", {
      name: "Make a quiet seed exchange that everyone can use.",
      exact: true,
    }),
  ).toBeVisible();
});
