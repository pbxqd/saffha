/**
 * Builds the isolated Beit Nhar 8 visitor package.
 *
 * This command reads only the published configuration. It fails closed when
 * that configuration references test assets, missing files, or a tile
 * generation that does not match the active manifest.
 */
import { build as esbuild } from "esbuild";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateTourConfiguration } from "./src/beit-nhar-8/tour-config.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = path.join(root, "public");
const imageRoot = path.join(sourceRoot, "images", "beit-nhar-8");
const configFile = path.join(sourceRoot, "beit-nhar-8", "tour-config.json");
const outputDirectory = path.join(root, "dist", "beit-nhar-8-publish");
const temporaryDirectory = `${outputDirectory}.tmp-${process.pid}`;
const previousDirectory = `${outputDirectory}.previous-${process.pid}`;
const preferredLevels = [
  { width: 2048, height: 1024, columns: 2, rows: 1, tileCount: 2 },
  { width: 4096, height: 2048, columns: 4, rows: 2, tileCount: 8 },
  { width: 8192, height: 4096, columns: 8, rows: 4, tileCount: 32 },
];

function publicFile(url) {
  if (typeof url !== "string" || !url.startsWith("/images/beit-nhar-8/") ||
      url.includes("\\") || url.split("/").includes("..")) {
    throw new Error(`Unsafe visitor asset path: ${url}`);
  }
  return path.join(imageRoot, ...url.slice("/images/beit-nhar-8/".length).split("/"));
}

async function requireFile(file, label) {
  if (!(await stat(file).catch(() => null))?.isFile()) throw new Error(`Missing ${label}: ${file}`);
}

async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function copyPublicAsset(url) {
  const source = publicFile(url);
  await requireFile(source, "published asset");
  const destination = path.join(temporaryDirectory, "images", "beit-nhar-8",
    ...url.slice("/images/beit-nhar-8/".length).split("/"));
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination);
}

function verifyPublishedGraph(config) {
  const ids = new Set(config.scenes.map((scene) => scene.id));
  if (ids.size !== config.scenes.length) throw new Error("Published scene IDs are not unique");
  const order = config.tourSettings?.filmstrip?.order;
  if (!Array.isArray(order) || order.length !== ids.size ||
      new Set(order).size !== ids.size || order.some((id) => !ids.has(id))) {
    throw new Error("Published filmstrip order does not contain every scene exactly once");
  }
  for (const scene of config.scenes) {
    for (const link of scene.links || []) {
      if (!ids.has(link.nodeId)) throw new Error(`Broken hotspot destination: ${scene.id} → ${link.nodeId}`);
    }
  }
}

async function verifyAndCopyTiles(scene) {
  const manifestFile = publicFile(scene.tiles.manifest);
  await requireFile(manifestFile, `${scene.id} tile manifest`);
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  if (manifest.sceneId !== scene.id || manifest.sourcePath !== scene.panorama ||
      manifest.generationVersion !== scene.tiles.version ||
      manifest.sourceSha256 !== scene.tiles.sourceHash ||
      manifest.preferredTileSize !== 1024 || manifest.totalTileCount !== 42 ||
      JSON.stringify(manifest.levels.map(({ width, height, columns, rows, tileCount }) =>
        ({ width, height, columns, rows, tileCount }))) !== JSON.stringify(preferredLevels)) {
    throw new Error(`Published tile reference for ${scene.id} does not match the active v4 2K/4K/8K manifest`);
  }

  await copyPublicAsset(scene.tiles.manifest);
  await copyPublicAsset(manifest.preview);
  for (const level of manifest.levels) {
    if (level.physicalTileWidth !== 1024 || level.physicalTileHeight !== 1024) {
      throw new Error(`Invalid physical tile size for ${scene.id} level ${level.level}`);
    }
    for (let row = 0; row < level.rows; row += 1) {
      for (let col = 0; col < level.columns; col += 1) {
        await copyPublicAsset(`${manifest.tileBasePath}/level-${level.level}/${col}-${row}.webp`);
      }
    }
  }
}

