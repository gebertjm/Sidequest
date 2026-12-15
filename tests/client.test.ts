import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteImage,
  deleteJob,
  imageDB,
  imageMetadata,
  listImages,
  listJobs,
  saveImage,
  saveJob,
} from "../src/client/db";
import { workersAI, ImageRequestError } from "../src/client/provider";

beforeEach(async () => {
  const db = await imageDB();
  await db.clear("images");
  await db.clear("jobs");
  await db.clear("meta");
  vi.unstubAllGlobals();
});
describe("offline records", () => {
  it("saves blobs and prompts atomically with removing the pending request", async () => {
    const id = crypto.randomUUID();
    await saveJob({
      id,
      prompt: "A castle",
      createdAt: 123,
      status: "pending",
    });
    expect((await listJobs()).length).toBe(1);
    await saveImage({
      id,
      prompt: "A castle",
      blob: new Blob(["image"], { type: "image/jpeg" }),
      createdAt: 123,
      source: "cloudflare",
    });
    expect(await listJobs()).toEqual([]);
    const [image] = await listImages();
    expect(image.prompt).toBe("A castle");
    expect(await image.blob.text()).toBe("image");
    expect(JSON.parse(imageMetadata(image))).toMatchObject({
      prompt: "A castle",
      createdAt: 123,
      format: "sidequest-image-v1",
    });
    await deleteImage(id);
    expect(await listImages()).toEqual([]);
  });
  it("keeps unsent/pending jobs across database reopens, and deletes them explicitly", async () => {
    const id = crypto.randomUUID();
    await saveJob({
      id,
      prompt: "A wizard",
      createdAt: 123,
      status: "unknown",
    });
    expect((await listJobs())[0].id).toBe(id);
    await deleteJob(id);
    expect(await listJobs()).toEqual([]);
  });
});
describe("client provider request discipline", () => {
  it("does not retry on network failures or quota errors", async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", fetcher);
    await expect(
      workersAI.generate({ id: "id", prompt: "Castle" }),
    ).rejects.toMatchObject({ code: "unknown" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValue(
      Response.json(
        { error: { code: "quota_exhausted", message: "quota", retryAt: 123 } },
        { status: 429 },
      ),
    );
    await expect(
      workersAI.generate({ id: "id", prompt: "Castle" }),
    ).rejects.toMatchObject({ code: "quota_exhausted", retryAt: 123 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("recovers exclusively through GET, including pending and auth failures", async () => {
    const fetcher = vi.fn(async () =>
      Response.json(
        { error: { code: "pending", message: "Still pending" } },
        { status: 202 },
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(workersAI.recover("a/b")).rejects.toBeInstanceOf(
      ImageRequestError,
    );
    expect(fetcher.mock.calls[0]).toMatchObject([
      "/api/images/a%2Fb",
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
