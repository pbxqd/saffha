/**
 * Saffha dev server: builds once, rebuilds on change, serves dist/.
 * No dependencies — plain Node. Run with `npm run dev`.
 */
import http from "node:http";
import { watch, existsSync, constants as fsConstants } from "node:fs";
import { readFile, readdir, mkdir, rename, rm, stat, writeFile, access, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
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
const TILE_PROCESSING_VERSION = 3;
const TILE_LEVEL_WIDTHS = [2048, 4096, 8192];
const tileJobs = new Set();
const MAX_PUBLISH_BYTES = 1024 * 1024;
const MAX_IMAGE_UPLOAD_BYTES = 120 * 1024 * 1024;
const APPROVAL_CONFIRMATION = "أوافق على اعتماد الصور ونسخها إلى مجلد الإنتاج";
const execFileAsync = promisify(execFile);
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
// وصول محرر LAN معطّل افتراضيًا. يُفعَّل صراحةً فقط في التطوير عبر BN8_LAN_EDITOR=1،
// ويظل مقصورًا على عناوين IPv4 الخاصة الموثوقة مع التحقق من ترويسة Host والأصل.
const LAN_EDITOR_ENABLED = process.env.BN8_LAN_EDITOR === "1";
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", "::1"];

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

const stripV4Mapped = (address = "") => (address.startsWith("::ffff:") ? address.slice(7) : address);

/** عنوان IPv4 خاص ضمن نطاقات RFC1918 فقط — يستبعد loopback وlink-local والعناوين العامة. */
function isPrivateLanAddress(address = "") {
  const ip = stripV4Mapped(String(address));
  const match = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const parts = match.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

/** عناوين IPv4 الخاصة النشطة على هذا الجهاز، مع تجاهل الواجهات الافتراضية/الجسور قدر الإمكان. */
function activeLanIps() {
  const found = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      if (!isPrivateLanAddress(entry.address)) continue;
      if (/^(docker|br-|veth|vboxnet|vmnet|utun|tun|tap|zt|ham|llw|awdl|bridge)/i.test(name)) continue;
      found.push({ name, address: entry.address });
    }
  }
  // نُفضّل الواجهات الفيزيائية الشائعة (سلكية/لاسلكية) عند وجود عدة عناوين.
  found.sort((x, y) => {
    const rank = (n) => (/^(en|eth|wlan|wlp|enp|eno)/i.test(n) ? 0 : 1);
    return rank(x.name) - rank(y.name);
  });
  return [...new Set(found.map((item) => item.address))];
}

/** يمنع إعادة ربط DNS: ترويسة Host يجب أن تكون localhost أو أحد عناوين LAN الخاصة بهذا الجهاز. */
function hostHeaderAllowed(req) {
  const host = req.headers.host;
  if (!host) return false;
  const name = host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  if (LOOPBACK_HOSTS.includes(name)) return true;
  return isPrivateLanAddress(name) && activeLanIps().includes(name);
}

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

// السياسة الأمنية: loopback مسموح دائمًا. وصول LAN مسموح فقط للطلبات غير المدمّرة
// حين يكون BN8_LAN_EDITOR=1 والعنوان IPv4 خاص وترويسة Host موثوقة. الإجراءات المدمّرة
// (حذف الصور/البلاطات) والنشر تبقى مقصورة على loopback دائمًا بصرف النظر عن العلَم.
function assertLocalEditorRequest(req, res, { destructive = false } = {}) {
  const address = req.socket.remoteAddress;
  const loopback = isLoopback(address);
  const lanAllowed = !destructive && LAN_EDITOR_ENABLED && isPrivateLanAddress(address) && hostHeaderAllowed(req);
  if (!loopback && !lanAllowed) {
    jsonResponse(res, 403, { ok: false, error: destructive ? "Loopback required for this action" : "Local editor only" });
    return false;
  }
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).hostname;
    if (!(LOOPBACK_HOSTS.includes(originHost) || (lanAllowed && isPrivateLanAddress(originHost)))) {
      throw new Error();
    }
  } catch {
    jsonResponse(res, 403, { ok: false, error: "Local editor origin required" });
    return false;
  }
  return true;
}

