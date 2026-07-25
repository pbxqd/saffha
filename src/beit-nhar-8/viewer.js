import { Viewer } from "@photo-sphere-viewer/core";
import { VirtualTourPlugin } from "@photo-sphere-viewer/virtual-tour-plugin";
import { EquirectangularTilesAdapter } from "@photo-sphere-viewer/equirectangular-tiles-adapter";
import {
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
} from "three";

import "@photo-sphere-viewer/core/index.css";
import "@photo-sphere-viewer/virtual-tour-plugin/index.css";

import "./nav-hotspot.css";
import {
  cloneTourConfiguration,
  validateTourConfiguration,
} from "./tour-config.js";
import {
  canUpgradeFromMeasurements,
  createAdaptivePolicy,
  readAdaptiveHints,
  selectSufficientLevel,
} from "./adaptive-panorama.js";

const panoramaStartedAt = performance.now();
const panoramaDebug = new URLSearchParams(location.search).get("debugPanorama") === "1";

class PanoramaDiagnostics {
  constructor(enabled) {
    this.enabled = enabled;
    this.completed = new Set();
    this.desired = new Set();
    this.samples = [];
    this.state = {
      activeRequests: 0,
      cacheHits: 0,
      cancelledRequests: 0,
      downloadedBytes: 0,
      failedRequests: 0,
      originalFallbackRequested: false,
      pendingRequests: 0,
      preloadBytes: 0,
      previewBytes: 0,
      currentSceneBytes: 0,
      timeToFirstSharpCenter: null,
      timeToSharpViewport: null,
      timeToVisiblePanorama: null,
    };
    if (enabled) {
      this.element = document.createElement("pre");
      this.element.id = "bn8-panorama-diagnostics";
      Object.assign(this.element.style, {
        position: "fixed",
        zIndex: "10000",
        inset: "8px auto auto 8px",
        maxWidth: "min(520px, calc(100vw - 16px))",
        maxHeight: "50vh",
        overflow: "auto",
        margin: "0",
        padding: "10px",
        direction: "ltr",
        textAlign: "left",
        color: "#e8f4ff",
        background: "rgba(4, 12, 20, .88)",
        border: "1px solid rgba(150, 210, 255, .45)",
        borderRadius: "6px",
        font: "11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace",
        pointerEvents: "none",
      });
      document.body.appendChild(this.element);
    }
  }

  update(values = {}) {
    Object.assign(this.state, values);
    if (!this.enabled) return;
    this.element.textContent = JSON.stringify(this.state, null, 2);
  }

  log(event, values = {}) {
    this.update(values);
    if (this.enabled) console.debug("[BN8 panorama]", event, values);
  }
}

const panoramaDiagnostics = new PanoramaDiagnostics(panoramaDebug);
const adaptiveHints = readAdaptiveHints(window);
let adaptivePolicy = createAdaptivePolicy(adaptiveHints, 3);
const adaptivePanoramas = [];
const sceneTileBytes = new Map();
const observedTileUrls = new Map();
let measuredUpgradeTimer = null;
let sharpViewportTimer = null;

if ("PerformanceObserver" in window) {
  const resourceObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const url = entry.name;
      if (!url.includes("/images/beit-nhar-8/")) continue;
      const bytes = entry.encodedBodySize || entry.transferSize || 0;
      const cached = entry.transferSize === 0 && entry.decodedBodySize > 0;
      if (url.includes("/preview.webp")) {
        panoramaDiagnostics.state.previewBytes += bytes;
      }
      const tileMatch = url.match(/\/tiles\/([^/]+)\/v-\d+\/level-(\d+)\/[^/]+\.webp/);
      if (tileMatch) {
        const sceneId = tileMatch[1];
        const requestCount = (observedTileUrls.get(url) || 0) + 1;
        observedTileUrls.set(url, requestCount);
        sceneTileBytes.set(sceneId, (sceneTileBytes.get(sceneId) || 0) + bytes);
        panoramaDiagnostics.samples.push({
          bytes,
          decodeMs: 0,
          durationMs: entry.duration,
        });
        panoramaDiagnostics.state.downloadedBytes += bytes;
        panoramaDiagnostics.state.completedTileRequests += 1;
        panoramaDiagnostics.state.duplicateTileRequests =
          [...observedTileUrls.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);
        panoramaDiagnostics.state.lastTileDurationMs = Number(entry.duration.toFixed(1));
        panoramaDiagnostics.state.lastTileLevel = Number(tileMatch[2]);
        if (panoramaDiagnostics.state.timeToFirstSharpCenter == null) {
          panoramaDiagnostics.state.timeToFirstSharpCenter =
            Math.round(performance.now() - panoramaStartedAt);
        }
        clearTimeout(sharpViewportTimer);
        sharpViewportTimer = setTimeout(() => {
          panoramaDiagnostics.state.timeToSharpViewport =
            Math.round(performance.now() - panoramaStartedAt);
          panoramaDiagnostics.update();
        }, 150);
        if (
          !adaptiveHints.saveData &&
          adaptivePolicy.maximumLevel < 2 &&
          canUpgradeFromMeasurements(panoramaDiagnostics.samples) &&
          measuredUpgradeTimer == null
        ) {
          measuredUpgradeTimer = setTimeout(() => {
            measuredUpgradeTimer = null;
            applyAdaptivePolicy({
              ...adaptivePolicy,
              maximumLevel: 2,
              selectionScale: clampSelectionScale(adaptiveHints.dpr),
            }, "stable measured tile throughput released the connection-hint cap");
          }, 3000);
        }
      }
      if (cached) panoramaDiagnostics.state.cacheHits += 1;
      panoramaDiagnostics.update();
    }
  });
  resourceObserver.observe({ type: "resource", buffered: true });
}

