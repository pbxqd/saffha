/**
 * Isolated 512/1024 panorama tile benchmark.
 *
 * The command writes only to an explicit output directory. It never reads or
 * replaces the active tile manifest and never modifies the approved source.
 */
import { cp, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { build as esbuild } from "esbuild";
import sharp from "sharp";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}

const source = path.resolve(args.get("--source") || "");
const output = path.resolve(args.get("--output") || "");
if (!args.get("--source") || !args.get("--output")) {
  throw new Error("Usage: node benchmark-beit-nhar-8-tiles.js --source <panorama> --output <new-directory>");
}
if ((await stat(source).catch(() => null))?.isFile() !== true) {
  throw new Error(`Benchmark source does not exist: ${source}`);
}
if (await stat(output).catch(() => null)) {
  throw new Error(`Benchmark output already exists: ${output}`);
}

const levelWidths = [2048, 4096, 8192];
const quality = 86;

async function walk(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(file));
    else files.push(file);
  }
  return files;
}

async function benchmark(tileSize) {
  const startedAt = performance.now();
  const directory = path.join(output, `${tileSize}`);
  await mkdir(directory, { recursive: true });
  let tileCount = 0;

  for (let level = 0; level < levelWidths.length; level += 1) {
    const width = levelWidths[level];
    const height = width / 2;
    const columns = width / tileSize;
    const rows = height / tileSize;
    const levelDirectory = path.join(directory, `level-${level}`);
    await mkdir(levelDirectory, { recursive: true });
    const resized = await sharp(source, {
      failOn: "error",
      limitInputPixels: 268402689,
    }).resize(width, height, { fit: "fill", withoutEnlargement: true }).toBuffer();
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        await sharp(resized)
          .extract({
            left: col * tileSize,
            top: row * tileSize,
            width: tileSize,
            height: tileSize,
          })
          .webp({ quality })
          .toFile(path.join(levelDirectory, `${col}-${row}.webp`));
        tileCount += 1;
      }
    }
  }

  const files = await walk(directory);
  const sizes = await Promise.all(files.map(async (file) => (await stat(file)).size));
  const decodeStartedAt = performance.now();
  for (const file of files) await sharp(file).raw().toBuffer();
  const decodeMs = performance.now() - decodeStartedAt;
  const totalBytes = sizes.reduce((sum, size) => sum + size, 0);

  return {
    tileSize,
    tileCount,
    totalBytes,
    averageTileBytes: Math.round(totalBytes / tileCount),
    generationMs: Math.round(performance.now() - startedAt),
    aggregateDecodeMs: Math.round(decodeMs),
    averageDecodeMs: Number((decodeMs / tileCount).toFixed(2)),
    rawBytesPerDecodedTile: tileSize * tileSize * 3,
    estimatedHttp2HeaderBytes: tileCount * 200,
  };
}

async function createBrowserHarness(tileSize) {
  const directory = path.join(output, `browser-${tileSize}`);
  await mkdir(directory, { recursive: true });
  await cp(path.join(output, `${tileSize}`), path.join(directory, "tiles"), {
    recursive: true,
  });
  await cp(
    "public/images/beit-nhar-8/tiles/scene-1/v-4/preview.webp",
    path.join(directory, "preview.webp")
  );
  const levels = levelWidths.map((width) => ({
    width,
    cols: width / tileSize,
    rows: width / 2 / tileSize,
  }));
  await esbuild({
    stdin: {
      contents: `
        import { Viewer } from "@photo-sphere-viewer/core";
        import { EquirectangularTilesAdapter } from "@photo-sphere-viewer/equirectangular-tiles-adapter";
        import "@photo-sphere-viewer/core/index.css";
        const levels = ${JSON.stringify(levels)};
        new Viewer({
          container: document.querySelector("#viewer"),
          adapter: EquirectangularTilesAdapter,
          panorama: {
            baseUrl: new URL("./preview.webp", import.meta.url).href,
            levels,
            tileUrl: (col, row, level) =>
              new URL(\`./tiles/level-\${level}/\${col}-\${row}.webp\`, import.meta.url).href,
          },
          defaultYaw: "63.56deg",
          defaultPitch: "10.22deg",
          defaultZoomLvl: 100,
          navbar: false,
        });
      `,
      loader: "js",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    outfile: path.join(directory, "viewer.js"),
    logLevel: "silent",
  });
  await writeFile(path.join(directory, "index.html"), `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="./viewer.css"><style>html,body,#viewer{width:100%;height:100%;margin:0}</style>
</head><body><div id="viewer"></div><script type="module" src="./viewer.js"></script></body></html>
`);
}

await mkdir(output, { recursive: false });
const results = [await benchmark(1024), await benchmark(512)];
await createBrowserHarness(1024);
await createBrowserHarness(512);
const summary = {
  source,
  levels: levelWidths.map((width) => ({ width, height: width / 2 })),
  format: "WebP",
  quality,
  results,
};
await writeFile(path.join(output, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
