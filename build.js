/**
 * Saffha static build.
 * Reads every client config in data/*.json and writes:
 *   dist/<slug>/index.html   — the client page
 *   dist/index.html          — the saffha.com directory page
 * plus everything in public/ copied to dist/.
 * No dependencies — plain Node.
 */
import { readdir, readFile, writeFile, mkdir, rm, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderClientPage, renderIndex } from "./src/template.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(root, "data");
const PUBLIC = path.join(root, "public");
const DIST = path.join(root, "dist");

export async function build() {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });

  const files = (await readdir(DATA)).filter((f) => f.endsWith(".json"));
  const clients = [];
  for (const file of files) {
    const client = JSON.parse(await readFile(path.join(DATA, file), "utf8"));
    if (!client.slug) throw new Error(`${file} is missing a "slug"`);
    clients.push(client);
    const dir = path.join(DIST, client.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), renderClientPage(client));
    console.log(`  ✓ /${client.slug}/  (${client.name})`);
  }

  await writeFile(path.join(DIST, "index.html"), renderIndex(clients));
  console.log("  ✓ /  (Saffha directory)");

  if (existsSync(PUBLIC)) await cp(PUBLIC, DIST, { recursive: true });
  console.log(`Built ${clients.length} client page(s) → dist/`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
