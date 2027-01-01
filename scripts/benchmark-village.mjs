import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const quick = process.argv.includes("--quick"),
  duration = quick ? 6000 : 180000,
  warmup = quick ? 1000 : 10000;
const root = resolve("artifacts/village-renderer-benchmark");
await mkdir(root, { recursive: true });
await build({
  entryPoints: ["benchmarks/village.ts"],
  bundle: true,
  outdir: root,
  entryNames: "benchmark",
  assetNames: "assets/[name]-[hash]",
  format: "iife",
  platform: "browser",
  loader: { ".png": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
});
await writeFile(
  `${root}/index.html`,
  '<!doctype html><html><body style="margin:0;background:#294b55"><canvas style="display:block;width:390px;height:500px"></canvas><script src="/benchmark.js"></script></body></html>',
);
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const path = resolve(
      root,
      "." + (pathname === "/" ? "/index.html" : pathname),
    );
    if (!path.startsWith(root + "/")) throw new Error("Invalid path");
    const body = await readFile(path);
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "application/javascript",
        ".png": "image/png",
      }[extname(path)] ?? "application/octet-stream",
    );
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : {}),
  args: ["--enable-precise-memory-info"],
});
const report = {
  fixture: "tv-opening-v1",
  quick,
  device:
    "Linux headless Chromium, 390×844 viewport, DPR 1.5; not a physical mobile device",
  browser: browser.version(),
  node: process.version,
  commit: execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim(),
  sourceHashes: {},
  assets: {},
  duration,
  warmup,
  results: {},
  limitations: [
    "No physical iOS/Android measurements",
    "JS heap is not total process/GPU memory",
    "Desktop/headless timings do not certify mobile budgets",
    "Intervals measure rAF-scheduled paint callbacks, not compositor presentation",
    "Three consecutive time segments in one run per renderer; renderer-only camera/selection workload",
    "Journal, expeditions and physical process-memory/teardown budgets remain unmeasured",
  ],
};
for (const file of ["renderer.ts", "scene.ts", "assets/atlas.json"]) {
  const bytes = await readFile(`src/client/village/view/${file}`);
  report.sourceHashes[file] = createHash("sha256").update(bytes).digest("hex");
}
for (const file of ["buildings.png", "terrain.png", "characters.png"]) {
  report.assets[file] = (
    await stat(`src/client/village/view/assets/${file}`)
  ).size;
}
const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? null
  );
};
try {
  for (const kind of ["canvas", "pixi"]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1.5,
    });
    page.on("pageerror", (error) =>
      console.error(`${kind} page error: ${error.message}`),
    );
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(
      () => typeof window.runVillageBenchmark === "function",
    );
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("HeapProfiler.collectGarbage");
    const heap = async () => {
      const { metrics } = await cdp.send("Performance.getMetrics");
      return metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? null;
    };
    const before = await heap();
    console.log(
      `Measuring ${kind}: ${warmup / 1000}s warmup, ${duration / 1000}s samples`,
    );
    const result = await page.evaluate(
      async ({ kind, duration, warmup }) =>
        window.runVillageBenchmark(kind, duration, warmup),
      { kind, duration, warmup },
    );
    const after = await heap();
    await cdp.send("HeapProfiler.collectGarbage");
    const settled = await heap();
    let elapsed = 0,
      index = 0;
    const samples = [[], [], []];
    for (const interval of result.intervals) {
      elapsed += interval;
      index = Math.min(2, Math.floor(elapsed / (duration / 3)));
      samples[index].push(interval);
    }
    report.results[kind] = {
      ...result,
      samples: samples.map((values) => ({
        count: values.length,
        medianPaintHz: 1000 / percentile(values, 0.5),
        p95: percentile(values, 0.95),
        p99: percentile(values, 0.99),
      })),
      drawCostP95: percentile(result.costs, 0.95),
      heap: { before, after, settled },
      intervals: result.intervals,
      costs: result.costs,
    };
    console.log(`${kind}: ${JSON.stringify(report.results[kind].samples)}`);
    await page.close();
  }
  await writeFile(
    `${root}/report${quick ? "-quick" : ""}.json`,
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(`Report: ${root}/report${quick ? "-quick" : ""}.json`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
