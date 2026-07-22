/**
 * Saffha dev server: builds once, rebuilds on change, serves dist/.
 * No dependencies — plain Node. Run with `npm run dev`.
 */
import http from "node:http";
import { watch, existsSync } from "node:fs";
import { readFile, readdir, mkdir, rename, rm, stat, writeFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build.js";
import { analyzeTourConfiguration, validateTourConfiguration } from "./src/beit-nhar-8/tour-config.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(root, "dist");
const PORT = process.env.PORT || 4173;
const BEIT_NHAR_8_CONFIG = path.join(root, "public", "beit-nhar-8", "tour-config.json");
const BEIT_NHAR_8_DRAFT = path.join(root, ".local-data", "beit-nhar-8-draft.json");
const BEIT_NHAR_8_IMAGE_ROOT = path.join(root, "public", "images", "beit-nhar-8");
const BEIT_NHAR_8_SOURCE_IMAGES = path.join(BEIT_NHAR_8_IMAGE_ROOT, "panoramas");
const BEIT_NHAR_8_THUMBNAILS = path.join(BEIT_NHAR_8_IMAGE_ROOT, "thumbnails");
const BEIT_NHAR_8_TILES = path.join(BEIT_NHAR_8_IMAGE_ROOT, "tiles");
const TILE_SIZE = 1024;
const TILE_PROCESSING_VERSION = 1;
const tileJobs = new Set();
const MAX_PUBLISH_BYTES = 1024 * 1024;
const MAX_IMAGE_UPLOAD_BYTES = 120 * 1024 * 1024;
const execFileAsync = promisify(execFile);
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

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

const isLoopback = (address = "") =>
  address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";

async function readJsonBody(req, maxBytes = MAX_PUBLISH_BYTES) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("Payload too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function assertLocalEditorRequest(req, res) {
  if (!isLoopback(req.socket.remoteAddress)) {
    jsonResponse(res, 403, { ok: false, error: "Local editor only" });
    return false;
  }
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    if (!["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(new URL(origin).hostname)) {
      throw new Error();
    }
  } catch {
    jsonResponse(res, 403, { ok: false, error: "Local editor origin required" });
    return false;
  }
  return true;
}

const toPublicImageUrl = (file) =>
  `/images/beit-nhar-8/${path.relative(BEIT_NHAR_8_IMAGE_ROOT, file).split(path.sep).join("/")}`;

function resolveImageUrl(url) {
  const prefix = "/images/beit-nhar-8/";
  if (typeof url !== "string" || !url.startsWith(prefix)) throw new Error("Invalid image path");
  const relative = decodeURIComponent(url.slice(prefix.length));
  const resolved = path.resolve(BEIT_NHAR_8_IMAGE_ROOT, relative);
  if (!resolved.startsWith(`${BEIT_NHAR_8_IMAGE_ROOT}${path.sep}`)) throw new Error("Invalid image path");
  return resolved;
}

function thumbnailFileFor(sourceFile) {
  const relative = path.relative(BEIT_NHAR_8_IMAGE_ROOT, sourceFile);
  const parts = relative.split(path.sep);
  if (parts[0] === "test") return path.join(BEIT_NHAR_8_IMAGE_ROOT, "test", "thumbnails", `${path.parse(sourceFile).name}.jpg`);
  return path.join(BEIT_NHAR_8_THUMBNAILS, `${path.parse(sourceFile).name}.jpg`);
}

async function imageMetadata(file) {
  const { stdout } = await execFileAsync("/usr/bin/sips", ["-g", "pixelWidth", "-g", "pixelHeight", file]);
  const width = Number(stdout.match(/pixelWidth:\s*(\d+)/)?.[1]);
  const height = Number(stdout.match(/pixelHeight:\s*(\d+)/)?.[1]);
  if (!width || !height) throw new Error("Corrupt or unreadable image");
  return { width, height, equirectangular: Math.abs(width / height - 2) <= 0.08 };
}

const validSceneId = (id) => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
const tileDirectory = (sceneId) => {
  if (!validSceneId(sceneId)) throw new Error("Invalid scene ID");
  return path.join(BEIT_NHAR_8_TILES, sceneId);
};

async function sourceDigest(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

function tileLevels(width, height) {
  const levels = [];
  let levelWidth = Math.min(2048, width);
  while (true) {
    const levelHeight = Math.round(levelWidth / 2);
    const columns = 2 ** Math.max(1, Math.ceil(Math.log2(levelWidth / TILE_SIZE)));
    const rows = columns / 2;
    levels.push({ level: levels.length, width: levelWidth, height: levelHeight, columns, rows });
    if (levelWidth === width) break;
    levelWidth = Math.min(width, levelWidth * 2);
  }
  return levels;
}

async function inspectTileSet(sceneId, panorama) {
  const directory = tileDirectory(sceneId);
  const manifestFile = path.join(directory, "manifest.json");
  const sourceFile = resolveImageUrl(panorama);
  const source = await stat(sourceFile).catch(() => null);
  if (!source?.isFile()) return { status: "original-missing", sceneId };
  let metadata;
  try { metadata = await imageMetadata(sourceFile); } catch (error) {
    return { status: "original-invalid", sceneId, error: error.message };
  }
  if (!metadata.equirectangular) return { status: "original-invalid", sceneId, error: "Panorama must have a 2:1 aspect ratio" };
  let manifest;
  try { manifest = JSON.parse(await readFile(manifestFile, "utf8")); } catch {
    return { status: "missing", sceneId, sourceWidth: metadata.width, sourceHeight: metadata.height };
  }
  const invalid = manifest.sceneId !== sceneId || manifest.sourcePath !== panorama ||
    manifest.tileSize !== TILE_SIZE || !Array.isArray(manifest.levels) || !manifest.levels.length ||
    !validSceneId(sceneId) || !String(manifest.tileBasePath || "").startsWith(`/images/beit-nhar-8/tiles/${sceneId}/`);
  if (invalid) return { status: "incomplete", sceneId, manifest, error: "Invalid tile manifest" };
  for (const level of manifest.levels) {
    if (!Number.isInteger(level.columns) || !Number.isInteger(level.rows) || level.columns < 2 || level.rows < 1 ||
        (level.columns & (level.columns - 1)) || (level.rows & (level.rows - 1))) {
      return { status: "incomplete", sceneId, manifest, error: "Invalid tile dimensions" };
    }
    for (let row = 0; row < level.rows; row += 1) for (let col = 0; col < level.columns; col += 1) {
      try { await access(path.join(directory, `v-${manifest.version}`, `level-${level.level}`, `${col}-${row}.webp`)); }
      catch { return { status: "incomplete", sceneId, manifest, error: `Missing tile level-${level.level}/${col}-${row}.webp` }; }
    }
  }
  const hash = await sourceDigest(sourceFile);
  const outdated = manifest.processingVersion !== TILE_PROCESSING_VERSION || manifest.sourceHash !== hash ||
    manifest.sourceWidth !== metadata.width || manifest.sourceHeight !== metadata.height;
  return { status: outdated ? "outdated" : "ready", sceneId, manifest };
}

async function generateTileSet(sceneId, panorama) {
  if (tileJobs.has(sceneId)) throw new Error("Tile processing is already running for this scene");
  tileJobs.add(sceneId);
  const finalDirectory = tileDirectory(sceneId);
  const sourceFile = resolveImageUrl(panorama);
  const tempDirectory = path.join(BEIT_NHAR_8_TILES, `.${sceneId}-${process.pid}-${Date.now()}`);
  try {
    if (!IMAGE_EXTENSIONS.has(path.extname(sourceFile).toLowerCase())) throw new Error("Unsupported panorama format");
    const metadata = await sharp(sourceFile, { failOn: "error", limitInputPixels: 268402689 }).metadata();
    if (!metadata.width || !metadata.height) throw new Error("Corrupt or unreadable panorama");
    if (Math.abs(metadata.width / metadata.height - 2) > 0.01) throw new Error("Panorama must be a readable 2:1 equirectangular image");
    const previous = await inspectTileSet(sceneId, panorama).catch(() => null);
    const version = Math.max(0, Number(previous?.manifest?.version) || 0) + 1;
    const versionDirectory = path.join(tempDirectory, `v-${version}`);
    await mkdir(versionDirectory, { recursive: true });
    const previewWidth = Math.min(1024, metadata.width);
    await sharp(sourceFile).resize(previewWidth, Math.round(previewWidth / 2), { fit: "fill", withoutEnlargement: true })
      .webp({ quality: 72 }).toFile(path.join(versionDirectory, "preview.webp"));
    const levels = tileLevels(metadata.width, metadata.height);
    for (const level of levels) {
      const levelDirectory = path.join(versionDirectory, `level-${level.level}`);
      await mkdir(levelDirectory, { recursive: true });
      const resized = await sharp(sourceFile).resize(level.width, level.height, { fit: "fill", withoutEnlargement: true }).toBuffer();
      const tileWidth = level.width / level.columns;
      const tileHeight = level.height / level.rows;
      for (let row = 0; row < level.rows; row += 1) for (let col = 0; col < level.columns; col += 1) {
        const left = Math.round(col * tileWidth), top = Math.round(row * tileHeight);
        const right = Math.round((col + 1) * tileWidth), bottom = Math.round((row + 1) * tileHeight);
        await sharp(resized).extract({ left, top, width: right - left, height: bottom - top })
          .webp({ quality: 86 }).toFile(path.join(levelDirectory, `${col}-${row}.webp`));
      }
    }
    const tileBasePath = `/images/beit-nhar-8/tiles/${sceneId}/v-${version}`;
    const manifest = {
      sceneId, sourcePath: panorama, sourceWidth: metadata.width, sourceHeight: metadata.height,
      sourceHash: await sourceDigest(sourceFile), tileSize: TILE_SIZE, levels,
      preview: `${tileBasePath}/preview.webp`, tileBasePath,
      generatedAt: new Date().toISOString(), version, processingVersion: TILE_PROCESSING_VERSION,
    };
    await writeFile(path.join(tempDirectory, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
    const backup = `${finalDirectory}.previous-${process.pid}-${Date.now()}`;
    if (existsSync(finalDirectory)) await rename(finalDirectory, backup);
    try { await rename(tempDirectory, finalDirectory); }
    catch (error) { if (existsSync(backup)) await rename(backup, finalDirectory); throw error; }
    await rm(backup, { recursive: true, force: true }).catch(() => {});
    return manifest;
  } finally {
    tileJobs.delete(sceneId);
    await rm(tempDirectory, { recursive: true, force: true });
  }
}

async function ensureThumbnail(sourceFile) {
  const thumbnailFile = thumbnailFileFor(sourceFile);
  await mkdir(path.dirname(thumbnailFile), { recursive: true });
  const temp = path.join(path.dirname(thumbnailFile), `.${path.basename(thumbnailFile)}.${process.pid}.${Date.now()}.jpg`);
  try {
    await execFileAsync("/usr/bin/sips", ["-s", "format", "jpeg", "-Z", "320", sourceFile, "--out", temp]);
    await rename(temp, thumbnailFile);
  } catch (error) {
    await rm(temp, { force: true });
    throw new Error(`Thumbnail processing failed: ${error.message}`);
  }
  return thumbnailFile;
}

async function writeGeneratedThumbnail(sceneId, data) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(sceneId)) throw new Error("Invalid scene ID");
  await mkdir(BEIT_NHAR_8_THUMBNAILS, { recursive: true });
  const target = path.join(BEIT_NHAR_8_THUMBNAILS, `${sceneId}.jpg`);
  const temp = path.join(BEIT_NHAR_8_THUMBNAILS, `.${sceneId}.${process.pid}.${Date.now()}.jpg`);
  try {
    await writeFile(temp, data, { flag: "wx" });
    const metadata = await imageMetadata(temp);
    if (metadata.width !== 320 || metadata.height !== 160) throw new Error("Thumbnail must be exactly 320×160");
    await rename(temp, target);
    return target;
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

async function walkImages(directory) {
  if (!existsSync(directory)) return [];
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "thumbnails" || entry.name === "tiles") continue;
      found.push(...await walkImages(file));
    } else if (entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      found.push(file);
    }
  }
  return found;
}

async function describeImage(file) {
  const thumbnailFile = thumbnailFileFor(file);
  try {
    const [metadata, fileStats] = await Promise.all([imageMetadata(file), stat(file)]);
    return {
      url: toPublicImageUrl(file),
      name: path.basename(file),
      thumbnail: toPublicImageUrl(thumbnailFile),
      hasThumbnail: existsSync(thumbnailFile),
      ...metadata,
      size: fileStats.size,
      modifiedAt: fileStats.mtime.toISOString(),
      valid: true,
    };
  } catch (error) {
    const fileStats = await stat(file).catch(() => null);
    return { url: toPublicImageUrl(file), name: path.basename(file), size: fileStats?.size, modifiedAt: fileStats?.mtime?.toISOString(), valid: false, error: error.message };
  }
}

async function scanBeitNhar8Images() {
  await mkdir(BEIT_NHAR_8_SOURCE_IMAGES, { recursive: true });
  await mkdir(BEIT_NHAR_8_THUMBNAILS, { recursive: true });
  const files = await walkImages(BEIT_NHAR_8_IMAGE_ROOT);
  return Promise.all(files.map(describeImage));
}

async function scanBeitNhar8ThumbnailUrls() {
  const urls = [];
  const walk = async (directory) => {
    if (!existsSync(directory)) return;
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) urls.push(toPublicImageUrl(file));
    }
  };
  await walk(BEIT_NHAR_8_THUMBNAILS);
  const testThumbnails = path.join(BEIT_NHAR_8_IMAGE_ROOT, "test", "thumbnails");
  await walk(testThumbnails);
  return urls;
}