/* tour-config.json هو المصدر المنشور الوحيد. يبقى ملفًا ثابتًا صالحًا للنشر؛
 * localStorage خاص بمسودة المحرر ولا يقرأه الزائر العادي إطلاقًا. */
const configResponse = await fetch(new URL("./tour-config.json", import.meta.url), {
  cache: "no-store",
});
if (!configResponse.ok) {
  throw new Error(`تعذّر تحميل إعداد الجولة المنشور (${configResponse.status}).`);
}
const PUBLISHED_CONFIG = await configResponse.json();
const publishedValidation = validateTourConfiguration(PUBLISHED_CONFIG);
if (!publishedValidation.valid) {
  throw new Error(`إعداد الجولة المنشور غير صالح: ${publishedValidation.errors.join(" · ")}`);
}
const TOUR_SETTINGS = cloneTourConfiguration(PUBLISHED_CONFIG).tourSettings;
const NODES = cloneTourConfiguration(PUBLISHED_CONFIG).scenes;
const VISITOR_ONLY = __BN8_VISITOR_ONLY__;
const editorMode = !VISITOR_ONLY && new URLSearchParams(location.search).get("edit") === "1";
// The isolated visitor package co-locates assets beside viewer.js so it works
// under any deployment base path (e.g. /nahar/). The dev/editor build serves
// images from the site root, so its root-absolute paths are used unchanged.
const runtimeAssetUrl = (value) =>
  VISITOR_ONLY && typeof value === "string" && value.startsWith("/images/beit-nhar-8/")
    ? new URL(`.${value}`, import.meta.url).href
    : value;

