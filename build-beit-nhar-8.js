/**
 * Beit Nhar 8 source bundle.
 *
 * Compiles the editor/viewer source under src/beit-nhar-8/ into the generated
 * browser assets under public/beit-nhar-8/. This is the step that `npm run build`
 * previously skipped, which allowed source and generated public assets to drift.
 *
 * Entry points:
 *   src/beit-nhar-8/viewer.js       -> public/beit-nhar-8/viewer.js  (+ viewer.css
 *                                      from its bundled CSS imports, + a shared
 *                                      chunk and the dynamically-imported editor
 *                                      chunk under chunks/)
 *   src/beit-nhar-8/arrow-editor.css -> public/beit-nhar-8/arrow-editor.css
 *                                      (loaded at runtime by the editor via a
 *                                      <link>, so it is a standalone CSS entry,
 *                                      not a JS-imported stylesheet)
 *
 * Output format matches the existing generated bundle: unminified ESM with code
 * splitting, hashed chunk names under chunks/, default (ascii) charset.
 *
 * Generated chunk names are content-hashed and therefore change when source
 * changes. After a successful build, hashed chunks in public/beit-nhar-8/chunks/
 * that the current build did not produce are obsolete and removed. Only files
 * inside that generated chunks directory are ever deleted; panoramas, thumbnails,
 * tiles, manifests, tour-config.json, and local drafts are never touched.
 */
import { build as esbuild } from "esbuild";
import { readdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(root, "src", "beit-nhar-8");
const OUT = path.join(root, "public", "beit-nhar-8");
const CHUNKS = path.join(OUT, "chunks");

export async function buildBeitNhar8() {
  const result = await esbuild({
    entryPoints: [
      path.join(SRC, "viewer.js"),
      path.join(SRC, "arrow-editor.css"),
    ],
    bundle: true,
    format: "esm",
    splitting: true,
    outdir: OUT,
    entryNames: "[name]",
    chunkNames: "chunks/[name]-[hash]",
    define: { __BN8_VISITOR_ONLY__: "false" },
    metafile: true,
    write: true,
    logLevel: "silent",
  });

  // Basenames of every file this build wrote into the chunks directory. Hash
  // names are unique, so basename identity is enough to tell current from stale.
  const producedChunks = new Set(
    Object.keys(result.metafile.outputs)
      .filter((output) => output.split(path.sep).includes("chunks"))
      .map((output) => path.basename(output)),
  );

  const removed = [];
  if (existsSync(CHUNKS)) {
    for (const name of await readdir(CHUNKS)) {
      if (!producedChunks.has(name)) {
        await rm(path.join(CHUNKS, name));
        removed.push(name);
      }
    }
  }

  const outputs = Object.keys(result.metafile.outputs)
    .map((output) => path.relative(root, path.resolve(root, output)))
    .sort();
  return { outputs, removed };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildBeitNhar8()
    .then(({ outputs, removed }) => {
      for (const output of outputs) console.log(`  ✓ ${output}`);
      if (removed.length) console.log(`  ↳ removed ${removed.length} obsolete chunk(s)`);
      console.log("Compiled Beit Nhar 8 → public/beit-nhar-8/");
    })
    .catch((err) => {
      console.error("Beit Nhar 8 build failed:");
      console.error(err.message || err);
      process.exit(1);
    });
}