function safeUploadBase(filename) {
  const stem = path.parse(String(filename || "image").normalize("NFKC")).name
    .replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^[._-]+|[._-]+$/g, "").slice(0, 80);
  return stem || "panorama";
}

async function uniqueUploadFile(filename, extension) {
  const base = safeUploadBase(filename);
  for (let suffix = 0; suffix < 10000; suffix += 1) {
    const candidate = path.join(BEIT_NHAR_8_SOURCE_IMAGES, `${base}${suffix ? `-${suffix + 1}` : ""}${extension}`);
    if (!existsSync(candidate)) return candidate;
  }
  throw new Error("Could not allocate a unique filename");
}

async function validatePublishedAssets(config) {
  const missing = [];
  for (const scene of config.scenes) {
    for (const [label, url] of [["panorama", scene.panorama], ["thumbnail", scene.thumbnail]]) {
      try {
        const file = resolveImageUrl(url);
        if (!(await stat(file).catch(() => null))?.isFile()) missing.push(`${scene.id}.${label}: ${url}`);
      } catch {
        missing.push(`${scene.id}.${label}: invalid path`);
      }
    }
    if (scene.tiles?.required) {
      const tiles = await inspectTileSet(scene.id, scene.panorama);
      if (tiles.status !== "ready") missing.push(`${scene.id}.tiles: ${tiles.status}`);
    }
  }
  return missing;
}