async function prepareTiledPanoramas() {
  if (editorMode) return;
  await Promise.all(NODES.map(async (node) => {
    const originalPath = node.panorama;
    node.thumbnail = runtimeAssetUrl(node.thumbnail);
    if (!node.tiles?.manifest || !node.tiles.version) return;
    try {
      const manifestUrl = runtimeAssetUrl(node.tiles.manifest);
      const response = await fetch(`${manifestUrl}?v=${node.tiles.version}`, { cache: "force-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const manifest = await response.json();
      if (manifest.sceneId !== node.id || manifest.generationVersion !== node.tiles.version ||
          manifest.sourcePath !== originalPath || !Array.isArray(manifest.levels) || !manifest.levels.length) {
        throw new Error("manifest mismatch");
      }
      const invalidLevel = manifest.levels.some((level) =>
        level.width !== level.columns * manifest.preferredTileSize ||
        level.height !== level.rows * manifest.preferredTileSize ||
        level.columns !== level.rows * 2 ||
        (level.columns & (level.columns - 1)) !== 0 ||
        (level.rows & (level.rows - 1)) !== 0 ||
        level.tileCount !== level.columns * level.rows ||
        level.physicalTileWidth !== manifest.preferredTileSize ||
        level.physicalTileHeight !== manifest.preferredTileSize);
      const totalTileCount = manifest.levels.reduce((sum, level) => sum + level.tileCount, 0);
      if (!Number.isInteger(manifest.preferredTileSize) || manifest.preferredTileSize < 1 ||
          manifest.totalTileCount !== totalTileCount ||
          invalidLevel) {
        throw new Error("manifest contains an unsupported tile pyramid");
      }
      const runtimeLevels = manifest.levels.map((level) => ({
        // Report each level's true width so PSV's own geometry picks the correct
        // level for the current zoom; data efficiency comes from PSV loading only
        // the level a zoom needs, plus the adaptivePolicy.maximumLevel cap below.
        width: level.width,
        cols: level.columns,
        rows: level.rows,
        actualWidth: level.width,
        actualHeight: level.height,
        manifestLevel: level.level,
      }));
      node.panorama = {
        baseUrl: runtimeAssetUrl(manifest.preview),
        levels: runtimeLevels,
        tileUrl: (col, row, level) => level <= adaptivePolicy.maximumLevel
          ? runtimeAssetUrl(`${manifest.tileBasePath}/level-${level}/${col}-${row}.webp`)
          : null,
      };
      adaptivePanoramas.push({ node, manifestLevels: manifest.levels, runtimeLevels });
    } catch (error) {
      const predictablePreview = runtimeAssetUrl(
        `/images/beit-nhar-8/tiles/${node.id}/v-${node.tiles.version}/preview.webp`
      );
      let controlledFallback = node.thumbnail;
      try {
        const previewResponse = await fetch(predictablePreview, { cache: "force-cache" });
        if (previewResponse.ok) {
          controlledFallback = URL.createObjectURL(await previewResponse.blob());
        }
      } catch {
        // The published thumbnail is the final lightweight fallback.
      }
      node.panorama = {
        baseUrl: controlledFallback,
        width: 1024,
        cols: 2,
        rows: 1,
        tileUrl: () => null,
      };
      panoramaDiagnostics.log("controlled-fallback", {
        fallbackReason: error.message,
        fallbackUrlKind: controlledFallback.startsWith("blob:") ? "preview" : "thumbnail",
        originalFallbackRequested: false,
      });
      console.warn(`Tiles unavailable for ${node.id}; using a lightweight controlled fallback.`, error);
    }
  }));
  // A PSV viewer has one adapter. Original-only scenes are represented as a
  // base panorama with no tile URLs, preserving mixed tiled/fallback tours.
  for (const node of NODES) if (typeof node.panorama === "string") {
    const original = runtimeAssetUrl(node.panorama);
    const width = node.panoData?.fullWidth || 2048;
    node.panorama = { baseUrl: original, width, cols: 2, rows: 1, tileUrl: () => null };
  }
}

await prepareTiledPanoramas();

function prepareNodeViewSettings(node) {
  const settings = node.viewSettings;
  if (!settings) return;
  node.sphereCorrection = {
    tilt: `${settings.levelCorrection?.pitch || 0}deg`,
    roll: `${settings.levelCorrection?.roll || 0}deg`,
  };
  const p = node.panoData;
  if (
    p &&
    Number.isFinite(p.fullHeight) &&
    Number.isFinite(p.croppedHeight) &&
    p.croppedHeight < p.fullHeight
  ) {
    const free = p.fullHeight - p.croppedHeight;
    const align = settings.verticalAlign || 0;
    const baseY = Number.isFinite(p.croppedY) ? p.croppedY : free / 2;
    node.panoData = {
      ...p,
      croppedY: Math.round(Math.min(free, Math.max(0, baseY - (align / 180) * p.fullHeight))),
    };
  }
}

NODES.forEach(prepareNodeViewSettings);

/* يمكن فتح مشهد بعينه مباشرة عبر ?scene=scene-id. لا نطبّق initialView في
 * مُنشئ PSV لأن VirtualTourPlugin يحمّل البانوراما بعده وقد يستبدل الموضع.
 * تُمرّر القيم أدناه مع تحميل العقدة نفسها عبر transitionOptions. */
const requestedSceneId = new URLSearchParams(location.search).get("scene");
const startNodeId = NODES.some((node) => node.id === requestedSceneId)
  ? requestedSceneId
  : NODES[0].id;

let viewer;

function applyAdaptivePolicy(nextPolicy, reason) {
  adaptivePolicy = { ...nextPolicy, reason };
  // Quality is capped by adaptivePolicy.maximumLevel, enforced when tileUrl
  // returns null for higher levels. PSV re-evaluates visible tiles on the next
  // camera movement and applies the new cap then; it exposes no public
  // force-refresh, so we never reach into its private queue or adapter internals,
  // and request concurrency stays at the adapter default.
  updatePanoramaDiagnostics();
  panoramaDiagnostics.log("policy-updated", { adaptivePolicy });
}

function clampSelectionScale(dpr) {
  return Math.min(2, Math.max(1, dpr)) * 0.9;
}

viewer = new Viewer({
  container: document.querySelector("#viewer"),

  ...(editorMode ? {} : {
    adapter: [
      EquirectangularTilesAdapter,
      { baseBlur: true, antialias: true, showErrorTile: false },
    ],
  }),

  navbar: ["zoom", "move", "fullscreen"],

  plugins: [
    VirtualTourPlugin.withConfig({
      positionMode: "manual",

      /* مهم جدًا — لا تغيّر هذه القيمة إلى "3d".
       *
       * في PSV 5.14.3 الوضع الافتراضي هو "3d"، وفيه يرسم المكوّن السهم
       * كمستطيل مسطّح على الأرض عبر:
       *     object.rotation.set(-PI/2, 0, PI - position.yaw)
       *     sphericalCoordsToVector3({ yaw: position.yaw, pitch: 0 }, ...)
       *
       * أي أن pitch يُتجاهل تمامًا (يُثبّت على 0)، وأن yaw يتحكم في دوران
       * السهم كما يتحكم في مكانه. لذلك كان تعديل القيم "يلفّ" السهم أو
       * يجعله يبدو عموديًا بدل نقله.
       *
       * في وضع "2d" يُرسم السهم كـ CSS2DObject على الإحداثيات كما هي:
       *     sphericalCoordsToVector3(position, object.position)
       * فيحترم yaw و pitch معًا — وهو السلوك المطلوب.
       *
       * مشكلة "السهم الملقى على الأرض" تُعالَج لاحقًا بشكل منفصل.
       */
      renderMode: "2d",

      /* الشكل فقط — نقطة دائرية بدل السهم الافتراضي.
       * المكوّن يبني عنصر السهم عبر arrowStyle.element (index.module.js:383)،
       * ثم يضبط عرضه/ارتفاعه من size ويضعه بـ CSS2DObject الذي يطبّق
       * translate(-50%,-50%) — أي أن مركز العنصر يقع تمامًا على yaw/pitch.
       *
       * element دالة لا عنصرًا جاهزًا: المكوّن يستدعيها لكل رابط، ولو مرّرنا
       * عنصرًا واحدًا لتشاركته كل الروابط في المشهد.
       *
       * size هنا هو مساحة اللمس (56×56)، أما الدائرة المرئية فأصغر بكثير
       * وتُرسم في nav-hotspot.css — راجع الملف. */
      arrowStyle: {
        element: (link) => {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "bn8-hotspot";
          const style = link.data?.hotspotStyle;
          const size = link.data?.hotspotSize;
          const angle = link.data?.hotspotAngle;
          if (style) el.classList.add(`bn8-v-${style}`);
          if (["pin", "filled", "ring"].includes(style)) {
            el.classList.add("bn8-oriented");
          }
          if (style === "ring" && link.data?.hotspotGround) {
            el.classList.add("bn8-ground");
          }
          if (size) {
            el.style.setProperty("--bn8-hotspot-size", `${size}px`);
            el.style.setProperty("--bn8-ring-width", `${size}px`);
            el.style.setProperty(
              "--bn8-ring-height",
              `${Math.round((size * 16) / 34)}px`
            );
          }
          if (typeof angle === "number") {
            el.style.setProperty("--bn8-hotspot-angle", `${angle}deg`);
          }
          el.setAttribute("aria-label", "الانتقال إلى هذا المشهد");
          return el;
        },
        size: { width: 56, height: 56 },
      },

      startNodeId,
      nodes: NODES,

      /* اتجاه الكاميرا بعد الوصول إلى المشهد الهدف.
       *
       * سلوك PSV 5.14.3 الافتراضي خاطئ هنا. في setCurrentNode:
       *     const fromLinkPosition = this.__getLinkPosition(fromNode, fromLink);
       *     rotateTo: fromLinkPosition
       *     ... viewer.setPanorama(node.panorama, { position: transitionOptions.rotateTo })
       *
       * أي أنه يعيد استخدام yaw/pitch الخاص بالسهم في المشهد المصدر كموضع
       * للكاميرا داخل المشهد الهدف. لكن كل صورة equirectangular لها أصل yaw
       * مستقل حسب موضع الحياكة (seam)، فنفس الرقم لا يعني نفس الاتجاه
       * الفيزيائي في صورتين مختلفتين — فيصل الزائر ناظرًا إلى جهة عشوائية.
       *
       * الحل: تحديد اتجاه وصول صريح لكل رابط في link.data.destinationView،
       * وإلا استخدام initialView الخاص بالمشهد الهدف في كل دخول، لا في أول
       * تحميل فقط. يمرّر PSV القيم إلى setPanorama ويثبتها عند اكتمال التحميل.
       */
      transitionOptions: (toNode, fromNode, fromLink) => {
        /* destinationView يلغي initialView بالكامل. عند غيابه نعيد تطبيق
         * yaw/pitch/zoom للمشهد الهدف حتى بعد التنقل ذهابًا وإيابًا. */
        const destinationView = fromLink?.data?.targetView || fromLink?.data?.destinationView;
        const resolvedView = destinationView || toNode.sceneView || toNode.initialView;
        const zoomTo = resolvedView?.zoom ??
          (!destinationView ? toNode.viewSettings?.zoom?.initial : undefined);
        return {
          ...(resolvedView
            ? { rotateTo: { yaw: resolvedView.yaw, pitch: resolvedView.pitch } }
            : {}),
          ...(zoomTo != null ? { zoomTo } : {}),
        };
      },
    }),
  ],
});

const tour = viewer.getPlugin(VirtualTourPlugin);
let visitorReady = false;
let explicitZoomIntent = false;

function updatePanoramaDiagnostics() {
  const current = tour.getCurrentNode();
  const panoramaRecord = adaptivePanoramas.find((item) => item.node.id === current?.id);
  const requirements = panoramaRecord
    ? selectSufficientLevel(panoramaRecord.manifestLevels, {
      viewportWidth: viewer.state.size.width,
      viewportHeight: viewer.state.size.height,
      hFov: viewer.state.hFov,
      vFov: viewer.state.vFov,
      maximumLevel: adaptivePolicy.maximumLevel,
      selectionScale: adaptivePolicy.selectionScale,
    })
    : null;
  panoramaDiagnostics.update({
    currentSceneId: current?.id || null,
    deviceHints: {
      deviceMemory: adaptiveHints.deviceMemory,
      hardwareConcurrency: adaptiveHints.hardwareConcurrency,
    },
    dpr: adaptiveHints.dpr,
    hFov: Number(viewer.state.hFov.toFixed(2)),
    orientation: innerWidth >= innerHeight ? "landscape" : "portrait",
    policySelection: requirements,
    preloadPolicy: adaptivePolicy.preloadPolicy,
    vFov: Number(viewer.state.vFov.toFixed(2)),
    viewport: {
      width: viewer.state.size.width,
      height: viewer.state.size.height,
    },
    zoom: Number(viewer.getZoomLevel().toFixed(2)),
  });
}

viewer.addEventListener("ready", () => {
  visitorReady = true;
  panoramaDiagnostics.state.timeToVisiblePanorama =
    Math.round(performance.now() - panoramaStartedAt);
  panoramaDiagnostics.log("visible-panorama");
  updatePanoramaDiagnostics();
});

viewer.container.addEventListener("wheel", () => {
  explicitZoomIntent = true;
}, { passive: true });
viewer.container.addEventListener("touchstart", (event) => {
  if (event.touches.length > 1) explicitZoomIntent = true;
}, { passive: true });
viewer.container.addEventListener("pointerdown", (event) => {
  if (event.target.closest?.(".psv-zoom-button, .psv-zoom-range")) {
    explicitZoomIntent = true;
  }
});

viewer.addEventListener("zoom-updated", () => {
  if (
    visitorReady &&
    explicitZoomIntent &&
    adaptiveHints.saveData &&
    adaptivePolicy.maximumLevel < 2 &&
    viewer.getZoomLevel() >= 90
  ) {
    applyAdaptivePolicy({
      ...adaptivePolicy,
      maximumLevel: 2,
    }, "explicit strong zoom released the Save-Data cap");
  }
  updatePanoramaDiagnostics();
});
viewer.addEventListener("position-updated", updatePanoramaDiagnostics);
tour.addEventListener("node-changed", updatePanoramaDiagnostics);
new ResizeObserver(updatePanoramaDiagnostics).observe(viewer.container);

function createSceneFilmstrip() {
  const root = document.createElement("section");
  root.className = "bn8-filmstrip";
  root.dir = "rtl";
  root.setAttribute("aria-label", "مشاهد الجولة");
  root.innerHTML = `
    <button type="button" class="bn8-filmstrip-toggle" aria-expanded="true"
      aria-label="طي شريط المشاهد" title="طي شريط المشاهد">⌄</button>
    <div class="bn8-filmstrip-scroller" tabindex="0" aria-label="صور مشاهد الجولة">
      <div class="bn8-filmstrip-track"></div>
    </div>`;
  document.body.appendChild(root);

  const toggle = root.querySelector(".bn8-filmstrip-toggle");
  const scroller = root.querySelector(".bn8-filmstrip-scroller");
  const track = root.querySelector(".bn8-filmstrip-track");
  let collapsed = false;
  let renderedOrder = "";
  let drag = null;
  let suppressClickUntil = 0;
  const thumbnailRevisions = new Map();

  const orderedNodes = () => {
    const configured = Array.isArray(TOUR_SETTINGS.filmstrip?.order)
      ? TOUR_SETTINGS.filmstrip.order
      : [];
    const hidden = new Set(TOUR_SETTINGS.filmstrip?.hidden || []);
    const byId = new Map(NODES.map((node) => [node.id, node]));
    return [
      ...configured.map((id) => byId.get(id)).filter(Boolean),
      ...NODES.filter((node) => !configured.includes(node.id)),
    ].filter((node) => !hidden.has(node.id));
  };

  const visitorLabel = (node, index) => {
    const setting = TOUR_SETTINGS.sceneNumbering;
    if (!setting?.enabled) return node.name;
    if (setting.prefixMode === "none") return String(index + 1);
    const language = setting.language === "auto"
      ? (document.documentElement.lang?.toLowerCase().startsWith("ar") ? "ar" : "en")
      : setting.language;
    return `${language === "ar" ? "مشهد" : "Scene"} ${index + 1}`;
  };

  const renderItems = ({ force = false } = {}) => {
    const nodes = orderedNodes();
    const order = nodes.map((node) => node.id).join("|");
    if (!force && order === renderedOrder) return;
    renderedOrder = order;
    track.innerHTML = nodes.map((node, index) => `
      <button type="button" class="bn8-filmstrip-item" data-node-id="${node.id}"
        aria-label="انتقل إلى ${visitorLabel(node, index)}" title="${visitorLabel(node, index)}">
        <img src="${node.thumbnail}${thumbnailRevisions.has(node.id) ? `${node.thumbnail.includes("?") ? "&" : "?"}draft-thumb=${thumbnailRevisions.get(node.id)}` : ""}" alt="" width="160" height="80"
          loading="lazy" decoding="async" fetchpriority="low" draggable="false">
        <span>${visitorLabel(node, index)}</span>
      </button>`).join("");
  };

  const updateActive = ({ immediate = false } = {}) => {
    const currentId = tour.getCurrentNode()?.id;
    const items = track.querySelectorAll(".bn8-filmstrip-item");
    let active = null;
    items.forEach((item) => {
      const isActive = item.dataset.nodeId === currentId;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-current", isActive ? "true" : "false");
      if (isActive) active = item;
    });
    if (active && !collapsed) {
      active.scrollIntoView({
        behavior: immediate ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  };

  const update = ({ immediate = false, refreshThumbnails = false, refreshThumbnailId = null } = {}) => {
    const enabled = TOUR_SETTINGS.filmstrip?.enabled !== false;
    root.hidden = !enabled;
    if (!enabled) return;
    if (refreshThumbnailId) thumbnailRevisions.set(refreshThumbnailId, (thumbnailRevisions.get(refreshThumbnailId) || 0) + 1);
    renderItems({ force: refreshThumbnails || !!refreshThumbnailId });
    updateActive({ immediate });
  };

  toggle.addEventListener("click", () => {
    collapsed = !collapsed;
    root.classList.toggle("is-collapsed", collapsed);
    toggle.textContent = collapsed ? "⌃" : "⌄";
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", collapsed ? "فتح شريط المشاهد" : "طي شريط المشاهد");
    toggle.title = collapsed ? "فتح شريط المشاهد" : "طي شريط المشاهد";
    if (!collapsed) updateActive({ immediate: true });
  });

  track.addEventListener("click", (event) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const item = event.target.closest(".bn8-filmstrip-item");
    if (!item) return;
    const nodeId = item.dataset.nodeId;
    if (!nodeId || nodeId === tour.getCurrentNode()?.id) return;
    /* لا نمرر fromLink عمدًا: النقر على المصغّر دخول مباشر، لذلك يطبّق
     * transitionOptions العرض الابتدائي للمشهد ولا يلمس destinationView. */
    Promise.resolve(tour.setCurrentNode(nodeId, null, null)).catch((error) => {
      console.warn("تعذّر الانتقال من شريط المشاهد.", error);
    });
  });

  scroller.addEventListener("wheel", (event) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    scroller.scrollLeft += event.deltaY;
    event.preventDefault();
  }, { passive: false });

  scroller.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    /* أخذ pointer capture عند النقر العادي قد يعيد توجيه click إلى
     * scroller بدل زر المصغّر. لا نأخذه إلا بعد بدء سحب حقيقي. */
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrollLeft: scroller.scrollLeft,
      moved: false,
    };
  });
  scroller.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    if (!drag.moved && Math.hypot(delta, event.clientY - drag.y) > 8) {
      drag.moved = true;
      scroller.setPointerCapture(event.pointerId);
    }
    if (drag.moved) {
      scroller.classList.add("is-dragging");
      scroller.scrollLeft = drag.scrollLeft - delta;
      event.preventDefault();
    }
  });
  const stopDrag = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moved) suppressClickUntil = performance.now() + 300;
    drag = null;
    scroller.classList.remove("is-dragging");
    if (scroller.hasPointerCapture(event.pointerId)) scroller.releasePointerCapture(event.pointerId);
  };
  scroller.addEventListener("pointerup", stopDrag);
  scroller.addEventListener("pointercancel", stopDrag);

  tour.addEventListener("node-changed", () => updateActive());
  viewer.addEventListener("ready", () => update({ immediate: true }));
  update({ immediate: true });

  return { root, update, updateActive };
}

