/**
 * Saffha dev server: builds once, rebuilds on change, serves dist/.
 * No dependencies — plain Node. Run with `npm run dev`.
 */
import http from "node:http";
import { watch, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(root, "dist");
const PORT = process.env.PORT || 4173;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain",
};

await build();

let timer;
for (const dir of ["data", "src", "public"]) {
  const full = path.join(root, dir);
  if (!existsSync(full)) continue;
  watch(full, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      console.log("\nChange detected — rebuilding…");
      try {
        await build();
      } catch (err) {
        console.error(err.message);
      }
    }, 100);
  });
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
      if (!file.startsWith(DIST)) throw new Error("forbidden");
      if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
      let body;
      try {
        body = await readFile(file);
      } catch {
        body = await readFile(file + "/index.html"); // /slug -> /slug/index.html
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || MIME[".html"] });
      res.end(body);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    }
  })
  .listen(PORT,"0.0.0.0", () => {
    console.log(`\nSaffha dev server → http://localhost:${PORT}`);
    console.log(`Al Reem Chalet    → http://localhost:${PORT}/al-reem-chalet/\n`);
  });