async function manageBeitNhar8Tiles(req, res, action) {
  if (!assertLocalEditorRequest(req, res)) return;
  try {
    const body = req.method === "POST" ? await readJsonBody(req) : {};
    if (action === "status" && req.method === "POST") {
      const scenes = Array.isArray(body.scenes) ? body.scenes : [];
      jsonResponse(res, 200, { ok: true, tiles: await Promise.all(scenes.map((scene) => inspectTileSet(scene.id, scene.panorama))) });
      return;
    }
    if (req.method !== "POST") return jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
    if (action === "generate") {
      const manifest = await generateTileSet(body.sceneId, body.panorama);
      await queueBuild();
      jsonResponse(res, 200, { ok: true, manifest });
      return;
    }
    if (action === "generate-all") {
      if (tileJobs.has("*")) throw new Error("Bulk tile processing is already running");
      tileJobs.add("*");
      const results = [];
      try {
        for (const scene of Array.isArray(body.scenes) ? body.scenes : []) {
          const state = await inspectTileSet(scene.id, scene.panorama);
          if (state.status === "ready") { results.push({ sceneId: scene.id, ok: true, skipped: true, manifest: state.manifest }); continue; }
          try { results.push({ sceneId: scene.id, ok: true, manifest: await generateTileSet(scene.id, scene.panorama) }); }
          catch (error) { results.push({ sceneId: scene.id, ok: false, error: error.message }); }
        }
      } finally { tileJobs.delete("*"); }
      await queueBuild();
      jsonResponse(res, 200, { ok: true, results });
      return;
    }
    if (action === "delete") {
      await rm(tileDirectory(body.sceneId), { recursive: true, force: true });
      await queueBuild();
      jsonResponse(res, 200, { ok: true });
      return;
    }
    jsonResponse(res, 404, { ok: false, error: "Unknown tile action" });
  } catch (error) {
    jsonResponse(res, 400, { ok: false, error: error.message });
  }
}