const sceneFilmstrip = createSceneFilmstrip();

function createNadirCover() {
  const geometry = new CircleGeometry(1, 96);
  const material = new MeshBasicMaterial({
    color: 0x000000,
    side: DoubleSide,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "beit-nhar-8-nadir-cover";
  mesh.raycast = () => {};
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 10;
  mesh.visible = false;
  viewer.renderer.addObject(mesh);

  const imageCache = new Map();
  let updateToken = 0;
  let activeTexture = null;

  const loadImage = (src) => {
    if (!imageCache.has(src)) {
      imageCache.set(src, new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
      }));
    }
    return imageCache.get(src);
  };

  const clearTexture = () => {
    if (activeTexture) activeTexture.dispose();
    activeTexture = null;
    material.map = null;
  };

  /* نبني خامة دائرية من البكسلات الواقعة فعلًا أسفل الرقعة. التحويل عبر
   * dataHelper يطبّق sphereCorrection وبيانات القص، لذلك تبقى الخامة في
   * القاع الحقيقي للصورة بعد تصحيح pitch/roll ولا تصبح دائرة شاشة ثابتة. */
  const buildBlurTexture = async (node, settings, token) => {
    const image = await loadImage(node.panorama);
    if (token !== updateToken || tour.getCurrentNode()?.id !== node.id) return null;

    const sourceWidth = Math.min(2048, image.naturalWidth);
    const sourceHeight = Math.max(1, Math.round(image.naturalHeight * sourceWidth / image.naturalWidth));
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = sourceWidth;
    sourceCanvas.height = sourceHeight;
    const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
    sourceContext.drawImage(image, 0, 0, sourceWidth, sourceHeight);
    const source = sourceContext.getImageData(0, 0, sourceWidth, sourceHeight).data;

    const size = 256;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = size;
    sampleCanvas.height = size;
    const sampleContext = sampleCanvas.getContext("2d");
    const output = sampleContext.createImageData(size, size);
    const pixels = output.data;
    const halfAngle = Math.min(90, Math.max(2, settings.diameter)) * Math.PI / 360;
    const tangent = Math.tan(halfAngle);
    const fallback = /^#[0-9a-f]{6}$/i.test(settings.color) ? settings.color : "#000000";
    const fallbackRgb = [
      Number.parseInt(fallback.slice(1, 3), 16),
      Number.parseInt(fallback.slice(3, 5), 16),
      Number.parseInt(fallback.slice(5, 7), 16),
    ];

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const planeX = ((x + 0.5) / size - 0.5) * 2 * tangent;
        const planeZ = -(((y + 0.5) / size - 0.5) * 2 * tangent);
        const length = Math.hypot(planeX, 1, planeZ);
        const pitch = Math.asin(-1 / length);
        const yaw = Math.atan2(-planeX, planeZ);
        const texture = viewer.dataHelper.sphericalCoordsToTextureCoords({ yaw, pitch });
        const to = (y * size + x) * 4;
        if (texture.textureX == null || texture.textureY == null) {
          pixels[to] = fallbackRgb[0];
          pixels[to + 1] = fallbackRgb[1];
          pixels[to + 2] = fallbackRgb[2];
          pixels[to + 3] = 255;
          continue;
        }
        const sourceX = Math.min(
          sourceWidth - 1,
          Math.max(0, Math.floor(texture.textureX / image.naturalWidth * sourceWidth))
        );
        const sourceY = Math.min(
          sourceHeight - 1,
          Math.max(0, Math.floor(texture.textureY / image.naturalHeight * sourceHeight))
        );
        const from = (sourceY * sourceWidth + sourceX) * 4;
        pixels[to] = source[from];
        pixels[to + 1] = source[from + 1];
        pixels[to + 2] = source[from + 2];
        pixels[to + 3] = 255;
      }
    }
    sampleContext.putImageData(output, 0, 0);

    const resultCanvas = document.createElement("canvas");
    resultCanvas.width = size;
    resultCanvas.height = size;
    const resultContext = resultCanvas.getContext("2d");
    resultContext.filter = `blur(${Math.max(0, settings.blurStrength)}px)`;
    /* نرسم خارج الحافة قليلًا كي لا يسحب blur الشفافية السوداء إلى الداخل. */
    const padding = Math.ceil(Math.max(0, settings.blurStrength) * 2);
    resultContext.drawImage(
      sampleCanvas,
      -padding,
      -padding,
      size + padding * 2,
      size + padding * 2
    );
    resultContext.filter = "none";

    const feather = Math.min(40, Math.max(0, settings.feather)) / 100;
    if (feather > 0) {
      resultContext.globalCompositeOperation = "destination-in";
      const mask = resultContext.createRadialGradient(
        size / 2, size / 2, size * 0.5 * (1 - feather),
        size / 2, size / 2, size * 0.5
      );
      mask.addColorStop(0, "rgba(0,0,0,1)");
      mask.addColorStop(1, "rgba(0,0,0,0)");
      resultContext.fillStyle = mask;
      resultContext.fillRect(0, 0, size, size);
      resultContext.globalCompositeOperation = "source-over";
    }

    const texture = new CanvasTexture(resultCanvas);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    return texture;
  };

  const update = async () => {
    const token = ++updateToken;
    const node = tour.getCurrentNode();
    const global = TOUR_SETTINGS.nadirCover;
    const scene = node?.nadirCover;
    const enabled = !!global.enabled && !scene?.disabled;
    const effective = {
      diameter: scene?.diameter ?? global.diameter,
      mode: scene?.mode ?? global.mode ?? "solid",
      color: scene?.color ?? global.color ?? "#000000",
      blurStrength: scene?.blurStrength ?? global.blurStrength ?? 12,
      feather: scene?.feather ?? global.feather ?? 8,
    };
    const diameter = effective.diameter;
    const halfAngle = (Math.min(90, Math.max(2, diameter)) * Math.PI) / 360;
    const insetRadius = 9.85;
    mesh.position.set(0, -insetRadius * Math.cos(halfAngle), 0);
    const radius = insetRadius * Math.sin(halfAngle);
    mesh.scale.set(radius, radius, radius);
    mesh.visible = enabled;
    if (!enabled || effective.mode !== "blur") {
      clearTexture();
      material.color.set(effective.color);
      material.transparent = false;
      material.needsUpdate = true;
    } else if (node) {
      mesh.visible = false;
      try {
        const texture = await buildBlurTexture(node, effective, token);
        if (!texture || token !== updateToken) {
          texture?.dispose();
          return;
        }
        clearTexture();
        activeTexture = texture;
        material.map = texture;
        material.color.set("#ffffff");
        material.transparent = effective.feather > 0;
        material.needsUpdate = true;
        mesh.visible = true;
      } catch (error) {
        console.warn("تعذّر إنشاء خامة تمويه غطاء القاع.", error);
        if (token !== updateToken) return;
        clearTexture();
        material.color.set(effective.color);
        material.transparent = false;
        material.needsUpdate = true;
        mesh.visible = true;
      }
    }
    viewer.needsUpdate();
  };

  tour.addEventListener("node-changed", update);
  viewer.addEventListener("ready", update);

  return { update, mesh };
}

