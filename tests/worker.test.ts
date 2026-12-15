import { describe, expect, it, vi } from "vitest";
import worker from "../src/worker";

describe("Workers deployment adapter", () => {
  const request = (path: string, method = "GET") =>
    new Request("https://example.test" + path, { method });
  const environment = () => {
    const assets = vi.fn(async () => new Response("static asset"));
    return { assets, env: { ASSETS: { fetch: assets } as unknown as Fetcher } };
  };
  it("serves the app and service worker through the static asset binding", async () => {
    const { assets, env } = environment();
    for (const path of ["/", "/sw.js", "/assets/app.js"]) {
      const input = request(path);
      expect(await (await worker.fetch(input, env)).text()).toBe(
        "static asset",
      );
      expect(assets).toHaveBeenLastCalledWith(input);
    }
  });
  it("routes generation and recovery into the existing fail-closed API, never assets", async () => {
    const { assets, env } = environment();
    for (const [path, method] of [
      ["/api/images", "POST"],
      ["/api/images/", "POST"],
      ["/api/images/ada6bdc7-3c70-4f75-91e6-c23097c3df67", "GET"],
    ]) {
      const response = await worker.fetch(request(path, method), env);
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect((await response.json()).error.code).toBe("not_configured");
    }
    expect(assets).not.toHaveBeenCalled();
  });
  it("rejects unknown API routes and invalid encoding instead of returning the SPA", async () => {
    const { assets, env } = environment();
    for (const path of ["/api", "/api/unknown", "/api/images/a/b"]) {
      const response = await worker.fetch(request(path), env);
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("not_found");
    }
    const malformed = await worker.fetch(request("/api/images/%zz"), env);
    expect(malformed.status).toBe(400);
    expect((await malformed.json()).error.code).toBe("invalid_request");
    expect(assets).not.toHaveBeenCalled();
  });
});