async function manageBeitNhar8Images(req, res, action) {
  if (!assertLocalEditorRequest(req, res)) return;
  try {
    if (action === "scan" && req.method === "GET") {
      jsonResponse(res, 200, {
        ok: true,
        sourceDirectory: "public/images/beit-nhar-8/panoramas",
        images: await scanBeitNhar8Images(),
        thumbnailUrls: await scanBeitNhar8ThumbnailUrls(),
      });
      return;
    }
    if (req.method !== "POST") {
      jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
      return;
    }
    const body = await readJsonBody(req, MAX_IMAGE_UPLOAD_BYTES);
    if (action === "upload") {
      if (!Array.isArray(body.files) || !body.files.length || body.files.length > 20) throw new Error("Select 1–20 images");
      const results = [];
      for (const upload of body.files) {
        const extension = path.extname(String(upload.name || "")).toLowerCase();
        if (!IMAGE_EXTENSIONS.has(extension)) throw new Error(`${upload.name}: unsupported format`);
        const data = Buffer.from(String(upload.base64 || ""), "base64");
        if (!data.length || data.length > 80 * 1024 * 1024) throw new Error(`${upload.name}: invalid size`);
        const file = await uniqueUploadFile(upload.name, extension === ".jpeg" ? ".jpg" : extension);
        await atomicWrite(file, data);
        try {
          const metadata = await imageMetadata(file);
          const thumbnail = await ensureThumbnail(file);
          results.push({ ...(await describeImage(file)), thumbnail: toPublicImageUrl(thumbnail), warning: metadata.equirectangular ? null : "Image is not close to a 2:1 equirectangular ratio" });
        } catch (error) {
          await rm(file, { force: true });
          throw new Error(`${upload.name}: ${error.message}`);
        }
      }
      jsonResponse(res, 200, { ok: true, images: results });
      return;
    }
    if (action === "thumbnail") {
      const source = resolveImageUrl(body.panorama);
      if (!(await stat(source).catch(() => null))?.isFile()) throw new Error("Panorama source is missing");
      const view = body.thumbnailView;
      if (!view || !Number.isFinite(view.yaw) || !Number.isFinite(view.pitch) ||
          !Number.isFinite(view.zoom) || Math.abs(view.pitch) > Math.PI / 2 || view.zoom < 0 || view.zoom > 100) {
        throw new Error("Invalid thumbnailView");
      }
      const match = String(body.jpeg || "").match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw new Error("Expected a JPEG data URL");
      const data = Buffer.from(match[1], "base64");
      if (data.length < 100 || data.length > 2 * 1024 * 1024 || data[0] !== 0xff || data[1] !== 0xd8) {
        throw new Error("Invalid generated thumbnail");
      }
      const thumbnail = await writeGeneratedThumbnail(body.sceneId, data);
      jsonResponse(res, 200, { ok: true, thumbnail: toPublicImageUrl(thumbnail) });
      return;
    }
    const file = resolveImageUrl(body.url);
    if (!file.startsWith(`${BEIT_NHAR_8_IMAGE_ROOT}${path.sep}`) || !IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase())) throw new Error("Invalid image path");
    if (action === "process") {
      await imageMetadata(file);
      await ensureThumbnail(file);
      jsonResponse(res, 200, { ok: true, image: await describeImage(file) });
      return;
    }
    if (action === "delete") {
      const published = JSON.parse(await readFile(BEIT_NHAR_8_CONFIG, "utf8"));
      if (published.scenes.some((scene) => scene.panorama === body.url || scene.thumbnail === body.url)) {
        jsonResponse(res, 409, { ok: false, error: "Image is referenced by the published tour" });
        return;
      }
      const thumbnail = thumbnailFileFor(file);
      await rm(file);
      await rm(thumbnail, { force: true });
      jsonResponse(res, 200, { ok: true });
      return;
    }
    jsonResponse(res, 404, { ok: false, error: "Unknown image action" });
  } catch (error) {
    jsonResponse(res, 400, { ok: false, error: error.message });
  }
}