async function walk(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(file));
    else files.push(file);
  }
  return files.sort();
}

async function verifyIsolation() {
  const forbidden = [
    "?edit=1", "arrow-editor", "BN8_LAN_EDITOR", "/__beit-nhar-8/", ".local-data",
    "localhost", "127.0.0.1", "/Users/", "file://", "scratchpad",
    "saffha:beit-nhar-8:draft-config-v1", "saffha:beit-nhar-8:draft-snapshots-v1",
  ];
  for (const file of await walk(temporaryDirectory)) {
    if (!/\.(?:html|css|js|json|txt|xml|svg)$/i.test(file)) continue;
    const text = await readFile(file, "utf8");
    const match = forbidden.find((value) => text.includes(value));
    if (match) throw new Error(`Visitor isolation failed: ${match} found in ${path.relative(temporaryDirectory, file)}`);
  }
}

export async function publishBeitNhar8() {
  const originalText = await readFile(configFile, "utf8");
  const config = JSON.parse(originalText);
  const validation = validateTourConfiguration(config);
  if (!validation.valid) throw new Error(`Published configuration is invalid: ${validation.errors[0]}`);
  verifyPublishedGraph(config);

  for (const scene of config.scenes) {
    for (const [kind, url] of [["panorama", scene.panorama], ["thumbnail", scene.thumbnail]]) {
      if (url.includes("/test/")) throw new Error(`Published ${scene.id}.${kind} still references a test asset: ${url}`);
    }
  }

  await rm(temporaryDirectory, { recursive: true, force: true });
  try {
    await mkdir(temporaryDirectory, { recursive: true });
    await cp(path.join(sourceRoot, "beit-nhar-8", "index.html"), path.join(temporaryDirectory, "index.html"));
    await writeFile(path.join(temporaryDirectory, "tour-config.json"), originalText);

    await esbuild({
      entryPoints: [path.join(root, "src", "beit-nhar-8", "viewer.js")],
      bundle: true,
      format: "esm",
      splitting: true,
      outdir: temporaryDirectory,
      entryNames: "[name]",
      chunkNames: "chunks/[name]-[hash]",
      define: { __BN8_VISITOR_ONLY__: "true" },
      minifySyntax: true,
      treeShaking: true,
      logLevel: "silent",
    });

    for (const scene of config.scenes) {
      await copyPublicAsset(scene.thumbnail);
      if (scene.tiles) {
        // A tiled scene falls back only to its versioned preview or thumbnail.
        // The approved camera original remains an archive/generation input and
        // is intentionally excluded from ordinary visitor delivery.
        await verifyAndCopyTiles(scene);
      } else {
        // Untiled scenes still use their panorama as the primary visitor asset.
        await copyPublicAsset(scene.panorama);
      }
    }

    await verifyIsolation();
    if (existsSync(previousDirectory)) await rm(previousDirectory, { recursive: true, force: true });
    if (existsSync(outputDirectory)) await rename(outputDirectory, previousDirectory);
    try {
      await rename(temporaryDirectory, outputDirectory);
    } catch (error) {
      if (existsSync(previousDirectory)) await rename(previousDirectory, outputDirectory);
      throw error;
    }
    await rm(previousDirectory, { recursive: true, force: true });

    const files = await walk(outputDirectory);
    const bytes = (await Promise.all(files.map((file) => stat(file)))).reduce((sum, item) => sum + item.size, 0);
    const hash = createHash("sha256");
    for (const file of files) {
      hash.update(path.relative(outputDirectory, file));
      hash.update(await readFile(file));
    }
    return {
      outputDirectory,
      fileCount: files.length,
      bytes,
      contentHash: hash.digest("hex"),
      publishedConfigSha256: await sha256(path.join(outputDirectory, "tour-config.json")),
    };
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  publishBeitNhar8()
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((error) => {
      console.error(`Beit Nhar 8 visitor publish failed: ${error.message}`);
      process.exit(1);
    });
}