async function beitNhar8NetworkInfo(req, res) {
  if (req.method !== "GET") {
    jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  if (!assertLocalEditorRequest(req, res)) return;
  const editorPath = "/beit-nhar-8/?edit=1";
  const ips = activeLanIps();
  jsonResponse(res, 200, {
    ok: true,
    port: Number(PORT),
    localhostUrl: `http://localhost:${PORT}${editorPath}`,
    lanUrls: ips.map((ip) => `http://${ip}:${PORT}${editorPath}`),
    lanIps: ips,
    lanApisEnabled: LAN_EDITOR_ENABLED,
  });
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
  const webp = path.join(BEIT_NHAR_8_THUMBNAILS, `${path.parse(sourceFile).name}.webp`);
  if (existsSync(webp)) return webp;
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
  return TILE_LEVEL_WIDTHS
    .filter((levelWidth) => levelWidth <= width && levelWidth / 2 <= height)
    .map((levelWidth, level) => {
      const levelHeight = levelWidth / 2;
      const columns = levelWidth / TILE_SIZE;
      const rows = levelHeight / TILE_SIZE;
      return {
        level,
        width: levelWidth,
        height: levelHeight,
        columns,
        rows,
        tileCount: columns * rows,
        physicalTileWidth: TILE_SIZE,
        physicalTileHeight: TILE_SIZE,
      };
    });
}

async function validateGeneratedTiles(versionDirectory, levels) {
  for (const level of levels) {
    const levelDirectory = path.join(versionDirectory, `level-${level.level}`);
    const expected = new Set();
    for (let row = 0; row < level.rows; row += 1) {
      for (let col = 0; col < level.columns; col += 1) expected.add(`${col}-${row}.webp`);
    }
    const files = await readdir(levelDirectory);
    if (files.length !== expected.size || files.some((file) => !expected.delete(file)) || expected.size) {
      throw new Error(`Invalid generated tile coordinates for level ${level.level}`);
    }
    for (const file of files) {
      const metadata = await sharp(path.join(levelDirectory, file)).metadata();
      if (metadata.width !== TILE_SIZE || metadata.height !== TILE_SIZE) {
        throw new Error(`Invalid generated tile dimensions for level ${level.level}/${file}`);
      }
    }
  }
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
    manifest.preferredTileSize !== TILE_SIZE || !Array.isArray(manifest.levels) || !manifest.levels.length ||
    !validSceneId(sceneId) || !String(manifest.tileBasePath || "").startsWith(`/images/beit-nhar-8/tiles/${sceneId}/`);
  if (invalid) {
    return {
      status: "incomplete", sceneId, manifest,
      sourceWidth: metadata.width, sourceHeight: metadata.height,
      error: "Invalid tile manifest",
    };
  }
  for (const level of manifest.levels) {
    const expectedColumns = level.width / TILE_SIZE;
    const expectedRows = level.height / TILE_SIZE;
    if (!Number.isInteger(level.width) || !Number.isInteger(level.height) ||
        level.width < 1 || level.height < 1 ||
        !Number.isInteger(expectedColumns) || !Number.isInteger(expectedRows) ||
        level.columns !== expectedColumns || level.rows !== expectedRows ||
        level.columns !== level.rows * 2 ||
        (level.columns & (level.columns - 1)) !== 0 || (level.rows & (level.rows - 1)) !== 0 ||
        level.tileCount !== level.columns * level.rows ||
        level.physicalTileWidth !== TILE_SIZE || level.physicalTileHeight !== TILE_SIZE) {
      return {
        status: "incomplete", sceneId, manifest,
        sourceWidth: metadata.width, sourceHeight: metadata.height,
        error: "Invalid tile dimensions",
      };
    }
    for (let row = 0; row < level.rows; row += 1) for (let col = 0; col < level.columns; col += 1) {
      try { await access(path.join(directory, `v-${manifest.generationVersion}`, `level-${level.level}`, `${col}-${row}.webp`)); }
      catch {
        return {
          status: "incomplete", sceneId, manifest,
          sourceWidth: metadata.width, sourceHeight: metadata.height,
          error: `Missing tile level-${level.level}/${col}-${row}.webp`,
        };
      }
    }
  }
  const hash = await sourceDigest(sourceFile);
  const expectedLevels = tileLevels(metadata.width, metadata.height);
  const expectedTotal = expectedLevels.reduce((sum, level) => sum + level.tileCount, 0);
  const outdated = manifest.processingVersion !== TILE_PROCESSING_VERSION || manifest.sourceSha256 !== hash ||
    manifest.sourceWidth !== metadata.width || manifest.sourceHeight !== metadata.height ||
    manifest.totalTileCount !== expectedTotal ||
    JSON.stringify(manifest.levels) !== JSON.stringify(expectedLevels);
  return {
    status: outdated ? "outdated" : "ready",
    sceneId,
    sourceWidth: metadata.width,
    sourceHeight: metadata.height,
    sourceHash: hash,
    manifest,
  };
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
    const version = Math.max(
      0,
      Number(previous?.manifest?.generationVersion) || Number(previous?.manifest?.version) || 0,
    ) + 1;
    const versionDirectory = path.join(tempDirectory, `v-${version}`);
    await mkdir(versionDirectory, { recursive: true });
    const previewWidth = Math.min(1024, metadata.width);
    await sharp(sourceFile).resize(previewWidth, Math.round(previewWidth / 2), { fit: "fill", withoutEnlargement: true })
      .webp({ quality: 72 }).toFile(path.join(versionDirectory, "preview.webp"));
    const levels = tileLevels(metadata.width, metadata.height);
    if (!levels.length) throw new Error("Panorama is smaller than the minimum supported 2048×1024 tile level");
    for (const level of levels) {
      const levelDirectory = path.join(versionDirectory, `level-${level.level}`);
      await mkdir(levelDirectory, { recursive: true });
      const resized = await sharp(sourceFile).resize(level.width, level.height, { fit: "fill", withoutEnlargement: true }).toBuffer();
      for (let row = 0; row < level.rows; row += 1) for (let col = 0; col < level.columns; col += 1) {
        const left = col * TILE_SIZE, top = row * TILE_SIZE;
        await sharp(resized).extract({ left, top, width: TILE_SIZE, height: TILE_SIZE })
          .webp({ quality: 86 }).toFile(path.join(levelDirectory, `${col}-${row}.webp`));
      }
    }
    await validateGeneratedTiles(versionDirectory, levels);
    const tileBasePath = `/images/beit-nhar-8/tiles/${sceneId}/v-${version}`;
    const sourceSha256 = await sourceDigest(sourceFile);
    const totalTileCount = levels.reduce((sum, level) => sum + level.tileCount, 0);
    const manifest = {
      sceneId, sourcePath: panorama, sourceWidth: metadata.width, sourceHeight: metadata.height,
      sourceSha256, preferredTileSize: TILE_SIZE, levels, totalTileCount,
      preview: `${tileBasePath}/preview.webp`, tileBasePath,
      generatedAt: new Date().toISOString(), generationVersion: version,
      processingVersion: TILE_PROCESSING_VERSION,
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
  const temp = path.join(path.dirname(thumbnailFile), `.${path.basename(thumbnailFile)}.${process.pid}.${Date.now()}${path.extname(thumbnailFile)}`);
  try {
    if (path.extname(thumbnailFile).toLowerCase() === ".webp") {
      await sharp(sourceFile, { failOn: "error" }).resize(320, 160, { fit: "fill" }).webp({ quality: 86 }).toFile(temp);
    } else {
      await execFileAsync("/usr/bin/sips", ["-s", "format", "jpeg", "-Z", "320", sourceFile, "--out", temp]);
    }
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

async function productionPanoramas() {
  await mkdir(BEIT_NHAR_8_SOURCE_IMAGES, { recursive: true });
  const records = [];
  for (const entry of await readdir(BEIT_NHAR_8_SOURCE_IMAGES, { withFileTypes: true })) {
    if (!entry.isFile() || !IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
    const file = path.join(BEIT_NHAR_8_SOURCE_IMAGES, entry.name);
    records.push({ file, name: entry.name, url: toPublicImageUrl(file), sha256: await sourceDigest(file) });
  }
  return records;
}

function approvalNameMatch(sceneId, filename) {
  const escaped = sceneId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}__(\\d{3})\\.[^.]+$`, "i").exec(filename);
}

async function buildImageApprovalPlan(config) {
  if (!config || !Array.isArray(config.scenes) || !config.scenes.length) throw new Error("Invalid draft configuration");
  const production = await productionPanoramas();
  const byHash = new Map(production.map((record) => [record.sha256, record]));
  const reserved = new Set(production.map((record) => record.name.toLowerCase()));
  const plan = [];
  for (const scene of config.scenes) {
    if (!validSceneId(scene.id)) throw new Error(`Invalid scene ID: ${scene.id}`);
    const sourceFile = resolveImageUrl(scene.panorama);
    const sourceStats = await stat(sourceFile).catch(() => null);
    if (!sourceStats?.isFile()) throw new Error(`${scene.id}: panorama source is missing`);
    const sourceSha256 = await sourceDigest(sourceFile);
    const metadata = await imageMetadata(sourceFile);
    if (!metadata.equirectangular) throw new Error(`${scene.id}: panorama must be 2:1`);
    const extension = path.extname(sourceFile).toLowerCase() === ".jpeg" ? ".jpg" : path.extname(sourceFile).toLowerCase();
    let target = byHash.get(sourceSha256);
    let decision = target ? "duplicate-reuse" : "copy";
    if (scene.id === "scene-1" && sourceSha256 === "2dc675e8d7e91fc6426558abcda0d4f86420800dbfb013fbd201973e413bb2ad") {
      const preferred = production.find((record) => record.name === "IMG_20260621_184946_00_033.jpg" && record.sha256 === sourceSha256);
      if (!preferred) throw new Error("scene-1 approved production panorama is missing or changed");
      target = preferred;
      decision = scene.panorama === preferred.url ? "already-approved" : "duplicate-reuse";
    }
    if (!target) {
      const occupiedNumbers = new Set(production
        .map((record) => approvalNameMatch(scene.id, record.name)?.[1])
        .filter(Boolean)
        .map(Number));
      let number = 1;
      while (occupiedNumbers.has(number) || reserved.has(`${scene.id}__${String(number).padStart(3, "0")}${extension}`.toLowerCase())) number += 1;
      if (number > 999) throw new Error(`${scene.id}: no production number is available`);
      const name = `${scene.id}__${String(number).padStart(3, "0")}${extension}`;
      const file = path.join(BEIT_NHAR_8_SOURCE_IMAGES, name);
      target = { file, name, url: toPublicImageUrl(file), sha256: sourceSha256 };
      reserved.add(name.toLowerCase());
    }
    const targetBase = path.parse(target.name).name;
    const thumbnailFile = path.join(BEIT_NHAR_8_THUMBNAILS, `${targetBase}.webp`);
    const alreadyApproved = scene.panorama === target.url && scene.thumbnail === toPublicImageUrl(thumbnailFile);
    plan.push({
      sceneId: scene.id,
      sceneName: scene.name,
      sourcePath: scene.panorama,
      sourceSha256,
      sourceBytes: sourceStats.size,
      sourceWidth: metadata.width,
      sourceHeight: metadata.height,
      productionPath: target.url,
      productionFilename: target.name,
      thumbnailPath: toPublicImageUrl(thumbnailFile),
      decision: alreadyApproved ? "already-approved" : decision,
      copyRequired: !existsSync(target.file),
      targetFile: target.file,
      thumbnailFile,
      thumbnailSourcePath: scene.thumbnail,
    });
  }
  return plan;
}

function publicApprovalPlan(plan) {
  return plan.map(({ targetFile, thumbnailFile, thumbnailSourcePath, ...record }) => record);
}

async function createApprovalThumbnail(record) {
  if (existsSync(record.thumbnailFile)) return;
  let input;
  try {
    input = resolveImageUrl(record.thumbnailSourcePath);
    if (!(await stat(input).catch(() => null))?.isFile()) input = record.targetFile;
  } catch {
    input = record.targetFile;
  }
  await mkdir(path.dirname(record.thumbnailFile), { recursive: true });
  const temp = `${record.thumbnailFile}.tmp-${process.pid}-${Date.now()}`;
  try {
    await sharp(input, { failOn: "error" }).resize(320, 160, { fit: "fill" }).webp({ quality: 86 }).toFile(temp);
    const metadata = await sharp(temp).metadata();
    if (metadata.width !== 320 || metadata.height !== 160 || metadata.format !== "webp") {
      throw new Error("Generated production thumbnail is invalid");
    }
    await rename(temp, record.thumbnailFile);
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {});
    throw error;
  }
}

async function applyImageApproval(config, suppliedPlan) {
  const plan = await buildImageApprovalPlan(config);
  if (JSON.stringify(publicApprovalPlan(plan)) !== JSON.stringify(suppliedPlan)) {
    throw new Error("Approval preview is stale; review the refreshed plan");
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const recoveryDirectory = path.join(root, ".local-data", "beit-nhar-8-approvals", timestamp);
  await mkdir(recoveryDirectory, { recursive: true });
  await copyFile(BEIT_NHAR_8_DRAFT, path.join(recoveryDirectory, "beit-nhar-8-draft.json"));
  await copyFile(BEIT_NHAR_8_CONFIG, path.join(recoveryDirectory, "tour-config.json"));
  for (const record of plan) {
    if (record.copyRequired) {
      await copyFile(resolveImageUrl(record.sourcePath), record.targetFile, fsConstants.COPYFILE_EXCL);
      if (await sourceDigest(record.targetFile) !== record.sourceSha256) throw new Error(`${record.sceneId}: copied panorama hash mismatch`);
    } else if (await sourceDigest(record.targetFile) !== record.sourceSha256) {
      throw new Error(`${record.sceneId}: production panorama conflict`);
    }
    await createApprovalThumbnail(record);
  }
  const approved = JSON.parse(JSON.stringify(config));
  for (const scene of approved.scenes) {
    const record = plan.find((item) => item.sceneId === scene.id);
    scene.panorama = record.productionPath;
    scene.thumbnail = record.thumbnailPath;
    if (scene.id === "scene-1") {
      const manifestFile = path.join(BEIT_NHAR_8_TILES, scene.id, "manifest.json");
      const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
      if (manifest.sourcePath !== record.productionPath || manifest.sourceSha256 !== record.sourceSha256 ||
          manifest.generationVersion !== 4 || manifest.totalTileCount !== 42) {
        throw new Error("scene-1 active v4 tile manifest does not match the approved panorama");
      }
      scene.tiles = {
        ...(scene.tiles || {}),
        required: false,
        version: manifest.generationVersion,
        manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`,
        sourceHash: manifest.sourceSha256,
      };
    }
  }
  await atomicWrite(BEIT_NHAR_8_DRAFT, `${JSON.stringify(approved, null, 2)}\n`);
  return { approved, plan: publicApprovalPlan(plan), recoveryPath: path.relative(root, recoveryDirectory) };
}

async function manageImageApproval(req, res, action) {
  if (!assertLocalEditorRequest(req, res, { destructive: action === "apply" })) return;
  if (req.method !== "POST") return jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
  try {
    const body = await readJsonBody(req);
    if (action === "preview") {
      return jsonResponse(res, 200, { ok: true, confirmationText: APPROVAL_CONFIRMATION, plan: publicApprovalPlan(await buildImageApprovalPlan(body.config)) });
    }
    if (body.confirmation !== APPROVAL_CONFIRMATION || body.confirmed !== true) throw new Error("Explicit approval confirmation is required");
    const result = await applyImageApproval(body.config, body.plan);
    await queueBuild();
    return jsonResponse(res, 200, { ok: true, ...result });
  } catch (error) {
    return jsonResponse(res, 400, { ok: false, error: error.message });
  }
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
  if (!assertLocalEditorRequest(req, res, { destructive: action === "delete" })) return;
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
  if (!assertLocalEditorRequest(req, res, { destructive: action === "delete" })) return;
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
  if (!assertLocalEditorRequest(req, res)) return;
  if (req.method === "GET") {
    try {
      const config = JSON.parse(await readFile(BEIT_NHAR_8_DRAFT, "utf8"));
      return jsonResponse(res, 200, { ok: true, config });
    } catch (error) {
      if (error?.code === "ENOENT") {
        return jsonResponse(res, 404, { ok: false, error: "No server draft" });
      }
      return jsonResponse(res, 500, { ok: false, error: error.message });
    }
  }
  if (req.method !== "POST") return jsonResponse(res, 405, { ok: false, error: "Method not allowed" });
  if (!req.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    return jsonResponse(res, 415, { ok: false, error: "Expected application/json" });
  }
  try {
    const config = await readJsonBody(req);
    if (!config || typeof config !== "object" || !Array.isArray(config.scenes) || !config.tourSettings) {
      return jsonResponse(res, 400, { ok: false, error: "Invalid draft container" });
    }
    const validation = validateTourConfiguration(config);
    await atomicWrite(BEIT_NHAR_8_DRAFT, `${JSON.stringify(config, null, 2)}\n`);
    jsonResponse(res, 200, {
      ok: true,
      validForPublish: validation.valid,
      publishErrors: validation.errors,
    });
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

// Paths under public/ whose changes must NOT trigger a dist rebuild.
// - images/beit-nhar-8/tiles/ : the immutable tile tree; tile endpoints call
//   queueBuild() explicitly once per generation instead.
// - the generated Beit Nhar 8 bundle outputs : an explicit `npm run build`
//   rewrites and prunes these while it also copies public/ into dist/. If the
//   watcher reacted to those writes it would launch a second, concurrent
//   dist rebuild that races the build's own rm/cp (ENOENT, partial chunk tree).
//   The explicit build is the single safe sync path for these files.
const IGNORED_PUBLIC_REBUILD_PREFIXES = [
  "images/beit-nhar-8/tiles/",
  "beit-nhar-8/chunks/",
];
const IGNORED_PUBLIC_REBUILD_FILES = new Set([
  "beit-nhar-8/viewer.js",
  "beit-nhar-8/viewer.css",
  "beit-nhar-8/arrow-editor.css",
]);

function isIgnoredPublicChange(filename) {
  const normalized = String(filename || "").split(path.sep).join("/");
  if (IGNORED_PUBLIC_REBUILD_FILES.has(normalized)) return true;
  return IGNORED_PUBLIC_REBUILD_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

for (const dir of ["data", "src", "public"]) {
  const full = path.join(root, dir);
  if (!existsSync(full)) continue;
  watch(full, { recursive: true }, (_event, filename) => {
    if (dir === "public" && isIgnoredPublicChange(filename)) return;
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
      if (url.pathname === "/__beit-nhar-8/network-info") {
        await beitNhar8NetworkInfo(req, res);
        return;
      }
      const imageAction = url.pathname.match(/^\/__beit-nhar-8\/images\/(scan|upload|process|delete|thumbnail)$/)?.[1];
      if (imageAction) {
        await manageBeitNhar8Images(req, res, imageAction);
        return;
      }
      const approvalAction = url.pathname.match(/^\/__beit-nhar-8\/images\/approval\/(preview|apply)$/)?.[1];
      if (approvalAction) {
        await manageImageApproval(req, res, approvalAction);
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
    console.log(`Al Reem Chalet    → http://localhost:${PORT}/al-reem-chalet/`);
    if (LAN_EDITOR_ENABLED) {
      const ips = activeLanIps();
      if (ips.length) {
        console.log(`\nLAN editor (trusted local network only, BN8_LAN_EDITOR=1):`);
        for (const ip of ips) console.log(`  http://${ip}:${PORT}/beit-nhar-8/?edit=1`);
        console.log("  Destructive/publish endpoints stay loopback-only.");
      } else {
        console.log("\nLAN editor enabled but no reachable private LAN address was found.");
      }
    }
    console.log("");
  });