async function atomicWrite(file, contents) {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp-${process.pid}-${Date.now()}`;
  try {
    await writeFile(temp, contents, { encoding: "utf8", flag: "wx" });
    await rename(temp, file);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

function jsonResponse(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

async function publishBeitNhar8(req, res) {
  if (req.method !== "POST") {
    jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  if (!isLoopback(req.socket.remoteAddress)) {
    jsonResponse(res, 403, { ok: false, error: "Local publishing only" });
    return;
  }
  if (!req.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    jsonResponse(res, 415, { ok: false, error: "Expected application/json" });
    return;
  }
  const origin = req.headers.origin;
  if (origin) {
    let originHost;
    try {
      originHost = new URL(origin).hostname;
    } catch {
      jsonResponse(res, 403, { ok: false, error: "Invalid origin" });
      return;
    }
    if (!["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(originHost)) {
      jsonResponse(res, 403, { ok: false, error: "Local editor origin required" });
      return;
    }
  }

  try {
    const config = await readJsonBody(req);
    const validation = analyzeTourConfiguration(config, {
      assets: await scanBeitNhar8Images(),
      thumbnailUrls: await scanBeitNhar8ThumbnailUrls(),
    });
    if (!validation.valid) {
      jsonResponse(res, 422, {
        ok: false,
        error: "Configuration validation failed",
        details: validation.errors,
        validation,
      });
      return;
    }
    const missingAssets = await validatePublishedAssets(config);
    if (missingAssets.length) {
      jsonResponse(res, 422, {
        ok: false,
        error: "Required scene assets are missing",
        details: missingAssets,
        validation,
      });
      return;
    }
    const contents = `${JSON.stringify(config, null, 2)}\n`;
    const previousPublic = await readFile(BEIT_NHAR_8_CONFIG, "utf8");
    if (previousPublic === contents) {
      jsonResponse(res, 200, {
        ok: true,
        unchanged: true,
        path: "public/beit-nhar-8/tour-config.json",
        validation,
      });
      return;
    }
    try {
      await atomicWrite(BEIT_NHAR_8_CONFIG, contents);
      // The source JSON is the only publish target. dist/ is always derived by
      // the regular static build, just as it will be during deployment.
      await queueBuild();
    } catch (error) {
      await atomicWrite(BEIT_NHAR_8_CONFIG, previousPublic).catch(() => {});
      await queueBuild().catch(() => {});
      throw error;
    }
    jsonResponse(res, 200, {
      ok: true,
      path: "public/beit-nhar-8/tour-config.json",
    });
  } catch (error) {
    jsonResponse(res, 400, { ok: false, error: error.message });
  }
}

async function saveBeitNhar8Draft(req, res) {
  if (req.method !== "POST") return jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
  if (!assertLocalEditorRequest(req, res)) return;
  if (!req.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    return jsonResponse(res, 415, { ok: false, error: "Expected application/json" });
  }
  try {
    const config = await readJsonBody(req);
    const validation = validateTourConfiguration(config);
    if (!validation.valid) {
      return jsonResponse(res, 422, { ok: false, error: validation.errors[0], details: validation.errors });
    }
    await atomicWrite(BEIT_NHAR_8_DRAFT, `${JSON.stringify(config, null, 2)}\n`);
    jsonResponse(res, 200, { ok: true });
  } catch (error) {
    jsonResponse(res, error instanceof SyntaxError ? 400 : 500, { ok: false, error: error.message });
  }
}

let timer;
let buildQueue = Promise.resolve();

function queueBuild({ announce = false } = {}) {
  const run = async () => {
    if (announce) {
      console.log("\nChange detected — rebuilding…");
    }
    await build();
  };
  const requestedBuild = buildQueue.then(run, run);
  buildQueue = requestedBuild.catch(() => {});
  return requestedBuild;
}

async function rebuildSafely() {
  try {
    await queueBuild({ announce: true });
  } catch (err) {
    console.error(err.message);
  }
}

for (const dir of ["data", "src", "public"]) {
  const full = path.join(root, dir);
  if (!existsSync(full)) continue;
  watch(full, { recursive: true }, (_event, filename) => {
    if (dir === "public" && String(filename || "").split(path.sep).join("/").startsWith("images/beit-nhar-8/tiles/")) return;
    clearTimeout(timer);
    timer = setTimeout(rebuildSafely, 100);
  });
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname === "/beit-nhar-8") {
        res.writeHead(301, { Location: `/beit-nhar-8/${url.search}` });
        res.end();
        return;
      }
      if (url.pathname === "/__beit-nhar-8/publish") {
        await publishBeitNhar8(req, res);
        return;
      }
      if (url.pathname === "/__beit-nhar-8/draft") {
        await saveBeitNhar8Draft(req, res);
        return;
      }
      const imageAction = url.pathname.match(/^\/__beit-nhar-8\/images\/(scan|upload|process|delete|thumbnail)$/)?.[1];
      if (imageAction) {
        await manageBeitNhar8Images(req, res, imageAction);
        return;
      }
      const tileAction = url.pathname.match(/^\/__beit-nhar-8\/tiles\/(status|generate|generate-all|delete)$/)?.[1];
      if (tileAction) {
        await manageBeitNhar8Tiles(req, res, tileAction);
        return;
      }
      let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
      if (!file.startsWith(DIST)) throw new Error("forbidden");
      if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
      let body;
      try {
        body = await readFile(file);
      } catch {
        body = await readFile(file + "/index.html"); // /slug -> /slug/index.html
      }
      const headers = { "Content-Type": MIME[path.extname(file)] || MIME[".html"] };
      if (url.pathname === "/beit-nhar-8/tour-config.json") headers["Cache-Control"] = "no-store";
      if (url.pathname.startsWith("/images/beit-nhar-8/tiles/") && !url.pathname.endsWith("manifest.json")) {
        headers["Cache-Control"] = "public, max-age=31536000, immutable";
      }
      res.writeHead(200, headers);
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
