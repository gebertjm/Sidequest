import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Precache the exact hashed production assets; never cache /api or external sites.
export default defineConfig({
  plugins: [
    react(),
    {
      name: "sidequest-offline-shell",
      generateBundle(_options, bundle) {
        const assets = Object.keys(bundle).filter(
          (name) => !name.endsWith(".map"),
        );
        const shell = [
          "/",
          "/manifest.webmanifest",
          "/icons/icon.svg",
          "/icons/icon-192.png",
          "/icons/icon-512.png",
          "/icons/apple-touch-icon.png",
          ...assets.map((name) => "/" + name),
        ];
        const template = readFileSync("scripts/sw-template.js", "utf8");
        const hash = createHash("sha256")
          .update(assets.join("|"))
          .update(template)
          .update(readFileSync("index.html"));
        for (const path of shell.filter(
          (path) =>
            path.startsWith("/icons/") || path === "/manifest.webmanifest",
        ))
          hash.update(readFileSync("public" + path));
        const source = template
          .replace("__SHELL_ASSETS__", JSON.stringify(shell))
          .replace(
            "__BUILD_ID__",
            JSON.stringify(hash.digest("hex").slice(0, 24)),
          );
        this.emitFile({ type: "asset", fileName: "sw.js", source });
      },
    },
  ],
});