const nadirCover = createNadirCover();

let enforcingPitch = false;
viewer.addEventListener("position-updated", () => {
  if (enforcingPitch) return;
  const limit = tour.getCurrentNode()?.viewSettings?.pitchLimit;
  if (!limit?.enabled) return;
  const up = ((limit.up ?? limit.degrees ?? 90) * Math.PI) / 180;
  const down = ((limit.down ?? limit.degrees ?? 90) * Math.PI) / 180;
  const position = viewer.getPosition();
  const pitch = Math.min(up, Math.max(-down, position.pitch));
  if (Math.abs(pitch - position.pitch) > 0.00001) {
    enforcingPitch = true;
    viewer.rotate({ yaw: position.yaw, pitch });
    enforcingPitch = false;
  }
});

let enforcingZoom = false;
viewer.addEventListener("zoom-updated", () => {
  if (enforcingZoom) return;
  const zoom = tour.getCurrentNode()?.viewSettings?.zoom;
  if (!zoom) return;
  const current = viewer.getZoomLevel();
  const clamped = Math.min(zoom.max, Math.max(zoom.min, current));
  if (Math.abs(clamped - current) > 0.01) {
    enforcingZoom = true;
    viewer.zoom(clamped);
    enforcingZoom = false;
  }
});

tour.addEventListener("node-changed", () => {
  const settings = tour.getCurrentNode()?.viewSettings;
  if (!settings) return;
  const zoom = settings.zoom;
  if (zoom) viewer.zoom(Math.min(zoom.max, Math.max(zoom.min, viewer.getZoomLevel())));
  const limit = settings.pitchLimit;
  if (limit?.enabled) {
    const up = ((limit.up ?? limit.degrees ?? 90) * Math.PI) / 180;
    const down = ((limit.down ?? limit.degrees ?? 90) * Math.PI) / 180;
    const position = viewer.getPosition();
    viewer.rotate({
      yaw: position.yaw,
      pitch: Math.min(up, Math.max(-down, position.pitch)),
    });
  }
});

/* ---------------------------------------------------------------------------
 * محمّل محرر الأسهم — احذف هذه الكتلة وحدها لإزالة المحرر نهائيًا.
 * بدون ?edit=1 لا تُطلب حزمة المحرر ولا ملف CSS الخاص به.
 * ------------------------------------------------------------------------- */
if (!__BN8_VISITOR_ONLY__ && new URLSearchParams(location.search).get("edit") === "1") {
  import("./arrow-editor.js").then(({ initArrowEditor }) => {
    initArrowEditor({
      viewer,
      tour,
      nodes: NODES,
      tourSettings: TOUR_SETTINGS,
      nadirCover,
      sceneFilmstrip,
      publishedConfig: PUBLISHED_CONFIG,
    });
  });
}
