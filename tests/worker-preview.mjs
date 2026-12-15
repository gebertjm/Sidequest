import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

// Use Wrangler's locked local emulator without any Cloudflare bindings.
const worker = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: ".worker-build/worker.js",
    compatibilityDate: "2026-11-01",
    host: "127.0.0.1",
    port: 0,
    assets: {
      directory: "dist",
      binding: "ASSETS",
      routerConfig: {
        invoke_user_worker_ahead_of_assets: true,
        has_user_worker: true,
      },
      assetConfig: { not_found_handling: "single-page-application" },
    },
  }),
);

try {
  const { origin } = await worker.ready;
  const preview = (pathname, method = "GET") =>
    fetch(origin + pathname, { method, signal: AbortSignal.timeout(10_000) });
  const shell = await preview("/");
  assert.equal(shell.status, 200);
  assert.equal(shell.headers.get("x-content-type-options"), "nosniff");
  assert.match(
    shell.headers.get("content-security-policy"),
    /default-src 'self'/,
  );
  assert.match(await shell.text(), /<div id="root"><\/div>/);

  const sw = await preview("/sw.js");
  assert.equal(sw.status, 200);
  assert.match(sw.headers.get("content-type"), /javascript/);
  assert.equal(sw.headers.get("cache-control"), "no-cache");

  const deepLink = await preview("/a-deep-link");
  assert.equal(deepLink.status, 200);
  assert.match(await deepLink.text(), /<div id="root"><\/div>/);

  for (const [pathname, method] of [
    ["/api/images", "POST"],
    ["/api/images/ada6bdc7-3c70-4f75-91e6-c23097c3df67", "GET"],
  ]) {
    const response = await preview(pathname, method);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).error.code, "not_configured");
  }

  const unknown = await preview("/api/unknown");
  assert.equal(unknown.status, 404);
  assert.equal(unknown.headers.get("cache-control"), "no-store");
  assert.equal((await unknown.json()).error.code, "not_found");

  console.log(
    "PASS: the compiled Worker serves the PWA and fails closed without API bindings; unknown API paths do not serve the app shell.",
  );
} finally {
  await worker.dispose();
}
