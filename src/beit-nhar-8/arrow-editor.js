import qrcode from "qrcode-generator";
import { copyLanUrl, selectLanAddress } from "./lan-network.js";
import {
  allocateSceneId,
  buildSceneObject,
  buildUnusedSceneAdditions,
  countAddableUnusedImages,
  createSaveRevisionTracker,
  sceneNameFromFilename,
} from "./editor-actions.js";
import {
  analyzeTourConfiguration,
  cloneTourConfiguration,
  HOTSPOT_ANGLE_MAX,
  TOUR_CONFIG_VERSION,
  validateTourConfiguration,
} from "./tour-config.js";

/* تمييز المضيف: loopback يسمح بكل شيء (بما فيه النشر). عنوان LAN خاص موثوق يسمح
 * بواجهات المحرر غير المدمّرة فقط (حين يُفعّل الخادم BN8_LAN_EDITOR=1). النشر والحذف
 * يبقيان على المضيف المحلي (loopback) دائمًا، ويفرضه الخادم بصرف النظر عن الواجهة. */
const LOOPBACK_EDITOR_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", "::1"];
const isLoopbackHostname = (hostname = location.hostname) => LOOPBACK_EDITOR_HOSTS.includes(hostname);
const isPrivateLanHostname = (hostname = location.hostname) =>
  /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(hostname);
const isLocalEditorHostname = (hostname = location.hostname) =>
  isLoopbackHostname(hostname) || isPrivateLanHostname(hostname);

export function buildQrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 4;
  const size = count + margin * 2;
  let cells = "";
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) cells += `<rect x="${col + margin}" y="${row + margin}" width="1" height="1"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="رمز QR لفتح رابط محرر الشبكة المحلية"><rect width="${size}" height="${size}" fill="#ffffff"/><g fill="#000000">${cells}</g></svg>`;
}

/**
 * محرر الأسهم البصري — يُحمّل كسْرًا مستقلًا (lazy chunk) عند ?edit=1 فقط.
 *
 * البنية مقسّمة إلى ثلاث طبقات حتى يسهل توسيعها لاحقًا إلى محرر شبيه بـ Kuula
 * (إضافة روابط متعددة، اختيار مشهد الوجهة، حذف رابط، تصدير كل المصفوفات،
 *  تحرير أسماء المشاهد والعرض الابتدائي والمصغّرات):
 *
 *   1) createTourModel(nodes)  — طبقة البيانات. كل تعديل على الجولة يمرّ من هنا.
 *   2) createNavigationGuard() — التحكم في متى يُسمح بالانتقال بين المشاهد.
 *   3) createPanel()           — طبقة الواجهة. تقرأ من الموديل وتستدعي أوامره.
 *
 * لا شيء هنا يعرف عن تفاصيل PSV سوى ما يصل عبر initArrowEditor().
 */

const CSS_HREF = "./arrow-editor.css";
const INITIAL_VIEWS_KEY = "saffha:beit-nhar-8:initial-views";
const HOTSPOTS_KEY = "saffha:beit-nhar-8:hotspots";
const SCENE_SETTINGS_KEY = "saffha:beit-nhar-8:scene-settings";
const NADIR_SETTINGS_KEY = "saffha:beit-nhar-8:nadir-cover";
const FILMSTRIP_SETTINGS_KEY = "saffha:beit-nhar-8:filmstrip";
const DRAFT_CONFIG_KEY = "saffha:beit-nhar-8:draft-config-v1";
const DRAFT_SNAPSHOTS_KEY = "saffha:beit-nhar-8:draft-snapshots-v1";
const DRAFT_SNAPSHOT_LIMIT = 15;
const EDITOR_ACCORDION_KEY = "saffha:beit-nhar-8:editor-accordion-v1";
const EDITOR_TAB_KEY = "saffha:beit-nhar-8:editor-tab-v1";
const EDITOR_WIDTH_KEY = "saffha:beit-nhar-8:editor-width-v1";
const EDITOR_COLLAPSED_KEY = "saffha:beit-nhar-8:editor-collapsed-v1";
const EDITOR_WIDTH_DEFAULT = 380;
const EDITOR_WIDTH_MIN = 320;
const EDITOR_WIDTH_MAX = 560;
const EDITOR_COLLAPSED_WIDTH = 52;
const EDITOR_DOCK_BREAKPOINT = 1040;
const EDITOR_MIN_VIEWER_WIDTH = 640;

const ACCORDION_SECTIONS = [
  { id: "publish", label: "النشر والفحص", open: true },
  { id: "validation", label: "التحقق من الجولة", open: true },
  { id: "connectivity", label: "ترابط المشاهد", open: true },
  { id: "current-scene", label: "المشهد الحالي", open: true },
  { id: "hotspots", label: "النقاط التفاعلية", open: true },
  { id: "appearance", label: "مظهر النقطة", open: true },
  { id: "destination", label: "الوجهة واتجاه الوصول", open: true },
  { id: "scene-view", label: "إعدادات عرض المشهد", open: true },
  { id: "thumbnail", label: "صورة الشريط السفلي", open: true },
  { id: "filmstrip", label: "الشريط السفلي وترقيم المشاهد", open: true },
  { id: "tiles", label: "Tiles", open: true },
  { id: "images", label: "الصور والمشاهد", open: true },
  { id: "nadir", label: "غطاء أسفل الصورة", open: true },
  { id: "technical", label: "أدوات تقنية", open: true },
];

const EDITOR_TABS = [
  { id: "edit", label: "التحرير", sections: ["current-scene", "hotspots", "destination", "appearance"] },
  { id: "scenes", label: "المشاهد", sections: ["scene-view", "thumbnail", "filmstrip", "nadir"] },
  { id: "assets", label: "الصور والملفات", sections: ["tiles", "images"] },
  { id: "inspection", label: "الفحص", sections: ["publish", "validation", "connectivity", "technical"] },
];

const DEFAULT_SCENE_SETTINGS = Object.freeze({
  zoom: { initial: 50, min: 0, max: 100 },
  pitchLimit: { enabled: false, up: 90, down: 90 },
  levelCorrection: { pitch: 0, roll: 0 },
  verticalAlign: 0,
});

const HOTSPOT_VARIANTS = [
  { id: "ring", label: "حلقة نابضة" },
  { id: "filled", label: "دائرة ممتلئة" },
  { id: "pin", label: "دبوس موقع" },
  { id: "door", label: "بوابة" },
];

const toDeg = (rad) => +((rad * 180) / Math.PI).toFixed(2);
const norm360 = (d) => +(((d % 360) + 360) % 360).toFixed(2);
const normaliseHotspotPosition = (yaw, pitch) => ({
  yaw: +((((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).toFixed(6)),
  pitch: +(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch)).toFixed(6)),
});
const hotspotPositionDegrees = (value, wrap = false) => {
  const degrees = typeof value === "string" && value.includes("deg")
    ? Number.parseFloat(value)
    : toDeg(Number(value));
  return wrap ? norm360(degrees) : degrees;
};
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const clampHotspotAngle = (value) => {
  const angle = Number(value);
  return Number.isFinite(angle) ? Math.min(HOTSPOT_ANGLE_MAX, Math.max(0, angle)) : 0;
};

function isRecoverableDraft(draft) {
  return !!draft && typeof draft === "object" && Array.isArray(draft.scenes) &&
    draft.scenes.length > 0 && draft.scenes.every((scene) => scene && typeof scene.id === "string") &&
    !!draft.tourSettings && typeof draft.tourSettings === "object";
}

/* يكتشف صيغة نسخة احتياطية مستوردة: مسودة خام (المفاتيح العليا مباشرة) أو
 * صيغة مغلّفة (المسودة داخل حقل معروف). لا نطبّق أي شيء هنا — مجرد استخراج آمن. */
function extractImportedDraft(parsed) {
  if (isRecoverableDraft(parsed)) return { format: "raw", draft: parsed };
  if (parsed && typeof parsed === "object") {
    for (const key of ["config", "draft", "tour", "data"]) {
      if (isRecoverableDraft(parsed[key])) return { format: "wrapped", draft: parsed[key] };
    }
  }
  return { format: "unknown", draft: null };
}

/* يرفض المسارات غير الآمنة قبل الاستعادة: يجب أن تبدأ داخل جذر صور Beit Nhar 8،
 * دون تجاوز المسار (..) أو فواصل ويندوز أو مسارات نظام مطلقة. */
function unsafeImportedAssetPaths(draft) {
  const bad = [];
  const unsafe = (value, prefix) =>
    typeof value !== "string" || value.includes("..") || value.includes("\\") || !value.startsWith(prefix);
  for (const scene of Array.isArray(draft?.scenes) ? draft.scenes : []) {
    const id = typeof scene?.id === "string" ? scene.id : "?";
    if (unsafe(scene?.panorama, "/images/beit-nhar-8/")) bad.push(`${id}.panorama`);
    if (unsafe(scene?.thumbnail, "/images/beit-nhar-8/")) bad.push(`${id}.thumbnail`);
    if (scene?.tiles?.manifest != null && unsafe(scene.tiles.manifest, "/images/beit-nhar-8/tiles/")) {
      bad.push(`${id}.tiles.manifest`);
    }
  }
  return bad;
}

function loadDraftConfiguration() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_CONFIG_KEY) || "null");
    if (isRecoverableDraft(draft)) return draft;
  } catch { /* جرّب اللقطات الاحتياطية أدناه. */ }
  try {
    const snapshots = JSON.parse(localStorage.getItem(DRAFT_SNAPSHOTS_KEY) || "[]");
    if (!Array.isArray(snapshots)) return null;
    for (let index = snapshots.length - 1; index >= 0; index -= 1) {
      const draft = snapshots[index]?.draft ?? snapshots[index];
      if (isRecoverableDraft(draft)) return draft;
    }
  } catch { /* لا توجد لقطة قابلة للاستعادة. */ }
  return null;
}

async function loadServerDraftConfiguration() {
  if (!isLocalEditorHostname(location.hostname)) return null;
  try {
    const response = await fetch("/__beit-nhar-8/draft", {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const result = await response.json();
    return isRecoverableDraft(result?.config) ? result.config : null;
  } catch {
    return null;
  }
}

function persistDraftConfiguration(config) {
  const serialized = JSON.stringify(config);
  try {
    const previousSerialized = localStorage.getItem(DRAFT_CONFIG_KEY);
    localStorage.setItem(DRAFT_CONFIG_KEY, serialized);
    try {
      const stored = JSON.parse(localStorage.getItem(DRAFT_SNAPSHOTS_KEY) || "[]");
      const snapshots = Array.isArray(stored) ? stored.filter((item) => isRecoverableDraft(item?.draft)) : [];
      const appendSnapshot = (draftSerialized) => {
        if (!draftSerialized) return;
        try {
          const draft = JSON.parse(draftSerialized);
          if (!isRecoverableDraft(draft)) return;
          if (JSON.stringify(snapshots.at(-1)?.draft) !== draftSerialized) {
            snapshots.push({ timestamp: new Date().toISOString(), draft });
          }
        } catch { /* تجاهل القيمة التالفة واحتفظ باللقطات السليمة. */ }
      };
      appendSnapshot(previousSerialized);
      appendSnapshot(serialized);
      localStorage.setItem(DRAFT_SNAPSHOTS_KEY, JSON.stringify(snapshots.slice(-DRAFT_SNAPSHOT_LIMIT)));
    } catch { /* نجاح المفتاح الأساسي يكفي لاعتبار الحفظ المحلي ناجحًا. */ }
    return true;
  } catch {
    return false;
  }
}

function viewerSafeLinks(model, nodeId) {
  return cloneTourConfiguration(model.listLinks(nodeId).filter((link) =>
    link && link.nodeId !== nodeId && model.getNode(link.nodeId) &&
    link.position && link.position.yaw != null && link.position.pitch != null));
}

function viewerSafeNodes(model) {
  return model.nodes.map((node) => ({
    ...cloneTourConfiguration(node),
    links: viewerSafeLinks(model, node.id),
  }));
}

function applyDraftConfiguration(config, nodes, tourSettings) {
  const copy = cloneTourConfiguration(config);
  const draftScenes = new Map(copy.scenes.map((scene) => [scene.id, scene]));
  for (const node of nodes) {
    const draft = draftScenes.get(node.id);
    if (!draft) continue;
    /* نحافظ على مرجع الكائن الذي خزّنه PSV في datasource، ونستبدل محتواه
     * كي تستخدم معاينة المسودة initialView وبقية الإعدادات فعلًا. */
    for (const key of [
      "name", "panorama", "thumbnail", "panoData", "initialView", "sceneView", "thumbnailView", "viewSettings",
      "nadirCover", "links", "sphereCorrection",
    ]) {
      delete node[key];
    }
    Object.assign(node, draft);
  }
  for (const key of Object.keys(tourSettings)) delete tourSettings[key];
  Object.assign(tourSettings, copy.tourSettings);
}

function loadInitialViews(nodes) {
  try {
    const saved = JSON.parse(localStorage.getItem(INITIAL_VIEWS_KEY) || "{}");
    for (const node of nodes) {
      if (saved[node.id]) node.initialView = saved[node.id];
    }
  } catch {
    // التخزين قد يكون محجوبًا؛ يبقى المحرر عاملًا في الذاكرة.
  }
}

function persistInitialViews(nodes) {
  try {
    const saved = Object.fromEntries(
      nodes.filter((node) => node.initialView).map((node) => [node.id, node.initialView])
    );
    localStorage.setItem(INITIAL_VIEWS_KEY, JSON.stringify(saved));
  } catch {
    // لا حاجة لإيقاف التحرير إن تعذّر التخزين المحلي.
  }
}

function loadHotspots(nodes) {
  try {
    const saved = JSON.parse(localStorage.getItem(HOTSPOTS_KEY) || "null");
    if (!saved) return;
    for (const node of nodes) {
      if (Array.isArray(saved[node.id])) node.links = saved[node.id];
    }
  } catch {
    // البيانات الأصلية تبقى المصدر الاحتياطي إن تعذّر التخزين.
  }
}

function persistHotspots(nodes) {
  try {
    const saved = Object.fromEntries(nodes.map((node) => [node.id, node.links || []]));
    localStorage.setItem(HOTSPOTS_KEY, JSON.stringify(saved));
  } catch {
    // لا نوقف المحرر إن كان التخزين المحلي محجوبًا.
  }
}

function normaliseSceneSettings(settings = {}) {
  const legacyPitch = settings.pitchLimit?.degrees;
  return {
    zoom: { ...DEFAULT_SCENE_SETTINGS.zoom, ...settings.zoom },
    pitchLimit: {
      enabled: settings.pitchLimit?.enabled ?? DEFAULT_SCENE_SETTINGS.pitchLimit.enabled,
      up: settings.pitchLimit?.up ?? legacyPitch ?? DEFAULT_SCENE_SETTINGS.pitchLimit.up,
      down: settings.pitchLimit?.down ?? legacyPitch ?? DEFAULT_SCENE_SETTINGS.pitchLimit.down,
    },
    levelCorrection: {
      ...DEFAULT_SCENE_SETTINGS.levelCorrection,
      ...settings.levelCorrection,
    },
    verticalAlign: settings.verticalAlign ?? DEFAULT_SCENE_SETTINGS.verticalAlign,
  };
}

function loadSceneSettings(nodes) {
  try {
    const saved = JSON.parse(localStorage.getItem(SCENE_SETTINGS_KEY) || "{}");
    for (const node of nodes) {
      if (saved[node.id]) node.viewSettings = normaliseSceneSettings(saved[node.id]);
    }
  } catch {
    // تبقى الإعدادات المصدّرة داخل NODES هي المصدر الاحتياطي.
  }
}

function persistSceneSettings(nodes) {
  try {
    const saved = Object.fromEntries(
      nodes
        .filter((node) => node.viewSettings)
        .map((node) => [node.id, normaliseSceneSettings(node.viewSettings)])
    );
    localStorage.setItem(SCENE_SETTINGS_KEY, JSON.stringify(saved));
  } catch {
    // لا نوقف المعاينة الحية إن كان التخزين المحلي محجوبًا.
  }
}

function isPartialPanorama(node) {
  const p = node?.panoData;
  return !!(
    p &&
    typeof p === "object" &&
    Number.isFinite(p.fullHeight) &&
    Number.isFinite(p.croppedHeight) &&
    p.croppedHeight < p.fullHeight
  );
}

function loadNadirSettings(nodes, tourSettings) {
  try {
    const saved = JSON.parse(localStorage.getItem(NADIR_SETTINGS_KEY) || "null");
    if (!saved) return;
    if (saved.global) Object.assign(tourSettings.nadirCover, saved.global);
    for (const node of nodes) {
      if (saved.scenes?.[node.id]) node.nadirCover = { ...saved.scenes[node.id] };
    }
  } catch {
    // تبقى إعدادات الجولة المصدّرة هي المصدر الاحتياطي.
  }
}

function persistNadirSettings(nodes, tourSettings) {
  try {
    const scenes = Object.fromEntries(
      nodes.filter((node) => node.nadirCover).map((node) => [node.id, node.nadirCover])
    );
    localStorage.setItem(
      NADIR_SETTINGS_KEY,
      JSON.stringify({ global: tourSettings.nadirCover, scenes })
    );
  } catch {
    // المعاينة الحية تبقى عاملة إن تعذّر التخزين المحلي.
  }
}

function normaliseFilmstripSettings(nodes, settings = {}) {
  const nodeIds = nodes.map((node) => node.id);
  const savedOrder = Array.isArray(settings.order) ? settings.order : [];
  return {
    enabled: settings.enabled !== false,
    hidden: Array.isArray(settings.hidden) ? settings.hidden.filter((id) => nodeIds.includes(id)) : [],
    order: [
      ...savedOrder.filter((id, index) => nodeIds.includes(id) && savedOrder.indexOf(id) === index),
      ...nodeIds.filter((id) => !savedOrder.includes(id)),
    ],
  };
}

function loadFilmstripSettings(nodes, tourSettings) {
  try {
    const saved = JSON.parse(localStorage.getItem(FILMSTRIP_SETTINGS_KEY) || "null");
    tourSettings.filmstrip = normaliseFilmstripSettings(
      nodes,
      saved || tourSettings.filmstrip
    );
  } catch {
    tourSettings.filmstrip = normaliseFilmstripSettings(nodes, tourSettings.filmstrip);
  }
}

function persistFilmstripSettings(nodes, tourSettings) {
  try {
    localStorage.setItem(
      FILMSTRIP_SETTINGS_KEY,
      JSON.stringify(normaliseFilmstripSettings(nodes, tourSettings.filmstrip))
    );
  } catch {
    // تبقى المعاينة والتصدير عاملين إن تعذّر التخزين المحلي.
  }
}

/* ---------------------------------------------------------------------------
 * 1) طبقة البيانات — NODES هي المصدر الوحيد للحقيقة.
 *    كل مشهد يدعم صفر أو رابطًا واحدًا أو عدة روابط.
 * ------------------------------------------------------------------------- */
export function createTourModel(nodes, tourSettings, baseConfiguration) {
  const model = {
    nodes,

    getNode(id) {
      return nodes.find((n) => n.id === id) || null;
    },

    /** يعيد دائمًا مصفوفة — حتى لو لم يُعرَّف links في المشهد. */
    listLinks(nodeId) {
      const node = model.getNode(nodeId);
      if (!node) return [];
      if (!Array.isArray(node.links)) node.links = [];
      return node.links;
    },

    listNodeIds() {
      return nodes.map((n) => n.id);
    },

    replaceConfiguration(config) {
      const copy = cloneTourConfiguration(config);
      nodes.splice(0, nodes.length, ...copy.scenes);
      for (const key of Object.keys(tourSettings)) delete tourSettings[key];
      Object.assign(tourSettings, copy.tourSettings);
      return nodes;
    },

    /** وجهات ممكنة لرابط جديد (لواجهة الإضافة مستقبلًا). */
    availableTargets(nodeId) {
      return model.listNodeIds().filter((id) => id !== nodeId);
    },

    setLinkPosition(nodeId, index, position) {
      const links = model.listLinks(nodeId);
      const link = links[index];
      if (!link) return null;
      link.position = position;
      return link;
    },

    /** يغيّر الوجهة فقط؛ يبقي position وtargetView كما هما. */
    setLinkTarget(nodeId, index, targetNodeId) {
      const link = model.listLinks(nodeId)[index];
      if (!link || !model.getNode(targetNodeId)) return null;
      link.nodeId = targetNodeId;
      return link;
    },

    /* اتجاه الكاميرا بعد الوصول إلى المشهد الهدف.
     * يُخزَّن على الرابط المصدر في link.data.destinationView، ويُقرأ في
     * viewer.js عبر transitionOptions -> rotateTo.
     * منفصل تمامًا عن link.position لأن كل صورة لها أصل yaw مستقل. */
    getDestinationView(nodeId, index) {
      const data = model.listLinks(nodeId)[index]?.data;
      return data?.targetView ?? data?.destinationView ?? null;
    },

    setDestinationView(nodeId, index, view) {
      const link = model.listLinks(nodeId)[index];
      if (!link) return null;
      if (!link.data) link.data = {};
      link.data.targetView = view;
      delete link.data.destinationView;
      return link;
    },

    clearDestinationView(nodeId, index) {
      const link = model.listLinks(nodeId)[index];
      if (!link?.data) return false;
      delete link.data.targetView;
      delete link.data.destinationView;
      if (!Object.keys(link.data).length) delete link.data;
      return true;
    },

    getHotspotAppearance(nodeId, index) {
      const link = model.listLinks(nodeId)[index];
      const style = link?.data?.hotspotStyle || "filled";
      const ground = link?.data?.hotspotGround ?? true;
      return {
        style,
        size: link?.data?.hotspotSize || 34,
        ground,
        orientation:
          link?.data?.hotspotOrientation || (style === "ring" && ground ? "angled" : "vertical"),
        angle: clampHotspotAngle(
          link?.data?.hotspotAngle ?? (style === "ring" && ground ? 45 : 0)
        ),
      };
    },

    setHotspotAppearance(nodeId, index, appearance) {
      const link = model.listLinks(nodeId)[index];
      if (!link) return null;
      if (!link.data) link.data = {};
      if (appearance.style) link.data.hotspotStyle = appearance.style;
      if (appearance.size) link.data.hotspotSize = appearance.size;
      if (typeof appearance.ground === "boolean") {
        link.data.hotspotGround = appearance.ground;
      }
      if (appearance.orientation) {
        link.data.hotspotOrientation = appearance.orientation;
      }
      if (typeof appearance.angle === "number") {
        link.data.hotspotAngle = clampHotspotAngle(appearance.angle);
      }
      return link;
    },

    listEditableNavigationHotspots() {
      const editable = [];
      for (const node of nodes) {
        if (!Array.isArray(node?.links)) continue;
        node.links.forEach((link, index) => {
          if (!link || typeof link !== "object" || Array.isArray(link)) return;
          if (typeof link.nodeId !== "string" || !model.getNode(link.nodeId)) return;
          if (!link.position || typeof link.position !== "object" || Array.isArray(link.position)) return;
          if (link.data != null && (typeof link.data !== "object" || Array.isArray(link.data))) return;
          if (link.data?.hotspotType != null && link.data.hotspotType !== "navigation") return;
          editable.push({ node, link, index });
        });
      }
      return editable;
    },

    applyHotspotSizeToAll(size) {
      const value = Math.min(90, Math.max(20, Number(size)));
      const hotspots = model.listEditableNavigationHotspots();
      for (const { link } of hotspots) {
        if (!link.data) link.data = {};
        link.data.hotspotSize = value;
      }
      return hotspots.length;
    },

    applyHotspotAngleToAll(angle) {
      const value = clampHotspotAngle(angle);
      const hotspots = model.listEditableNavigationHotspots();
      for (const { link } of hotspots) {
        if (!link.data) link.data = {};
        link.data.hotspotAngle = value;
      }
      return hotspots.length;
    },

    getInitialView(nodeId) {
      const node = model.getNode(nodeId);
      return node?.sceneView ?? node?.initialView ?? null;
    },

    setInitialView(nodeId, view) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      node.sceneView = view;
      return view;
    },

    clearInitialView(nodeId) {
      const node = model.getNode(nodeId);
      if (!node?.sceneView && !node?.initialView) return false;
      delete node.sceneView;
      delete node.initialView;
      return true;
    },

    getSceneSettings(nodeId) {
      const node = model.getNode(nodeId);
      return normaliseSceneSettings(node?.viewSettings);
    },

    setSceneSettings(nodeId, settings) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      const normalised = normaliseSceneSettings(settings);
      if (JSON.stringify(normalised) === JSON.stringify(DEFAULT_SCENE_SETTINGS)) {
        delete node.viewSettings;
      } else {
        node.viewSettings = normalised;
      }
      return normalised;
    },

    clearSceneSetting(nodeId, key) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      const current = model.getSceneSettings(nodeId);
      current[key] = structuredClone(DEFAULT_SCENE_SETTINGS[key]);
      node.viewSettings = current;
      return current;
    },

    getGlobalNadir() {
      return tourSettings.nadirCover;
    },

    getFilmstripSettings() {
      return normaliseFilmstripSettings(nodes, tourSettings.filmstrip);
    },

    setFilmstripSettings(settings) {
      tourSettings.filmstrip = normaliseFilmstripSettings(nodes, {
        ...tourSettings.filmstrip,
        ...settings,
      });
      return tourSettings.filmstrip;
    },

    setFilmstripOrder(order) {
      return model.setFilmstripSettings({ order });
    },

    getSceneNumbering() {
      return { enabled: true, prefixMode: "none", language: "auto", ...tourSettings.sceneNumbering };
    },

    setSceneNumbering(settings) {
      tourSettings.sceneNumbering = { ...model.getSceneNumbering(), ...settings };
      return tourSettings.sceneNumbering;
    },

    getSceneNadir(nodeId) {
      return model.getNode(nodeId)?.nadirCover ?? null;
    },

    setGlobalNadir(settings) {
      Object.assign(tourSettings.nadirCover, settings);
      return tourSettings.nadirCover;
    },

    setSceneNadir(nodeId, settings) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      node.nadirCover = { ...(node.nadirCover || {}), ...settings };
      for (const key of ["diameter", "mode", "color", "blurStrength", "feather"]) {
        if (settings[key] === null) delete node.nadirCover[key];
      }
      if (settings.disabled === false) delete node.nadirCover.disabled;
      if (!Object.keys(node.nadirCover).length) delete node.nadirCover;
      return node.nadirCover ?? null;
    },

    useGlobalNadirSettings(nodeId) {
      const node = model.getNode(nodeId);
      if (!node?.nadirCover) return false;
      for (const key of ["diameter", "mode", "color", "blurStrength", "feather"]) {
        delete node.nadirCover[key];
      }
      if (!Object.keys(node.nadirCover).length) delete node.nadirCover;
      return true;
    },

    /* جاهزة للاستخدام لاحقًا من واجهة الإضافة/الحذف — غير مستعملة الآن. */
    addLink(nodeId, targetNodeId, position, appearance = {}) {
      const links = model.listLinks(nodeId);
      links.push({
        nodeId: targetNodeId,
        position,
        data: {
          hotspotId: appearance.id,
          hotspotStyle: appearance.style || "filled",
          hotspotSize: appearance.size || 34,
          hotspotGround: appearance.ground ?? true,
          hotspotOrientation: appearance.orientation || "vertical",
          hotspotAngle: appearance.angle ?? 0,
        },
      });
      return links.length - 1;
    },

    duplicateLink(nodeId, index, id, yawOffset = 5) {
      const links = model.listLinks(nodeId);
      const source = links[index];
      if (!source || !model.getNode(source.nodeId)) return -1;
      const duplicate = cloneTourConfiguration(source);
      if (!duplicate.data) duplicate.data = {};
      duplicate.data.hotspotId = id;
      const yaw = typeof source.position?.yaw === "number"
        ? (source.position.yaw * 180) / Math.PI
        : Number.parseFloat(source.position?.yaw);
      const pitch = typeof source.position?.pitch === "number"
        ? (source.position.pitch * 180) / Math.PI
        : Number.parseFloat(source.position?.pitch);
      if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return -1;
      duplicate.position = {
        yaw: `${norm360(yaw + yawOffset)}deg`,
        pitch: `${Math.min(90, Math.max(-90, pitch))}deg`,
      };
      links.splice(index + 1, 0, duplicate);
      return index + 1;
    },

    removeLink(nodeId, index) {
      const links = model.listLinks(nodeId);
      if (index < 0 || index >= links.length) return false;
      links.splice(index, 1);
      return true;
    },

    addScene(scene) {
      if (model.getNode(scene.id)) return false;
      nodes.push(scene);
      model.setFilmstripOrder([...model.getFilmstripSettings().order, scene.id]);
      return true;
    },

    inboundLinks(nodeId) {
      return nodes.flatMap((node) => model.listLinks(node.id)
        .filter((link) => link.nodeId === nodeId)
        .map((link) => ({ sourceId: node.id, link })));
    },

    removeScene(nodeId) {
      const index = nodes.findIndex((node) => node.id === nodeId);
      if (index < 0 || nodes.length <= 1) return false;
      nodes.splice(index, 1);
      for (const node of nodes) node.links = model.listLinks(node.id).filter((link) => link.nodeId !== nodeId);
      model.setFilmstripOrder(model.getFilmstripSettings().order.filter((id) => id !== nodeId));
      return true;
    },

    toConfiguration() {
      const baseScenes = new Map(
        (baseConfiguration?.scenes || []).map((scene) => [scene.id, scene])
      );
      return {
        version: TOUR_CONFIG_VERSION,
        tourSettings: {
          filmstrip: cloneTourConfiguration(model.getFilmstripSettings()),
          nadirCover: cloneTourConfiguration(model.getGlobalNadir()),
          sceneNumbering: cloneTourConfiguration(model.getSceneNumbering()),
        },
        scenes: nodes.map((node) => {
          const base = baseScenes.get(node.id) || node;
          return {
            id: node.id,
            name: node.name,
            panorama: node.panorama,
            thumbnail: node.thumbnail,
            ...(base.panoData ? { panoData: cloneTourConfiguration(base.panoData) } : {}),
            ...(node.initialView ? { initialView: cloneTourConfiguration(node.initialView) } : {}),
            ...(node.sceneView ? { sceneView: cloneTourConfiguration(node.sceneView) } : {}),
            ...(node.thumbnailView ? { thumbnailView: cloneTourConfiguration(node.thumbnailView) } : {}),
            ...(node.viewSettings
              ? { viewSettings: normaliseSceneSettings(node.viewSettings) }
              : {}),
            ...(node.nadirCover ? { nadirCover: cloneTourConfiguration(node.nadirCover) } : {}),
            ...(node.tiles ? { tiles: cloneTourConfiguration(node.tiles) } : {}),
            links: model.listLinks(node.id).map((link) => ({
              nodeId: link.nodeId,
              position: cloneTourConfiguration(link.position),
              ...(link.data ? { data: cloneTourConfiguration(link.data) } : {}),
            })),
          };
        }),
      };
    },

    /** صيغة جاهزة للّصق داخل NODES في viewer.js */
    serializeNode(nodeId) {
      const node = model.getNode(nodeId);
      const links = model.listLinks(nodeId);
      const initial = model.getInitialView(nodeId);
      const initialLine = initial
        ? `${node?.sceneView ? "sceneView" : "initialView"}: { yaw: ${initial.yaw}, pitch: ${initial.pitch}, zoom: ${initial.zoom} },\n    `
        : "";
      const settings = node?.viewSettings ? normaliseSceneSettings(node.viewSettings) : null;
      const settingsLine = settings
        ? `viewSettings: { zoom: { initial: ${settings.zoom.initial}, min: ${settings.zoom.min}, max: ${settings.zoom.max} }, pitchLimit: { enabled: ${settings.pitchLimit.enabled}, up: ${settings.pitchLimit.up}, down: ${settings.pitchLimit.down} }, levelCorrection: { pitch: ${settings.levelCorrection.pitch}, roll: ${settings.levelCorrection.roll} }, verticalAlign: ${settings.verticalAlign} },\n    `
        : "";
      const nadirFields = node?.nadirCover
        ? [
            node.nadirCover.diameter != null ? `diameter: ${node.nadirCover.diameter}` : null,
            node.nadirCover.mode != null ? `mode: "${node.nadirCover.mode}"` : null,
            node.nadirCover.color != null ? `color: "${node.nadirCover.color}"` : null,
            node.nadirCover.blurStrength != null ? `blurStrength: ${node.nadirCover.blurStrength}` : null,
            node.nadirCover.feather != null ? `feather: ${node.nadirCover.feather}` : null,
            node.nadirCover.disabled != null ? `disabled: ${node.nadirCover.disabled}` : null,
          ].filter(Boolean)
        : [];
      const nadirLine = nadirFields.length
        ? `nadirCover: { ${nadirFields.join(", ")} },\n    `
        : "";
      if (!links.length) return `${initialLine}${settingsLine}${nadirLine}links: [],`;
      const body = links
        .map((l) => {
          const view = l.data?.targetView || l.data?.destinationView;
          const appearance = {
            style: l.data?.hotspotStyle || "filled",
            size: l.data?.hotspotSize || 34,
            ground: l.data?.hotspotGround ?? true,
            orientation:
              l.data?.hotspotOrientation ||
              ((l.data?.hotspotStyle || "filled") === "ring" &&
              (l.data?.hotspotGround ?? true)
                ? "angled"
                : "vertical"),
            angle:
              l.data?.hotspotAngle ??
              ((l.data?.hotspotStyle || "filled") === "ring" &&
              (l.data?.hotspotGround ?? true)
                ? 45
                : 0),
          };
          const dataLines = [
            l.data?.hotspotId ? `hotspotId: "${l.data.hotspotId}"` : null,
            l.data?.hotspotLabel ? `hotspotLabel: ${JSON.stringify(l.data.hotspotLabel)}` : null,
            l.data?.hotspotIcon ? `hotspotIcon: ${JSON.stringify(l.data.hotspotIcon)}` : null,
            view
              ? `targetView: { yaw: ${JSON.stringify(view.yaw)}, pitch: ${JSON.stringify(view.pitch)}, zoom: ${view.zoom} }`
              : null,
            `hotspotStyle: "${appearance.style}"`,
            `hotspotSize: ${appearance.size}`,
            `hotspotGround: ${appearance.ground}`,
            `hotspotOrientation: "${appearance.orientation}"`,
            `hotspotAngle: ${appearance.angle}`,
          ].filter(Boolean);
          return (
            `      {\n` +
            `        nodeId: "${l.nodeId}",\n` +
            `        position: { yaw: ${JSON.stringify(l.position.yaw)}, pitch: ${JSON.stringify(l.position.pitch)} },\n` +
            `        data: { ${dataLines.join(", ")} },\n` +
            `      },`
          );
        })
        .join("\n");
      return `${initialLine}${settingsLine}${nadirLine}links: [\n${body}\n    ],`;
    },

    serializeAll() {
      return `${JSON.stringify(model.toConfiguration(), null, 2)}\n`;
    },
  };

  return model;
}

/* ---------------------------------------------------------------------------
 * 2) حارس التنقل.
 *    المكوّن ينفّذ الانتقال من داخل معالج click خاص به
 *    (virtual-tour-plugin/index.module.js: handleEvent -> setCurrentNode)
 *    ولا يكفي تعطيل pointer-events لإيقافه، لذلك نغلّف الدالة نفسها.
 *    التغليف بعد "ready" حتى لا نمنع تحميل المشهد الأول.
 * ------------------------------------------------------------------------- */
function createNavigationGuard(viewer, tour, onBlocked) {
  let allow = false;
  let previewing = false;

  viewer.addEventListener(
    "ready",
    () => {
      const original = tour.setCurrentNode.bind(tour);
      tour.setCurrentNode = (...args) => {
        if (!allow && !previewing) {
          onBlocked();
          return;
        }
        allow = false;
        return original(...args);
      };
    },
    { once: true }
  );

  return {
    /* fromLink مهم: المكوّن ينتقل عند نقر السهم عبر
     *   setCurrentNode(link.nodeId, null, link)
     * وهو ما يجعله يحسب rotateTo. تمريره هنا يجعل معاينة المحرر
     * مطابقة تمامًا لما يراه الزائر عند وصوله. */
    go(nodeId, fromLink = null) {
      allow = true;
      tour.setCurrentNode(nodeId, null, fromLink);
    },
    setPreviewing(value) {
      previewing = value;
    },
  };
}

/* ---------------------------------------------------------------------------
 * 3) الواجهة.
 * ------------------------------------------------------------------------- */
function loadStyles() {
  if (document.querySelector('link[data-arrow-editor]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = CSS_HREF;
  link.setAttribute("data-arrow-editor", "");
  document.head.appendChild(link);
}

function loadAccordionState() {
  try {
    const value = JSON.parse(localStorage.getItem(EDITOR_ACCORDION_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function organiseAccordionSections(panel) {
  const body = panel.querySelector(".ae-body");
  const saved = loadAccordionState();
  const savedKeys = new Set(Object.entries(saved)
    .filter(([, value]) => typeof value === "boolean")
    .map(([key]) => key));
  const definitions = new Map(ACCORDION_SECTIONS.map((section) => [section.id, section]));
  const sections = new Map();
  const requiredOpenCounts = new Map();
  let currentPanel = null;

  for (const node of [...body.children]) {
    const sectionId = node.dataset.sectionStart;
    if (sectionId) {
      const definition = definitions.get(sectionId);
      if (!definition) continue;
      let section = sections.get(sectionId);
      if (!section) {
        section = document.createElement("section");
        section.className = "ae-accordion";
        section.dataset.section = sectionId;
        const heading = document.createElement("h2");
        heading.className = "ae-accordion-heading";
        const button = document.createElement("button");
        const content = document.createElement("div");
        button.type = "button";
        button.className = "ae-accordion-toggle";
        button.id = `ae-section-${sectionId}-toggle`;
        button.setAttribute("aria-controls", `ae-section-${sectionId}-content`);
        button.innerHTML = `<span class="ae-accordion-label">${definition.label}</span><span class="ae-accordion-summary" aria-hidden="true"></span><span class="ae-accordion-indicator" aria-hidden="true"></span>`;
        content.className = "ae-accordion-content";
        content.id = `ae-section-${sectionId}-content`;
        content.setAttribute("role", "region");
        content.setAttribute("aria-labelledby", button.id);
        heading.appendChild(button);
        section.append(heading, content);
        body.insertBefore(section, node);
        sections.set(sectionId, { root: section, button, content });
      }
      currentPanel = sections.get(sectionId).content;
      if (node.classList.contains("ae-sep")) node.remove();
      else currentPanel.appendChild(node);
      continue;
    }
    if (currentPanel) currentPanel.appendChild(node);
  }

  const setOpen = (sectionId, open, { persist = true } = {}) => {
    const section = sections.get(sectionId);
    if (!section) return;
    if (persist) {
      saved[sectionId] = !!open;
      try { localStorage.setItem(EDITOR_ACCORDION_KEY, JSON.stringify(saved)); } catch { /* UI state is optional. */ }
      savedKeys.add(sectionId);
    }
    const visiblyOpen = (requiredOpenCounts.get(sectionId) || 0) > 0 || !!open;
    section.button.setAttribute("aria-expanded", String(visiblyOpen));
    section.content.hidden = !visiblyOpen;
    section.root.classList.toggle("is-open", visiblyOpen);
  };

  const preferredOpen = (sectionId) => savedKeys.has(sectionId) ? saved[sectionId] : true;
  const beginRequiredOpen = (sectionId) => {
    requiredOpenCounts.set(sectionId, (requiredOpenCounts.get(sectionId) || 0) + 1);
    setOpen(sectionId, true, { persist: false });
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      const remaining = Math.max(0, (requiredOpenCounts.get(sectionId) || 1) - 1);
      if (remaining) requiredOpenCounts.set(sectionId, remaining);
      else requiredOpenCounts.delete(sectionId);
      setOpen(sectionId, preferredOpen(sectionId), { persist: false });
    };
  };

  const revealRequired = (sectionId) => setOpen(sectionId, true, { persist: false });
  const setSummary = (sectionId, text, title = text) => {
    const button = sections.get(sectionId)?.button;
    const summary = button?.querySelector(".ae-accordion-summary");
    if (!summary) return;
    summary.textContent = text || "";
    summary.title = title || "";
    summary.hidden = !text;
    button.setAttribute("aria-label", text ? `${definitions.get(sectionId)?.label}: ${title || text}` : definitions.get(sectionId)?.label || "قسم");
  };

  for (const definition of ACCORDION_SECTIONS) {
    setOpen(definition.id, savedKeys.has(definition.id) ? saved[definition.id] : true, { persist: false });
  }
  for (const [sectionId, section] of sections) {
    section.button.addEventListener("click", () => {
      const requestedOpen = section.button.getAttribute("aria-expanded") !== "true";
      setOpen(sectionId, requestedOpen);
      if ((requiredOpenCounts.get(sectionId) || 0) > 0 && !requestedOpen) {
        setOpen(sectionId, true, { persist: false });
      }
    });
  }
  return { sections, saved, savedKeys, setOpen, beginRequiredOpen, revealRequired, setSummary };
}

function organiseEditorTabs(panel, accordion) {
  const body = panel.querySelector(".ae-body");
  const tablist = document.createElement("div");
  tablist.className = "ae-tabs";
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", "أقسام محرر الجولة");
  panel.insertBefore(tablist, body);

  const tabs = new Map();
  const panels = new Map();
  for (const definition of EDITOR_TABS) {
    const tab = document.createElement("button");
    const tabPanel = document.createElement("div");
    tab.type = "button";
    tab.className = "ae-tab";
    tab.id = `ae-tab-${definition.id}`;
    tab.dataset.tab = definition.id;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", `ae-tabpanel-${definition.id}`);
    tab.textContent = definition.label;
    tabPanel.className = "ae-tabpanel";
    tabPanel.id = `ae-tabpanel-${definition.id}`;
    tabPanel.dataset.tabPanel = definition.id;
    tabPanel.setAttribute("role", "tabpanel");
    tabPanel.setAttribute("aria-labelledby", tab.id);
    tabPanel.tabIndex = 0;
    tablist.appendChild(tab);
    body.appendChild(tabPanel);
    tabs.set(definition.id, tab);
    panels.set(definition.id, tabPanel);
    for (const sectionId of definition.sections) {
      const section = accordion.sections.get(sectionId)?.root;
      if (section) tabPanel.appendChild(section);
    }
  }

  let storedTab = null;
  try { storedTab = localStorage.getItem(EDITOR_TAB_KEY); } catch { /* UI state is optional. */ }
  let activeTab = tabs.has(storedTab) ? storedTab : "edit";

  const activate = (tabId, { persist = true, focus = false } = {}) => {
    if (!tabs.has(tabId)) tabId = "edit";
    activeTab = tabId;
    for (const [id, tab] of tabs) {
      const selected = id === tabId;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels.get(id).hidden = !selected;
    }
    if (persist) {
      try { localStorage.setItem(EDITOR_TAB_KEY, tabId); } catch { /* UI state is optional. */ }
    }
    panel.dispatchEvent(new CustomEvent("ae-tab-change", { detail: { tabId } }));
    if (focus) tabs.get(tabId).focus();
  };

  tablist.addEventListener("click", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) activate(tab.dataset.tab);
  });
  tablist.addEventListener("keydown", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab) return;
    const ordered = EDITOR_TABS.map(({ id }) => tabs.get(id));
    const index = ordered.indexOf(tab);
    let target = null;
    if (event.key === "ArrowLeft") target = ordered[(index + 1) % ordered.length];
    else if (event.key === "ArrowRight") target = ordered[(index - 1 + ordered.length) % ordered.length];
    else if (event.key === "Home") target = ordered[0];
    else if (event.key === "End") target = ordered.at(-1);
    else if ((event.key === "Enter" || event.key === " ") && tab.dataset.tab) {
      event.preventDefault();
      activate(tab.dataset.tab);
      return;
    }
    if (target) {
      event.preventDefault();
      target.focus();
    }
  });

  activate(activeTab, { persist: false });
  return { activate, tabs, panels, get activeTab() { return activeTab; } };
}

function createPanel({
  viewer,
  tour,
  model,
  nav,
  nadirCover,
  sceneFilmstrip,
  publishedConfig,
  draftSource = "none",
}) {
  let selectedIndex = 0;
  let selectedHotspotId = null;
  let hotspotVariant = "filled";
  let hotspotSize = 34;
  let ringOnGround = true;
  let hotspotOrientation = "vertical";
  let hotspotAngle = 0;
  let previewing = false;
  let lastPublishedConfiguration = cloneTourConfiguration(publishedConfig);
  const verticalBaseY = new Map(
    model.nodes.map((node) => {
      const p = node.panoData;
      const free = p && Number.isFinite(p.fullHeight) && Number.isFinite(p.croppedHeight)
        ? p.fullHeight - p.croppedHeight
        : 0;
      return [node.id, Number.isFinite(p?.croppedY) ? p.croppedY : free / 2];
    })
  );

  const panel = document.createElement("div");
  panel.id = "arrow-editor";
  panel.dir = "rtl";
  panel.innerHTML = `
    <div class="ae-resize-handle" data-ae="resize-handle" role="separator" aria-orientation="vertical"
      aria-label="تغيير عرض الشريط الجانبي؛ السهم الأيسر يزيد العرض والسهم الأيمن ينقصه"
      title="اسحب يسارًا لزيادة العرض ويمينًا لتقليله، وانقر مرتين لإعادة الضبط" tabindex="0"></div>
    <div class="ae-head">
      <div class="ae-head-context">
        <b data-ae="header-scene">المشهد: —</b>
        <span data-ae="header-hotspot">لا توجد نقطة محددة</span>
        <span class="ae-save-status" data-ae="save-status" data-state="unsaved">تغييرات غير محفوظة</span>
      </div>
      <div class="ae-head-actions">
        <button type="button" data-ae="undo" disabled>تراجع</button>
        <button type="button" data-ae="redo" disabled>إعادة</button>
        <button type="button" data-ae="save-retry" hidden>إعادة محاولة الحفظ</button>
        <button type="button" data-ae="preview">معاينة الجولة</button>
        <button type="button" class="ae-min" title="تصغير الشريط الجانبي" aria-label="تصغير الشريط الجانبي" aria-expanded="true" aria-controls="ae-editor-body">−</button>
      </div>
    </div>
    <div class="ae-rail" data-ae="rail" aria-label="الشريط الجانبي المصغّر">
      <button type="button" class="ae-rail-expand" data-ae="rail-expand" aria-label="توسيع الشريط الجانبي" title="توسيع الشريط الجانبي">‹</button>
      <span class="ae-rail-save" data-ae="rail-save" data-state="unsaved" role="status" aria-label="تغييرات غير محفوظة" title="تغييرات غير محفوظة">●</span>
      <span class="ae-rail-tab" data-ae="rail-tab" aria-label="القسم النشط: التحرير" title="القسم النشط: التحرير">ت</span>
      <span class="ae-rail-validation" data-ae="rail-validation" aria-label="لا توجد أخطاء تحقق" title="لا توجد أخطاء تحقق" hidden>0</span>
    </div>
    <p class="ae-note ae-global-note" data-ae="note" role="status" aria-live="polite"></p>
    <div class="ae-body" id="ae-editor-body">
      <div class="ae-publish-box" data-section-start="publish">
        <div class="ae-draft-safety-status" data-ae="draft-safety-status" data-state="saving" role="status">جارٍ حفظ المسودة…</div>
        <div class="ae-draft-state" data-ae="draft-state">جارٍ فحص المسودة…</div>
        <div class="ae-actions">
          <button type="button" data-ae="validate-tour">التحقق من الجولة</button>
          <button type="button" data-ae="download-backup">تنزيل نسخة احتياطية</button>
          <button type="button" data-ae="import-backup">استيراد نسخة احتياطية</button>
          <input type="file" data-ae="import-file" accept="application/json,.json" hidden>
          <button type="button" data-ae="open-network">فتح على الهاتف · رمز QR</button>
          <button type="button" data-ae="refresh-editor">تحديث الصفحة</button>
          <button type="button" class="ae-publish-button" data-ae="publish">نشر التغييرات</button>
          <button type="button" class="ae-button--danger" data-ae="restore-published">استعادة النسخة المنشورة</button>
        </div>
        <p class="ae-hint" data-ae="publish-help"></p>
        <p class="ae-publish-status" data-ae="publish-status" role="status"></p>
      </div>
      <div class="ae-sep" data-section-start="validation">التحقق من الجولة</div>
      <div class="ae-validation-summary" data-ae="validation-summary"></div>
      <div class="ae-validation-results" data-ae="validation-results"></div>

      <div class="ae-sep" data-section-start="connectivity">ترابط المشاهد</div>
      <div class="ae-connectivity-panels" data-ae="connectivity-panels"></div>
      <div class="ae-workspace-summary" data-ae="relationship-summary">
        <div class="ae-summary-metrics">
          <span><b data-ae="map-scenes-count">0</b> مشاهد</span>
          <span><b data-ae="map-links-count">0</b> روابط</span>
          <span><b data-ae="map-unreachable-count">0</b> غير قابلة للوصول</span>
          <span><b data-ae="map-broken-count">0</b> مكسورة</span>
        </div>
        <button type="button" data-ae="open-map-workspace">فتح خريطة الترابط</button>
      </div>
      <div class="ae-sep" data-section-start="current-scene">المشهد الحالي</div>
      <p class="ae-hint">انقر نقرًا مزدوجًا داخل الصورة لنقل السهم المحدد إلى ذلك المكان.</p>
      <div class="ae-row"><span>المشهد الحالي</span><b data-ae="node">—</b></div>
      <div class="ae-row"><span>المؤشر</span><b data-ae="cursor">—</b></div>
      <div class="ae-row"><span>مركز الشاشة</span><b data-ae="center">—</b></div>
      <div class="ae-sep" data-section-start="hotspots">النقاط التفاعلية</div>
      <div class="ae-empty-state ae-hotspot-empty" data-ae="hotspot-empty">
        <b>لم تُحدَّد نقطة تفاعلية</b>
        <p>اضغط على نقطة موجودة لتعديلها</p>
        <p>أو اسحب مشهدًا إلى البانوراما لإنشاء نقطة جديدة</p>
        <p>أو استخدم زر إضافة نقطة</p>
        <div class="ae-empty-actions">
          <button type="button" data-ae="empty-add">إضافة نقطة</button>
          <button type="button" data-ae="empty-scenes">فتح قائمة المشاهد</button>
          <button type="button" data-ae="empty-nearest">تحديد أقرب نقطة</button>
        </div>
      </div>
      <section class="ae-hotspot-summary" data-ae="hotspot-summary" aria-live="polite" aria-label="ملخص النقطة المحددة" hidden>
        <div class="ae-inspector-title"><b data-ae="summary-label">—</b><span data-ae="summary-type">—</span></div>
        <dl>
          <div><dt>ID</dt><dd data-ae="summary-id">—</dd></div>
          <div><dt>المشهد المصدر</dt><dd><button type="button" data-ae="summary-source">—</button></dd></div>
          <div><dt>المشهد الهدف</dt><dd><button type="button" data-ae="summary-target">—</button></dd></div>
          <div><dt>الموضع</dt><dd data-ae="summary-position">—</dd></div>
          <div><dt>المظهر</dt><dd data-ae="summary-appearance">—</dd></div>
        </dl>
      </section>
      <label class="ae-row ae-sel">
        <span>السهم</span>
        <select data-ae="link"></select>
      </label>
      <div class="ae-hotspot-list" data-ae="hotspots" role="group" aria-label="نقاط المشهد الحالي"></div>
      <h3 class="ae-inspector-group-title">الإجراءات</h3>
      <div class="ae-actions ae-hotspot-actions">
        <button type="button" data-ae="add-hotspot">إضافة</button>
        <button type="button" data-ae="duplicate-hotspot">تكرار</button>
        <button type="button" class="ae-button--danger" data-ae="delete-hotspot">حذف</button>
        <button type="button" data-ae="center-btn">وضع النقطة في الوسط</button>
        <button type="button" data-ae="goto">الانتقال إلى الوجهة</button>
      </div>
      <details class="ae-hotspot-advanced" data-ae="hotspot-advanced">
        <summary>الإعدادات المتقدمة</summary>
        <div class="ae-technical-row"><span>ID التقني</span><b data-ae="advanced-id">—</b></div>
        <div class="ae-technical-row"><span>التسمية</span><b data-ae="advanced-label">—</b></div>
        <div class="ae-technical-row"><span>الأيقونة</span><b data-ae="advanced-icon">—</b></div>
        <div class="ae-technical-row"><span>حقل اتجاه الوصول</span><b data-ae="advanced-view-field">—</b></div>
      </details>
      <div class="ae-sep" data-section-start="appearance">مظهر النقطة</div>
      <h3 class="ae-inspector-group-title">المظهر</h3>
      <div class="ae-swatches" data-ae="variants" role="group" aria-label="شكل نقطة الانتقال">
        ${HOTSPOT_VARIANTS.map(
          ({ id, label }) => `
            <button type="button" class="ae-swatch${id === "filled" ? " is-active" : ""}"
              data-variant="${id}" aria-pressed="${id === "filled"}">
              <span class="bn8-hotspot${id === "filled" ? "" : ` bn8-v-${id}`}" aria-hidden="true"></span>
              <b>${label}</b>
            </button>`
        ).join("")}
      </div>
      <div class="ae-size-controls" data-ae="size-controls">
        <div class="ae-size-head"><span>حجم الشكل</span><output data-ae="size-out">34px</output></div>
        <div class="ae-size-adjust">
          <button type="button" data-ae="size-minus" aria-label="تصغير">−</button>
          <label>
            <span>أصغر</span>
            <input type="range" data-ae="size" min="20" max="90" step="1" value="34" aria-label="أصغر إلى أكبر">
            <span>أكبر</span>
          </label>
          <button type="button" data-ae="size-plus" aria-label="تكبير">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="apply-size-all">تطبيق هذا الحجم على جميع النقاط</button></div>
      </div>
      <div class="ae-ring-controls" data-ae="ring-controls" hidden>
        <label class="ae-check">
          <input type="checkbox" data-ae="ring-ground" checked>
          <span>مظهر أرضي</span>
        </label>
      </div>
      <div class="ae-orientation" data-ae="orientation-controls">
        <label class="ae-row">
          <span>الاتجاه</span>
          <select data-ae="orientation" aria-label="اتجاه نقطة الانتقال">
            <option value="vertical">عمودي</option>
            <option value="angled">مائل</option>
            <option value="horizontal">أفقي / أرضي</option>
          </select>
        </label>
        <label class="ae-angle">
          <span>0° عمودي</span>
          <button type="button" data-ae="angle-minus" aria-label="تقليل زاوية الاتجاه">−</button>
          <input type="range" data-ae="angle" min="0" max="${HOTSPOT_ANGLE_MAX}" step="1" value="0" dir="ltr" aria-label="زاوية الاتجاه">
          <button type="button" data-ae="angle-plus" aria-label="زيادة زاوية الاتجاه">+</button>
          <span>${HOTSPOT_ANGLE_MAX}° أرضي</span>
          <output data-ae="angle-out">0°</output>
        </label>
        <div class="ae-actions"><button type="button" data-ae="apply-angle-all">تطبيق هذه الزاوية على جميع النقاط</button></div>
      </div>

      <div class="ae-sep" data-section-start="destination">الوجهة واتجاه الوصول</div>
      <h3 class="ae-inspector-group-title">الوجهة</h3>
      <div class="ae-route">
        <div class="ae-row"><span>المشهد المصدر</span><b data-ae="source">—</b></div>
        <div class="ae-row"><span>الوجهة المحددة</span><b data-ae="target">—</b></div>
        <label class="ae-row ae-sel"><span>اختيار الوجهة</span><select data-ae="destination-select" aria-label="اختيار مشهد الوجهة"></select></label>
        <div class="ae-scene-browser-tools">
          <label><span class="ae-visually-hidden">البحث في المشاهد</span><input type="search" data-ae="scene-search" placeholder="ابحث باسم المشهد أو ID" aria-label="البحث في مشاهد الوجهة"></label>
          <button type="button" data-ae="scene-view-toggle" aria-pressed="false" title="التبديل بين الشبكة والقائمة">عرض قائمة</button>
        </div>
        <p class="ae-scene-search-empty" data-ae="scene-search-empty" hidden>لا توجد مشاهد مطابقة للبحث.</p>
        <div class="ae-scenes" data-ae="scenes" role="group" aria-label="اختر مشهد الوجهة"></div>
      </div>
      <div class="ae-row"><span>محفوظ</span><b data-ae="dest">— (سلوك PSV الافتراضي)</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="dest-set">تحديد اتجاه الوصول</button>
        <button type="button" data-ae="dest-clear">مسح</button>
      </div>
      <div class="ae-capture" data-ae="capture" hidden>
        <p>وجّه الكاميرا كما تريد أن يراها الزائر عند وصوله، ثم احفظ.</p>
        <div class="ae-actions">
          <button type="button" data-ae="dest-save">حفظ الاتجاه</button>
          <button type="button" data-ae="dest-cancel">إلغاء</button>
        </div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">إعدادات عرض المشهد</div>
      <div class="ae-row"><span>المحفوظ</span><b data-ae="initial-view">—</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="initial-set">تحديد العرض الابتدائي</button>
        <button type="button" data-ae="initial-preview">معاينة</button>
        <button type="button" data-ae="initial-reset">إعادة ضبط</button>
      </div>
      <div class="ae-capture" data-ae="initial-capture" hidden>
        <p>دوّر المشهد واضبط التقريب. لن يتغير العرض إلا بعد الحفظ.</p>
        <div class="ae-actions"><button type="button" data-ae="initial-save">حفظ</button><button type="button" data-ae="initial-cancel">إلغاء</button></div>
      </div>

      <div class="ae-sep" data-section-start="thumbnail">صورة الشريط السفلي</div>
      <div class="ae-row"><span>اتجاه الصورة</span><b data-ae="thumbnail-view">— (السلوك الحالي)</b></div>
      <button type="button" data-ae="thumbnail-set">تحديد صورة الشريط السفلي</button>
      <div class="ae-thumbnail-capture" data-ae="thumbnail-capture" hidden>
        <canvas data-ae="thumbnail-preview" width="320" height="160" aria-label="معاينة عالية الدقة لقص صورة الشريط السفلي"></canvas>
        <p data-ae="thumbnail-status" role="status">دوّر المشهد واضبط التقريب ثم احفظ.</p>
        <div class="ae-actions"><button type="button" data-ae="thumbnail-save">حفظ</button><button type="button" data-ae="thumbnail-cancel">إلغاء</button></div>
      </div>

      <div class="ae-sep" data-section-start="filmstrip">الشريط السفلي وترقيم المشاهد</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="filmstrip-enabled"><span>إظهار الشريط للزائر</span></label>
        <p class="ae-hint">رتّب المشاهد كما ستظهر من اليسار إلى اليمين.</p>
        <div class="ae-filmstrip-order" data-ae="filmstrip-order" role="list"></div>
      </div>

      <div class="ae-sep" data-section-start="filmstrip">ترقيم المشاهد للزائر</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="numbering-enabled"><span>استخدام أرقام متسلسلة</span></label>
        <label class="ae-row ae-sel"><span>العرض</span><select data-ae="numbering-prefix"><option value="none">رقم فقط</option><option value="scene">مع كلمة مشهد / Scene</option></select></label>
        <label class="ae-row ae-sel"><span>اللغة</span><select data-ae="numbering-language"><option value="auto">تلقائي</option><option value="ar">العربية</option><option value="en">الإنجليزية</option></select></label>
        <p class="ae-hint" data-ae="numbering-preview"></p>
      </div>

      <div class="ae-sep" data-section-start="tiles">Tiles</div>
      <div class="ae-scene-control ae-tile-card" data-ae="tile-card">
        <div class="ae-tile-card-head"><b data-ae="tile-scene-name">—</b><span data-ae="tile-status" data-state="loading">جارٍ الفحص…</span></div>
        <dl class="ae-tile-metrics">
          <div><dt>دقة المصدر</dt><dd data-ae="tile-source-resolution">—</dd></div>
          <div><dt>أعلى دقة</dt><dd data-ae="tile-highest-resolution">—</dd></div>
          <div><dt>الإصدار</dt><dd data-ae="tile-version">—</dd></div>
          <div><dt>عدد البلاطات</dt><dd data-ae="tile-count">—</dd></div>
        </dl>
        <div class="ae-actions"><button type="button" data-ae="tile-generate">إنشاء Tiles</button></div>
        <details class="ae-tile-secondary"><summary>تفاصيل وإجراءات إضافية</summary><pre data-ae="tile-info">—</pre><div class="ae-actions"><button type="button" data-ae="tile-refresh">فحص Tiles</button><button type="button" class="ae-button--danger" data-ae="tile-delete">حذف Tiles المنشأة</button></div></details>
        <div class="ae-actions ae-assets-bulk"><button type="button" data-ae="tile-generate-all">إنشاء Tiles لجميع المشاهد</button></div>
      </div>

      <div class="ae-sep" data-section-start="images">الصور والمشاهد</div>
      <div class="ae-scene-control ae-image-sidebar-summary">
        <div class="ae-summary-metrics">
          <span><b data-ae="image-total-count">0</b> إجمالي</span>
          <span><b data-ae="image-used-count">0</b> مستخدمة</span>
          <span><b data-ae="image-unused-count">0</b> غير مستخدمة</span>
          <span><b data-ae="image-broken-count">0</b> تالفة</span>
          <span><b data-ae="image-missing-count">0</b> مفقودة</span>
        </div>
        <p class="ae-hint" data-ae="image-selection-summary">لا توجد صور محددة.</p>
        <div class="ae-actions">
          <button type="button" data-ae="image-upload-compact">إضافة صور</button>
          <button type="button" data-ae="image-refresh-compact">فحص الصور</button>
          <button type="button" data-ae="open-image-workspace">فتح مكتبة الصور</button>
          <button type="button" data-ae="open-image-approval">اعتماد صور الإنتاج</button>
        </div>
        <div class="ae-actions ae-assets-bulk">
          <button type="button" data-ae="image-add-all-unused">إضافة كل الصور غير المستخدمة كمشاهد</button>
        </div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">إعدادات التكبير</div>
      <div class="ae-scene-control">
        <div class="ae-control-head"><span>التكبير الابتدائي</span><output data-ae="zoom-initial-out">50</output></div>
        <div class="ae-step-slider ae-zoom-scale" dir="ltr">
          <button type="button" data-step="zoom-initial:-1" aria-label="تقليل التكبير الابتدائي">−</button>
          <input type="range" data-ae="zoom-initial" min="0" max="100" step="1" value="50" aria-label="التكبير الابتدائي" dir="ltr">
          <button type="button" data-step="zoom-initial:1" aria-label="زيادة التكبير الابتدائي">+</button>
        </div>
        <div class="ae-control-head"><span>حدود التكبير</span><output data-ae="zoom-limits-out">0 – 100</output></div>
        <div class="ae-dual-range" data-ae="zoom-range" dir="ltr">
          <div class="ae-range-track"></div>
          <input type="range" data-ae="zoom-min" min="0" max="100" step="1" value="0" aria-label="الحد الأدنى للتكبير" dir="ltr">
          <input type="range" data-ae="zoom-max" min="0" max="100" step="1" value="100" aria-label="الحد الأقصى للتكبير" dir="ltr">
        </div>
        <div class="ae-limit-steps" dir="ltr">
          <div><span>الأدنى</span><button type="button" data-step="zoom-min:-1" aria-label="تقليل الحد الأدنى للتكبير">−</button><button type="button" data-step="zoom-min:1" aria-label="زيادة الحد الأدنى للتكبير">+</button></div>
          <div><span>الأقصى</span><button type="button" data-step="zoom-max:-1" aria-label="تقليل الحد الأقصى للتكبير">−</button><button type="button" data-step="zoom-max:1" aria-label="زيادة الحد الأقصى للتكبير">+</button></div>
        </div>
        <div class="ae-actions"><button type="button" data-ae="zoom-reset">إعادة ضبط التكبير</button></div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">حد الحركة الرأسية</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="pitch-enabled"><span>تفعيل الحد</span></label>
        <div class="ae-control-head"><span>أقصى زاوية للأعلى</span><output data-ae="pitch-up-out">90°</output></div>
        <div class="ae-step-slider">
          <button type="button" data-step="pitch-up:-1" aria-label="تقليل زاوية الحركة للأعلى">−</button><input type="range" data-ae="pitch-up" min="0" max="90" step="1" value="90" aria-label="أقصى زاوية للأعلى"><button type="button" data-step="pitch-up:1" aria-label="زيادة زاوية الحركة للأعلى">+</button>
        </div>
        <div class="ae-control-head"><span>أقصى زاوية للأسفل</span><output data-ae="pitch-down-out">90°</output></div>
        <div class="ae-step-slider">
          <button type="button" data-step="pitch-down:-1" aria-label="تقليل زاوية الحركة للأسفل">−</button><input type="range" data-ae="pitch-down" min="0" max="90" step="1" value="90" aria-label="أقصى زاوية للأسفل"><button type="button" data-step="pitch-down:1" aria-label="زيادة زاوية الحركة للأسفل">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="pitch-reset">إعادة ضبط حد الحركة</button></div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">تصحيح الاستواء</div>
      <div class="ae-scene-control">
        <div class="ae-control-head"><span>ميل رأسي</span><output data-ae="level-pitch-out">0°</output></div>
        <div class="ae-step-slider"><button type="button" data-step="level-pitch:-1" aria-label="تقليل الميل الرأسي">−</button><input type="range" data-ae="level-pitch" min="-30" max="30" step="0.5" value="0" aria-label="تصحيح الميل الرأسي"><button type="button" data-step="level-pitch:1" aria-label="زيادة الميل الرأسي">+</button></div>
        <div class="ae-control-head"><span>الدوران</span><output data-ae="level-roll-out">0°</output></div>
        <div class="ae-step-slider"><button type="button" data-step="level-roll:-1" aria-label="تقليل الدوران">−</button><input type="range" data-ae="level-roll" min="-30" max="30" step="0.5" value="0" aria-label="تصحيح الدوران"><button type="button" data-step="level-roll:1" aria-label="زيادة الدوران">+</button></div>
        <div class="ae-actions"><button type="button" data-ae="level-reset">إعادة ضبط الاستواء</button></div>
      </div>

      <div data-ae="vertical-section" hidden>
        <div class="ae-sep" data-section-start="scene-view">المحاذاة الرأسية</div>
        <div class="ae-scene-control">
          <div class="ae-control-head"><span>موضع البانوراما الجزئية</span><output data-ae="vertical-out">0°</output></div>
          <div class="ae-step-slider"><button type="button" data-step="vertical-align:-1" aria-label="خفض المحاذاة الرأسية">−</button><input type="range" data-ae="vertical-align" min="-90" max="90" step="1" value="0" aria-label="المحاذاة الرأسية"><button type="button" data-step="vertical-align:1" aria-label="رفع المحاذاة الرأسية">+</button></div>
          <div class="ae-actions"><button type="button" data-ae="vertical-reset">إعادة ضبط المحاذاة</button></div>
        </div>
      </div>

      <div class="ae-sep" data-section-start="nadir">غطاء أسفل الصورة</div>
      <div class="ae-scene-control ae-nadir-controls">
        <label class="ae-check"><input type="checkbox" data-ae="nadir-enabled"><span>تفعيل الغطاء عالميًا</span></label>
        <div class="ae-control-head"><span>القطر العالمي</span><output data-ae="nadir-global-out">24°</output></div>
        <div class="ae-step-slider" dir="ltr">
          <button type="button" data-step="nadir-global:-1" aria-label="تقليل قطر الغطاء العالمي">−</button>
          <input type="range" data-ae="nadir-global" min="2" max="90" step="1" value="24" aria-label="قطر الغطاء العالمي" dir="ltr">
          <button type="button" data-step="nadir-global:1" aria-label="زيادة قطر الغطاء العالمي">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="nadir-apply-all">تطبيق على كل المشاهد</button></div>
        <label class="ae-row ae-sel"><span>المظهر العالمي</span><select data-ae="nadir-global-mode"><option value="solid">لون ثابت</option><option value="blur">تمويه الصورة</option></select></label>
        <div data-ae="nadir-global-solid"><div class="ae-color-row"><label><span>اللون العالمي</span><input type="color" data-ae="nadir-global-color" value="#000000"></label><output data-ae="nadir-global-hex">#000000</output></div><div class="ae-actions"><button type="button" data-ae="nadir-pick-global">اختر من الصورة</button></div></div>
        <div data-ae="nadir-global-blur" hidden>
          <div class="ae-control-head"><span>قوة التمويه</span><output data-ae="nadir-global-blur-out">12px</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-global-blur-strength:-1" aria-label="تقليل قوة التمويه العالمية">−</button><input type="range" data-ae="nadir-global-blur-strength" min="0" max="30" step="1" value="12" dir="ltr" aria-label="قوة التمويه العالمية"><button type="button" data-step="nadir-global-blur-strength:1" aria-label="زيادة قوة التمويه العالمية">+</button></div>
          <div class="ae-control-head"><span>تنعيم الحافة</span><output data-ae="nadir-global-feather-out">8%</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-global-feather:-1" aria-label="تقليل تنعيم الحافة العالمية">−</button><input type="range" data-ae="nadir-global-feather" min="0" max="40" step="1" value="8" dir="ltr" aria-label="تنعيم الحافة العالمي"><button type="button" data-step="nadir-global-feather:1" aria-label="زيادة تنعيم الحافة العالمية">+</button></div>
        </div>
        <div class="ae-nadir-scene-head"><b>المشهد الحالي</b><span data-ae="nadir-mode">يستخدم الإعدادات العالمية</span></div>
        <label class="ae-check"><input type="checkbox" data-ae="nadir-scene-disabled"><span>تعطيل الغطاء في هذا المشهد</span></label>
        <div class="ae-control-head"><span>قطر المشهد</span><output data-ae="nadir-scene-out">24°</output></div>
        <div class="ae-step-slider" dir="ltr">
          <button type="button" data-step="nadir-scene:-1" aria-label="تقليل قطر غطاء المشهد">−</button>
          <input type="range" data-ae="nadir-scene" min="2" max="90" step="1" value="24" aria-label="قطر غطاء المشهد" dir="ltr">
          <button type="button" data-step="nadir-scene:1" aria-label="زيادة قطر غطاء المشهد">+</button>
        </div>
        <div class="ae-actions">
          <button type="button" data-ae="nadir-custom">استخدام إعدادات مخصصة</button>
          <button type="button" data-ae="nadir-use-global">استخدام الإعدادات العالمية</button>
        </div>
        <div data-ae="nadir-scene-appearance">
          <label class="ae-row ae-sel"><span>مظهر المشهد</span><select data-ae="nadir-scene-mode"><option value="solid">لون ثابت</option><option value="blur">تمويه الصورة</option></select></label>
          <div data-ae="nadir-scene-solid"><div class="ae-color-row"><label><span>لون المشهد</span><input type="color" data-ae="nadir-scene-color" value="#000000"></label><output data-ae="nadir-scene-hex">#000000</output></div><div class="ae-actions"><button type="button" data-ae="nadir-pick-scene">اختر من الصورة</button></div></div>
          <div data-ae="nadir-scene-blur" hidden>
            <div class="ae-control-head"><span>قوة التمويه</span><output data-ae="nadir-scene-blur-out">12px</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-scene-blur-strength:-1" aria-label="تقليل قوة تمويه المشهد">−</button><input type="range" data-ae="nadir-scene-blur-strength" min="0" max="30" step="1" value="12" dir="ltr" aria-label="قوة تمويه المشهد"><button type="button" data-step="nadir-scene-blur-strength:1" aria-label="زيادة قوة تمويه المشهد">+</button></div>
            <div class="ae-control-head"><span>تنعيم الحافة</span><output data-ae="nadir-scene-feather-out">8%</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-scene-feather:-1" aria-label="تقليل تنعيم حافة المشهد">−</button><input type="range" data-ae="nadir-scene-feather" min="0" max="40" step="1" value="8" dir="ltr" aria-label="تنعيم حافة المشهد"><button type="button" data-step="nadir-scene-feather:1" aria-label="زيادة تنعيم حافة المشهد">+</button></div>
          </div>
        </div>
        <p class="ae-hint" data-ae="nadir-pick-status">اختيار اللون يقرأ بكسل الصورة الأصلية عند نقطة النقر.</p>
      </div>

      <div class="ae-sep" data-section-start="technical">أدوات تقنية</div>
      <pre data-ae="out">—</pre>
      <div class="ae-actions">
        <button type="button" data-ae="copy-node">نسخ روابط المشهد الحالي</button>
        <button type="button" data-ae="copy-all">نسخ الإعداد الكامل (JSON)</button>
      </div>
    </div>`;
  document.body.appendChild(panel);
  document.body.classList.add("ae-on");
  const accordion = organiseAccordionSections(panel);
  const editorTabs = organiseEditorTabs(panel, accordion);

  const workspaceLayer = document.createElement("div");
  workspaceLayer.className = "ae-workspace-layer";
  workspaceLayer.hidden = true;
  workspaceLayer.innerHTML = `
    <section class="ae-workspace" data-workspace="relationship" role="dialog" aria-modal="true" aria-labelledby="ae-map-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-map-workspace-title">خريطة ترابط المشاهد</h2><p>استعرض مسارات الجولة وافتح المشاهد أو نقاط الانتقال مباشرة.</p></div><button type="button" data-workspace-close aria-label="إغلاق خريطة الترابط">إغلاق</button></header>
      <div class="ae-workspace-toolbar" role="toolbar" aria-label="أدوات عرض خريطة الترابط">
        <button type="button" data-ae="map-zoom-in" aria-label="تكبير الخريطة">تكبير</button>
        <button type="button" data-ae="map-zoom-out" aria-label="تصغير الخريطة">تصغير</button>
        <button type="button" data-ae="map-fit">ملاءمة العرض</button>
        <button type="button" data-ae="map-reset">إعادة ضبط العرض</button>
        <output data-ae="map-zoom-output">100%</output>
      </div>
      <div class="ae-relationship-map ae-workspace-map" data-ae="relationship-map" role="region" aria-label="خريطة علاقات المشاهد"></div>
    </section>
    <section class="ae-workspace" data-workspace="images" role="dialog" aria-modal="true" aria-labelledby="ae-image-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-image-workspace-title">مكتبة الصور</h2><p>ابحث وصفِّ الصور وحدد عدة صور لإضافتها كمشاهد.</p></div><button type="button" data-workspace-close aria-label="إغلاق مكتبة الصور">إغلاق</button></header>
      <div class="ae-image-manager" data-ae="image-manager">
        <div class="ae-workspace-toolbar ae-image-library-toolbar">
          <label><span>البحث</span><input type="search" data-ae="image-search" placeholder="ابحث باسم الملف أو المشهد أو ID" aria-label="البحث في مكتبة الصور"></label>
          <label><span>الحالة</span><select data-ae="image-filter" aria-label="تصفية الصور حسب الحالة"><option value="all">الكل</option><option value="used">مستخدمة</option><option value="unused">غير مستخدمة</option><option value="broken">تالفة</option><option value="missing">مفقودة</option></select></label>
          <label><span>الترتيب</span><select data-ae="image-sort" aria-label="ترتيب الصور"><option value="name">الاسم</option><option value="modified">تاريخ التعديل</option><option value="status">الحالة</option><option value="size">الحجم</option></select></label>
          <button type="button" data-ae="image-view-toggle" aria-pressed="false">عرض قائمة</button>
        </div>
        <div class="ae-actions">
          <button type="button" data-ae="image-upload">رفع صور</button>
          <button type="button" data-ae="image-refresh">فحص الصور</button>
          <button type="button" data-ae="image-add-scenes">إضافة المحدد كمشاهد</button>
        </div>
        <input type="file" data-ae="image-file-input" accept="image/jpeg,image/png,image/webp" multiple hidden>
        <p class="ae-hint" data-ae="image-help"></p>
        <p class="ae-image-status" data-ae="image-status" role="status"></p>
        <p class="ae-library-empty" data-ae="image-library-empty" hidden>لا توجد صور مطابقة للبحث والتصفية.</p>
        <div class="ae-image-library" data-ae="image-library-results" role="list" aria-label="نتائج مكتبة الصور"></div>
      </div>
    </section>
    <section class="ae-workspace" data-workspace="import" role="dialog" aria-modal="true" aria-labelledby="ae-import-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-import-workspace-title">استيراد نسخة احتياطية</h2><p>عاين النسخة الاحتياطية قبل استعادتها. لن تتغيّر المسودة الحالية إلا بعد التأكيد.</p></div><button type="button" data-workspace-close aria-label="إغلاق نافذة الاستيراد">إغلاق</button></header>
      <div class="ae-import-preview" data-ae="import-preview" role="region" aria-label="معاينة النسخة الاحتياطية"></div>
      <div class="ae-actions ae-import-actions">
        <button type="button" class="ae-publish-button" data-ae="import-restore" disabled>استعادة النسخة</button>
        <button type="button" data-ae="import-cancel">إلغاء</button>
      </div>
    </section>
    <section class="ae-workspace" data-workspace="image-approval" role="dialog" aria-modal="true" aria-labelledby="ae-image-approval-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-image-approval-title">اعتماد صور الإنتاج</h2><p>راجع كل مسار واسم وبصمة قبل نسخ أي ملف أو تعديل المسودة.</p></div><button type="button" data-workspace-close aria-label="إغلاق اعتماد صور الإنتاج">إغلاق</button></header>
      <div class="ae-approval-preview" data-ae="image-approval-preview" role="region" aria-label="معاينة اعتماد صور الإنتاج"></div>
      <label class="ae-check ae-approval-confirm"><input type="checkbox" data-ae="image-approval-check"><span data-ae="image-approval-confirmation"></span></label>
      <div class="ae-actions ae-import-actions">
        <button type="button" class="ae-publish-button" data-ae="image-approval-apply" disabled>اعتماد ونسخ الصور</button>
        <button type="button" data-ae="image-approval-cancel">إلغاء</button>
      </div>
      <p class="ae-image-status" data-ae="image-approval-status" role="status"></p>
    </section>
    <section class="ae-workspace ae-network-workspace" data-workspace="network" role="dialog" aria-modal="true" aria-labelledby="ae-network-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-network-workspace-title">فتح على الهاتف · رمز QR</h2><p>مشاركة محلية آمنة بين الأجهزة المتصلة بالشبكة نفسها.</p></div><button type="button" data-workspace-close aria-label="إغلاق نافذة الشبكة">إغلاق</button></header>
      <div class="ae-import-preview ae-network-body" data-ae="network-body" role="region" aria-label="معلومات وصول الشبكة المحلية"></div>
      <div class="ae-actions ae-import-actions">
        <button type="button" data-ae="network-copy" disabled>نسخ الرابط</button>
        <button type="button" data-ae="network-refresh">تحديث معلومات الشبكة</button>
        <button type="button" data-ae="network-close">إغلاق</button>
      </div>
      <p class="ae-network-status" data-ae="network-status" role="status" aria-live="polite"></p>
    </section>`;
  document.body.appendChild(workspaceLayer);

  // نافذة تأكيد عربية مدمجة قابلة لإعادة الاستخدام (RTL، محاصرة التركيز، Esc)
  // لتأكيد الإضافة الجماعية وحوار "حفظ ثم تحديث". لا نستعمل confirm()/alert()
  // لأن هذه الحوارات تحتاج نصوص أزرار عربية مخصّصة وحالة "جارٍ الحفظ".
  const dialogLayer = document.createElement("div");
  dialogLayer.className = "ae-dialog-layer";
  dialogLayer.hidden = true;
  dialogLayer.innerHTML = `
    <div class="ae-dialog" role="dialog" aria-modal="true" aria-labelledby="ae-dialog-title" aria-describedby="ae-dialog-message" tabindex="-1">
      <h2 id="ae-dialog-title" data-ae="dialog-title"></h2>
      <p id="ae-dialog-message" data-ae="dialog-message"></p>
      <p class="ae-dialog-error" data-ae="dialog-error" role="alert" hidden></p>
      <div class="ae-actions ae-dialog-actions">
        <button type="button" data-ae="dialog-cancel"></button>
        <button type="button" class="ae-publish-button" data-ae="dialog-confirm"></button>
      </div>
    </div>`;
  document.body.appendChild(dialogLayer);

  const previewExit = document.createElement("button");
  previewExit.type = "button";
  previewExit.id = "ae-preview-exit";
  previewExit.textContent = "العودة للتحرير · Esc";
  previewExit.hidden = true;
  document.body.appendChild(previewExit);

  const previewBadge = document.createElement("div");
  previewBadge.id = "ae-preview-badge";
  previewBadge.textContent = "معاينة المسودة — غير منشورة";
  previewBadge.hidden = true;
  document.body.appendChild(previewBadge);

  const crosshair = document.createElement("div");
  crosshair.id = "ae-crosshair";
  viewer.container.appendChild(crosshair);

  const hotspotDropPreview = document.createElement("div");
  hotspotDropPreview.id = "ae-hotspot-drop-preview";
  hotspotDropPreview.className = "bn8-hotspot";
  hotspotDropPreview.setAttribute("aria-hidden", "true");
  hotspotDropPreview.hidden = true;
  viewer.container.appendChild(hotspotDropPreview);

  const $ = (name) => panel.querySelector(`[data-ae="${name}"]`)
    || workspaceLayer.querySelector(`[data-ae="${name}"]`)
    || dialogLayer.querySelector(`[data-ae="${name}"]`);
  const els = {
    headerScene: $("header-scene"),
    headerHotspot: $("header-hotspot"),
    node: $("node"),
    cursor: $("cursor"),
    center: $("center"),
    link: $("link"),
    hotspots: $("hotspots"),
    hotspotEmpty: $("hotspot-empty"),
    emptyAdd: $("empty-add"),
    emptyScenes: $("empty-scenes"),
    emptyNearest: $("empty-nearest"),
    hotspotSummary: $("hotspot-summary"),
    summaryLabel: $("summary-label"),
    summaryType: $("summary-type"),
    summaryId: $("summary-id"),
    summarySource: $("summary-source"),
    summaryTarget: $("summary-target"),
    summaryPosition: $("summary-position"),
    summaryAppearance: $("summary-appearance"),
    hotspotAdvanced: $("hotspot-advanced"),
    advancedId: $("advanced-id"),
    advancedLabel: $("advanced-label"),
    advancedIcon: $("advanced-icon"),
    advancedViewField: $("advanced-view-field"),
    out: $("out"),
    note: $("note"),
    draftState: $("draft-state"),
    draftSafetyStatus: $("draft-safety-status"),
    validateTour: $("validate-tour"),
    downloadBackup: $("download-backup"),
    importBackup: $("import-backup"),
    importFile: $("import-file"),
    importPreview: $("import-preview"),
    importRestore: $("import-restore"),
    importCancel: $("import-cancel"),
    openNetwork: $("open-network"),
    networkBody: $("network-body"),
    networkCopy: $("network-copy"),
    networkRefresh: $("network-refresh"),
    networkClose: $("network-close"),
    networkStatus: $("network-status"),
    validationSummary: $("validation-summary"),
    validationResults: $("validation-results"),
    connectivityPanels: $("connectivity-panels"),
    relationshipMap: $("relationship-map"),
    mapScenesCount: $("map-scenes-count"),
    mapLinksCount: $("map-links-count"),
    mapUnreachableCount: $("map-unreachable-count"),
    mapBrokenCount: $("map-broken-count"),
    openMapWorkspace: $("open-map-workspace"),
    mapZoomIn: $("map-zoom-in"),
    mapZoomOut: $("map-zoom-out"),
    mapFit: $("map-fit"),
    mapReset: $("map-reset"),
    mapZoomOutput: $("map-zoom-output"),
    undo: $("undo"),
    redo: $("redo"),
    saveStatus: $("save-status"),
    saveRetry: $("save-retry"),
    resizeHandle: $("resize-handle"),
    railExpand: $("rail-expand"),
    railSave: $("rail-save"),
    railTab: $("rail-tab"),
    railValidation: $("rail-validation"),
    publish: $("publish"),
    restorePublished: $("restore-published"),
    publishHelp: $("publish-help"),
    publishStatus: $("publish-status"),
    centerBtn: $("center-btn"),
    goto: $("goto"),
    dest: $("dest"),
    destSet: $("dest-set"),
    destClear: $("dest-clear"),
    capture: $("capture"),
    variants: $("variants"),
    sizeControls: $("size-controls"),
    size: $("size"),
    sizeOut: $("size-out"),
    sizeMinus: $("size-minus"),
    sizePlus: $("size-plus"),
    applySizeAll: $("apply-size-all"),
    ringControls: $("ring-controls"),
    ringGround: $("ring-ground"),
    preview: $("preview"),
    source: $("source"),
    target: $("target"),
    scenes: $("scenes"),
    destinationSelect: $("destination-select"),
    sceneSearch: $("scene-search"),
    sceneViewToggle: $("scene-view-toggle"),
    sceneSearchEmpty: $("scene-search-empty"),
    initialView: $("initial-view"),
    initialSet: $("initial-set"),
    initialCapture: $("initial-capture"),
    initialPreview: $("initial-preview"),
    initialReset: $("initial-reset"),
    thumbnailView: $("thumbnail-view"),
    thumbnailSet: $("thumbnail-set"),
    thumbnailCapture: $("thumbnail-capture"),
    thumbnailPreview: $("thumbnail-preview"),
    thumbnailStatus: $("thumbnail-status"),
    filmstripEnabled: $("filmstrip-enabled"),
    filmstripOrder: $("filmstrip-order"),
    numberingEnabled: $("numbering-enabled"),
    numberingPrefix: $("numbering-prefix"),
    numberingLanguage: $("numbering-language"),
    numberingPreview: $("numbering-preview"),
    tileStatus: $("tile-status"),
    tileGenerate: $("tile-generate"),
    tileDelete: $("tile-delete"),
    tileGenerateAll: $("tile-generate-all"),
    tileInfo: $("tile-info"),
    tileRefresh: $("tile-refresh"),
    tileSceneName: $("tile-scene-name"),
    tileSourceResolution: $("tile-source-resolution"),
    tileHighestResolution: $("tile-highest-resolution"),
    tileVersion: $("tile-version"),
    tileCount: $("tile-count"),
    imageManager: $("image-manager"),
    imageUpload: $("image-upload"),
    imageRefresh: $("image-refresh"),
    imageAddScenes: $("image-add-scenes"),
    imageAddAllUnused: $("image-add-all-unused"),
    refreshEditor: $("refresh-editor"),
    dialogTitle: $("dialog-title"),
    dialogMessage: $("dialog-message"),
    dialogError: $("dialog-error"),
    dialogCancel: $("dialog-cancel"),
    dialogConfirm: $("dialog-confirm"),
    imageFileInput: $("image-file-input"),
    imageHelp: $("image-help"),
    imageStatus: $("image-status"),
    imageLibraryResults: $("image-library-results"),
    imageLibraryEmpty: $("image-library-empty"),
    imageSearch: $("image-search"),
    imageFilter: $("image-filter"),
    imageSort: $("image-sort"),
    imageViewToggle: $("image-view-toggle"),
    imageTotalCount: $("image-total-count"),
    imageUsedCount: $("image-used-count"),
    imageUnusedCount: $("image-unused-count"),
    imageBrokenCount: $("image-broken-count"),
    imageMissingCount: $("image-missing-count"),
    imageSelectionSummary: $("image-selection-summary"),
    imageUploadCompact: $("image-upload-compact"),
    imageRefreshCompact: $("image-refresh-compact"),
    openImageWorkspace: $("open-image-workspace"),
    openImageApproval: $("open-image-approval"),
    imageApprovalPreview: $("image-approval-preview"),
    imageApprovalCheck: $("image-approval-check"),
    imageApprovalConfirmation: $("image-approval-confirmation"),
    imageApprovalApply: $("image-approval-apply"),
    imageApprovalCancel: $("image-approval-cancel"),
    imageApprovalStatus: $("image-approval-status"),
    deleteHotspot: $("delete-hotspot"),
    duplicateHotspot: $("duplicate-hotspot"),
    orientationControls: $("orientation-controls"),
    orientation: $("orientation"),
    angle: $("angle"),
    angleOut: $("angle-out"),
    angleMinus: $("angle-minus"),
    anglePlus: $("angle-plus"),
    applyAngleAll: $("apply-angle-all"),
    zoomInitial: $("zoom-initial"),
    zoomInitialOut: $("zoom-initial-out"),
    zoomMin: $("zoom-min"),
    zoomMax: $("zoom-max"),
    zoomLimitsOut: $("zoom-limits-out"),
    zoomRange: $("zoom-range"),
    pitchEnabled: $("pitch-enabled"),
    pitchUp: $("pitch-up"),
    pitchUpOut: $("pitch-up-out"),
    pitchDown: $("pitch-down"),
    pitchDownOut: $("pitch-down-out"),
    levelPitch: $("level-pitch"),
    levelPitchOut: $("level-pitch-out"),
    levelRoll: $("level-roll"),
    levelRollOut: $("level-roll-out"),
    verticalSection: $("vertical-section"),
    verticalAlign: $("vertical-align"),
    verticalOut: $("vertical-out"),
    nadirEnabled: $("nadir-enabled"),
    nadirGlobal: $("nadir-global"),
    nadirGlobalOut: $("nadir-global-out"),
    nadirGlobalMode: $("nadir-global-mode"),
    nadirGlobalSolid: $("nadir-global-solid"),
    nadirGlobalBlur: $("nadir-global-blur"),
    nadirGlobalColor: $("nadir-global-color"),
    nadirGlobalHex: $("nadir-global-hex"),
    nadirGlobalBlurStrength: $("nadir-global-blur-strength"),
    nadirGlobalBlurOut: $("nadir-global-blur-out"),
    nadirGlobalFeather: $("nadir-global-feather"),
    nadirGlobalFeatherOut: $("nadir-global-feather-out"),
    nadirMode: $("nadir-mode"),
    nadirSceneDisabled: $("nadir-scene-disabled"),
    nadirScene: $("nadir-scene"),
    nadirSceneOut: $("nadir-scene-out"),
    nadirSceneAppearance: $("nadir-scene-appearance"),
    nadirSceneMode: $("nadir-scene-mode"),
    nadirSceneSolid: $("nadir-scene-solid"),
    nadirSceneBlur: $("nadir-scene-blur"),
    nadirSceneColor: $("nadir-scene-color"),
    nadirSceneHex: $("nadir-scene-hex"),
    nadirSceneBlurStrength: $("nadir-scene-blur-strength"),
    nadirSceneBlurOut: $("nadir-scene-blur-out"),
    nadirSceneFeather: $("nadir-scene-feather"),
    nadirSceneFeatherOut: $("nadir-scene-feather-out"),
    nadirPickGlobal: $("nadir-pick-global"),
    nadirPickScene: $("nadir-pick-scene"),
    nadirPickStatus: $("nadir-pick-status"),
    nadirCustom: $("nadir-custom"),
    nadirUseGlobal: $("nadir-use-global"),
  };

  let activeWorkspace = null;
  let workspaceOpener = null;
  let relationshipMapZoom = 1;
  let renderedRelationshipSignature = "";

  const workspacePanel = (name) => workspaceLayer.querySelector(`[data-workspace="${name}"]`);
  const applyRelationshipMapZoom = () => {
    const svg = els.relationshipMap.querySelector("svg");
    if (svg) {
      const width = Number(svg.getAttribute("width")) || 960;
      const height = Number(svg.getAttribute("height")) || 540;
      svg.style.width = `${width * relationshipMapZoom}px`;
      svg.style.height = `${height * relationshipMapZoom}px`;
    }
    els.mapZoomOutput.value = `${Math.round(relationshipMapZoom * 100)}%`;
  };
  const closeWorkspace = ({ restoreFocus = true } = {}) => {
    if (!activeWorkspace) return;
    workspacePanel(activeWorkspace).hidden = true;
    workspaceLayer.hidden = true;
    document.body.classList.remove("ae-workspace-open");
    activeWorkspace = null;
    if (restoreFocus) workspaceOpener?.focus();
    workspaceOpener = null;
  };
  const openWorkspace = (name, opener) => {
    if (activeWorkspace) closeWorkspace({ restoreFocus: false });
    activeWorkspace = name;
    workspaceOpener = opener;
    workspaceLayer.hidden = false;
    for (const workspace of workspaceLayer.querySelectorAll("[data-workspace]")) {
      workspace.hidden = workspace.dataset.workspace !== name;
    }
    document.body.classList.add("ae-workspace-open");
    if (name === "relationship") {
      renderTourAnalysis();
      applyRelationshipMapZoom();
    } else if (name === "images") {
      renderImageManager();
    } else if (name === "network") {
      renderNetworkInfo();
    }
    requestAnimationFrame(() => workspacePanel(name)?.focus());
  };
  workspaceLayer.addEventListener("click", (event) => {
    if (event.target.closest("[data-workspace-close]")) closeWorkspace();
  });
  workspaceLayer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeWorkspace();
      return;
    }
    if (event.key !== "Tab" || !activeWorkspace) return;
    const focusable = [...workspacePanel(activeWorkspace).querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex='-1'])")]
      .filter((element) => !element.hidden && element.getClientRects().length);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  /* نافذة تأكيد عربية مدمجة قابلة لإعادة الاستخدام. */
  let dialogState = null;
  const closeDialog = () => {
    if (!dialogState) return;
    const previousFocus = dialogState.previousFocus;
    dialogState = null;
    dialogLayer.hidden = true;
    document.body.classList.remove("ae-dialog-open");
    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  };
  const openDialog = ({ title, message, confirmLabel, cancelLabel, confirmDanger = false, onConfirm, onCancel }) => {
    els.dialogTitle.textContent = title;
    els.dialogMessage.textContent = message;
    els.dialogError.hidden = true;
    els.dialogError.textContent = "";
    els.dialogConfirm.textContent = confirmLabel;
    els.dialogCancel.textContent = cancelLabel;
    els.dialogConfirm.disabled = false;
    els.dialogCancel.disabled = false;
    els.dialogConfirm.classList.toggle("ae-button--danger", confirmDanger);
    els.dialogConfirm.classList.toggle("ae-publish-button", !confirmDanger);
    dialogState = { onConfirm, onCancel, previousFocus: document.activeElement };
    dialogLayer.hidden = false;
    document.body.classList.add("ae-dialog-open");
    requestAnimationFrame(() => els.dialogConfirm.focus());
  };
  const cancelDialog = () => {
    if (!dialogState || els.dialogCancel.disabled) return;
    const handler = dialogState.onCancel;
    closeDialog();
    handler?.();
  };
  els.dialogCancel.addEventListener("click", cancelDialog);
  els.dialogConfirm.addEventListener("click", () => dialogState?.onConfirm?.());
  dialogLayer.addEventListener("click", (event) => {
    if (event.target === dialogLayer) cancelDialog();
  });
  dialogLayer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelDialog(); return; }
    if (event.key !== "Tab") return;
    const focusable = [els.dialogCancel, els.dialogConfirm].filter((button) => !button.disabled);
    if (!focusable.length) { event.preventDefault(); return; }
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  els.openMapWorkspace.addEventListener("click", (event) => openWorkspace("relationship", event.currentTarget));
  els.openImageWorkspace.addEventListener("click", (event) => openWorkspace("images", event.currentTarget));
  els.mapZoomIn.addEventListener("click", () => { relationshipMapZoom = Math.min(2, relationshipMapZoom + 0.15); applyRelationshipMapZoom(); });
  els.mapZoomOut.addEventListener("click", () => { relationshipMapZoom = Math.max(0.5, relationshipMapZoom - 0.15); applyRelationshipMapZoom(); });
  els.mapReset.addEventListener("click", () => { relationshipMapZoom = 1; els.relationshipMap.scrollTo({ left: 0, top: 0 }); applyRelationshipMapZoom(); });
  els.mapFit.addEventListener("click", () => {
    const svg = els.relationshipMap.querySelector("svg");
    if (!svg) return;
    relationshipMapZoom = Math.min(1.5, Math.max(0.5, (els.relationshipMap.clientWidth - 24) / Number(svg.getAttribute("width"))));
    applyRelationshipMapZoom();
  });

  const dockedMedia = window.matchMedia(`(min-width: ${EDITOR_DOCK_BREAKPOINT}px)`);
  const minimizeButton = panel.querySelector(".ae-min");
  const railTabs = new Map([
    ["edit", ["ت", "التحرير"]],
    ["scenes", ["م", "المشاهد"]],
    ["assets", ["ص", "الصور والملفات"]],
    ["inspection", ["ف", "الفحص"]],
  ]);
  let editorWidth = EDITOR_WIDTH_DEFAULT;
  let editorCollapsed = false;
  let autoSizeFrame = 0;
  let resizeFrame = 0;
  let pendingResizeWidth = null;
  let resizeGesture = null;
  let sceneBrowserListView = false;

  try {
    const storedWidth = Number(localStorage.getItem(EDITOR_WIDTH_KEY));
    if (Number.isFinite(storedWidth) && storedWidth > 0) editorWidth = storedWidth;
    editorCollapsed = localStorage.getItem(EDITOR_COLLAPSED_KEY) === "true";
  } catch { /* UI state is optional. */ }

  const editorWidthLimits = () => ({
    min: EDITOR_WIDTH_MIN,
    max: Math.max(EDITOR_WIDTH_MIN, Math.min(
      EDITOR_WIDTH_MAX,
      Math.floor(window.innerWidth * 0.42),
      window.innerWidth - EDITOR_MIN_VIEWER_WIDTH
    )),
  });

  const scheduleViewerAutoSize = () => {
    cancelAnimationFrame(autoSizeFrame);
    autoSizeFrame = requestAnimationFrame(() => {
      autoSizeFrame = 0;
      viewer.autoSize();
    });
  };

  const syncSidebarLayout = () => {
    const docked = dockedMedia.matches && !previewing;
    const { min, max } = editorWidthLimits();
    const appliedWidth = Math.min(max, Math.max(min, editorWidth));
    panel.style.setProperty("--ae-sidebar-width", `${appliedWidth}px`);
    document.body.style.setProperty(
      "--ae-editor-layout-width",
      `${docked ? (editorCollapsed ? EDITOR_COLLAPSED_WIDTH : appliedWidth) : 0}px`
    );
    els.resizeHandle.setAttribute("aria-valuemin", String(min));
    els.resizeHandle.setAttribute("aria-valuemax", String(max));
    els.resizeHandle.setAttribute("aria-valuenow", String(Math.round(appliedWidth)));
    els.resizeHandle.setAttribute("aria-valuetext", `${Math.round(appliedWidth)} بكسل`);
    scheduleViewerAutoSize();
  };

  const setEditorWidth = (width, { persist = false } = {}) => {
    const { min, max } = editorWidthLimits();
    editorWidth = Math.min(max, Math.max(min, Number(width) || EDITOR_WIDTH_DEFAULT));
    syncSidebarLayout();
    if (persist) {
      try { localStorage.setItem(EDITOR_WIDTH_KEY, String(Math.round(editorWidth))); } catch { /* UI state is optional. */ }
    }
  };

  const setEditorCollapsed = (collapsed, { persist = true } = {}) => {
    editorCollapsed = !!collapsed;
    panel.classList.toggle("is-collapsed", editorCollapsed);
    minimizeButton.setAttribute("aria-expanded", String(!editorCollapsed));
    minimizeButton.setAttribute("aria-label", editorCollapsed ? "توسيع الشريط الجانبي" : "تصغير الشريط الجانبي");
    minimizeButton.title = editorCollapsed ? "توسيع الشريط الجانبي" : "تصغير الشريط الجانبي";
    minimizeButton.textContent = editorCollapsed ? "+" : "−";
    if (persist) {
      try { localStorage.setItem(EDITOR_COLLAPSED_KEY, String(editorCollapsed)); } catch { /* UI state is optional. */ }
    }
    syncSidebarLayout();
  };

  const updateRailTab = (tabId) => {
    const [shortLabel, label] = railTabs.get(tabId) || railTabs.get("edit");
    els.railTab.textContent = shortLabel;
    els.railTab.title = `القسم النشط: ${label}`;
    els.railTab.setAttribute("aria-label", `القسم النشط: ${label}`);
  };

  panel.addEventListener("ae-tab-change", (event) => updateRailTab(event.detail.tabId));
  updateRailTab(editorTabs.activeTab);
  minimizeButton.addEventListener("click", () => setEditorCollapsed(!editorCollapsed));
  els.railExpand.addEventListener("click", () => setEditorCollapsed(false));
  els.resizeHandle.addEventListener("dblclick", () => setEditorWidth(EDITOR_WIDTH_DEFAULT, { persist: true }));
  els.resizeHandle.addEventListener("keydown", (event) => {
    if (!dockedMedia.matches || editorCollapsed) return;
    const step = event.shiftKey ? 40 : 10;
    let width = null;
    if (event.key === "ArrowLeft") width = editorWidth + step;
    else if (event.key === "ArrowRight") width = editorWidth - step;
    else if (event.key === "Home") width = editorWidthLimits().min;
    else if (event.key === "End") width = editorWidthLimits().max;
    if (width == null) return;
    event.preventDefault();
    setEditorWidth(width, { persist: true });
  });
  els.resizeHandle.addEventListener("pointerdown", (event) => {
    if (!dockedMedia.matches || editorCollapsed || event.button !== 0) return;
    event.preventDefault();
    resizeGesture = { pointerId: event.pointerId, startX: event.clientX, startWidth: editorWidth };
    els.resizeHandle.setPointerCapture(event.pointerId);
    document.body.classList.add("ae-resizing");
  });
  els.resizeHandle.addEventListener("pointermove", (event) => {
    if (!resizeGesture || resizeGesture.pointerId !== event.pointerId) return;
    event.preventDefault();
    pendingResizeWidth = resizeGesture.startWidth + resizeGesture.startX - event.clientX;
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      setEditorWidth(pendingResizeWidth);
    });
  });
  const finishSidebarResize = (event) => {
    if (!resizeGesture || resizeGesture.pointerId !== event.pointerId) return;
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = 0;
      setEditorWidth(pendingResizeWidth);
    }
    resizeGesture = null;
    pendingResizeWidth = null;
    document.body.classList.remove("ae-resizing");
    if (els.resizeHandle.hasPointerCapture(event.pointerId)) els.resizeHandle.releasePointerCapture(event.pointerId);
    setEditorWidth(editorWidth, { persist: true });
  };
  els.resizeHandle.addEventListener("pointerup", finishSidebarResize);
  els.resizeHandle.addEventListener("pointercancel", finishSidebarResize);
  dockedMedia.addEventListener("change", syncSidebarLayout);
  window.addEventListener("resize", syncSidebarLayout);
  document.addEventListener("fullscreenchange", scheduleViewerAutoSize);
  setEditorCollapsed(editorCollapsed, { persist: false });

  const currentNodeId = () => tour.getCurrentNode()?.id ?? model.nodes[0]?.id ?? null;
  const normaliseHotspotIndex = (value) => {
    if (value === "" || value == null) return -1;
    const index = Number(value);
    return Number.isInteger(index) && index >= 0 ? index : -1;
  };
  const selectHotspot = (index, nodeId = currentNodeId()) => {
    const resolvedIndex = normaliseHotspotIndex(index);
    const link = model.listLinks(nodeId)[resolvedIndex];
    selectedIndex = link ? resolvedIndex : -1;
    selectedHotspotId = link?.data?.hotspotId || null;
    return link || null;
  };
  const reconcileHotspotSelection = (nodeId = currentNodeId()) => {
    const links = model.listLinks(nodeId);
    if (selectedHotspotId) {
      const stableIndex = links.findIndex((link) => link.data?.hotspotId === selectedHotspotId);
      if (stableIndex >= 0) {
        selectedIndex = stableIndex;
        return;
      }
      selectedIndex = -1;
      selectedHotspotId = null;
      return;
    }
    if (selectedIndex >= 0 && selectedIndex < links.length) {
      selectedHotspotId = links[selectedIndex]?.data?.hotspotId || null;
    } else {
      selectedIndex = -1;
    }
  };
  // واجهات المحرر غير المدمّرة (المسودة/الصور/البلاطات) تعمل على loopback أو LAN موثوق؛
  // النشر والحذف يبقيان على المضيف المحلي (loopback) فقط، ويفرضه الخادم أيضًا.
  const localPublishingAvailable = isLocalEditorHostname(location.hostname);
  const publishAllowed = isLoopbackHostname(location.hostname);
  els.publish.disabled = !publishAllowed;
  els.publishHelp.textContent = publishAllowed
    ? "النشر المحلي يحدّث ملف الإعداد القابل للنشر ثم يعيد بناء الموقع."
    : localPublishingAvailable
      ? "النشر يتم من الجهاز المضيف (localhost) فقط، وليس عبر رابط الشبكة المحلية."
      : "النشر معطّل على الموقع المنشور. افتح المحرر عبر npm run dev لنشر التغييرات.";
  els.restorePublished.disabled = !publishAllowed;

  /* حالة التقاط اتجاه الوصول:
   * { sourceNodeId, linkIndex, targetNodeId } أثناء وجود المستخدم في المشهد الهدف. */
  let capturing = null;
  let deletePending = null;
  let colorPicking = null;
  let hotspotSceneDrag = null;
  let hotspotAutoPanFrame = 0;
  let hotspotAutoPanTime = 0;
  let selectedNodeId = currentNodeId();
  let pendingHotspotSelection = null;
  let suppressViewerClickUntil = 0;
  let draggedHotspot = null;
  let draftSaveTimer = null;
  let deferredDraftTimer = null;
  let deferredAnalysisTimer = null;
  let deferredTechnicalTimer = null;
  let deferredHotspotPersistTimer = null;
  // مصدر الحقيقة الوحيد لمراجعة الحفظ على الخادم وحالة "غير محفوظ".
  const revisionTracker = createSaveRevisionTracker();
  let failedDraft = null;
  let localDraftSaved = false;
  let serverDraftSaved = false;
  let draftHasDurableCopy = false;
  let draftValidationValid = true;
  let bulkAddInProgress = false;

  // خط الأساس "المحفوظ": مسودة الخادم عند الإقلاع هي حالة محفوظة بالفعل، وكذلك
  // حين لا يتوفّر خادم أصلًا (لا شيء يُحفظ عليه). أما مسودة المتصفح المحلية غير
  // المؤكَّدة على خادم متاح فتبقى "غير محفوظة" حتى يؤكّدها الخادم.
  if (draftSource !== "browser" || !localPublishingAvailable) {
    revisionTracker.seedSaved(JSON.stringify(model.toConfiguration()));
  }
  const isEditorDirty = () =>
    revisionTracker.isDirty(JSON.stringify(model.toConfiguration()));
  const history = [];
  let historyIndex = -1;
  let historyRestoring = false;
  let lastHistoryChange = { key: "", time: 0 };
  let forcedHistoryKey = null;
  let hotspotIdSequence = 0;
  let destructiveActionPending = false;
  let duplicateActionUntil = 0;
  let sceneViewCapture = null;
  let thumbnailCapture = null;
  let endDestinationSectionWorkflow = null;
  let endSceneViewSectionWorkflow = null;
  let endThumbnailSectionWorkflow = null;
  let thumbnailPreviewFrame = null;
  let thumbnailPreviewObserver = null;
  let thumbnailPreviewRenderToken = 0;
  const thumbnailRevisions = new Map();
  const tileStates = new Map();
  const processingTiles = new Set();
  let bulkTiles = false;
  let bulkAppearanceBusy = false;
  let bulkAppearanceUntil = 0;
  const renderDiagnostics = new URLSearchParams(location.search).get("debugRender") === "1"
    ? { full: 0, appearance: 0, position: 0, analysis: 0, relationshipMap: 0, imageLibrary: 0, tiles: 0 }
    : null;
  const countRenderDomain = (domain) => {
    if (renderDiagnostics) {
      renderDiagnostics[domain] += 1;
      panel.dataset.renderDiagnostics = JSON.stringify(renderDiagnostics);
    }
  };
  if (renderDiagnostics) window.__beitNhar8RenderDiagnostics = renderDiagnostics;

  function uniqueHotspotId() {
    const used = new Set(model.nodes.flatMap((node) =>
      model.listLinks(node.id).map((link) => link.data?.hotspotId).filter(Boolean)));
    let id;
    do {
      hotspotIdSequence += 1;
      id = `hotspot-${Date.now().toString(36)}-${hotspotIdSequence.toString(36)}`;
    } while (used.has(id));
    return id;
  }

  function updateHistoryButtons() {
    els.undo.disabled = historyIndex <= 0;
    els.redo.disabled = historyIndex < 0 || historyIndex >= history.length - 1;
  }

  function historyContext(config) {
    const position = viewer.getPosition();
    return {
      config: cloneTourConfiguration(config),
      sceneId: currentNodeId(),
      selectedIndex,
      selectedHotspotId,
      view: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() },
    };
  }

  function classifyHistoryChange(previous, next) {
    if (!previous) return { key: "initial", groupable: false };
    if (forcedHistoryKey) {
      const key = forcedHistoryKey;
      forcedHistoryKey = null;
      return { key, groupable: false };
    }
    const previousIds = previous.scenes.map((scene) => scene.id).join("|");
    const nextIds = next.scenes.map((scene) => scene.id).join("|");
    if (previousIds !== nextIds) return { key: "scene-structure", groupable: false };
    if (JSON.stringify(previous.tourSettings?.filmstrip?.order) !== JSON.stringify(next.tourSettings?.filmstrip?.order)) {
      return { key: "filmstrip-order", groupable: false };
    }
    for (let sceneIndex = 0; sceneIndex < next.scenes.length; sceneIndex += 1) {
      const before = previous.scenes[sceneIndex];
      const after = next.scenes[sceneIndex];
      if ((before.links?.length || 0) !== (after.links?.length || 0)) {
        return { key: `hotspot-structure:${after.id}`, groupable: false };
      }
      for (let linkIndex = 0; linkIndex < (after.links?.length || 0); linkIndex += 1) {
        const oldLink = before.links[linkIndex];
        const newLink = after.links[linkIndex];
        if (JSON.stringify(oldLink.position) !== JSON.stringify(newLink.position)) {
          return { key: `hotspot-position:${after.id}:${linkIndex}`, groupable: false };
        }
        const oldView = oldLink.data?.targetView ?? oldLink.data?.destinationView;
        const newView = newLink.data?.targetView ?? newLink.data?.destinationView;
        if (JSON.stringify(oldView) !== JSON.stringify(newView)) {
          return { key: `target-view:${after.id}:${linkIndex}`, groupable: false };
        }
      }
    }
    return { key: `property:${currentNodeId()}:${selectedIndex}`, groupable: true };
  }

  function observeHistory(config) {
    if (historyRestoring) return;
    const current = history[historyIndex]?.config;
    if (current && JSON.stringify(current) === JSON.stringify(config)) return;
    const change = classifyHistoryChange(current, config);
    const now = performance.now();
    if (historyIndex >= 0 && change.groupable && lastHistoryChange.key === change.key &&
        now - lastHistoryChange.time < 450 && historyIndex === history.length - 1) {
      history[historyIndex] = historyContext(config);
    } else {
      if (historyIndex < history.length - 1) history.splice(historyIndex + 1);
      history.push(historyContext(config));
      if (history.length > 50) history.shift();
      historyIndex = history.length - 1;
    }
    lastHistoryChange = { key: change.key, time: now };
    updateHistoryButtons();
  }
  const panoramaImages = new Map();

  function setColorPicking(target) {
    colorPicking = target;
    viewer.container.classList.toggle("ae-picking-color", !!target);
    els.nadirPickStatus.textContent = target
      ? "انقر أي نقطة ظاهرة في البانوراما لاختيار لون البكسل الفعلي · Esc للإلغاء"
      : "اختيار اللون يقرأ بكسل الصورة الأصلية عند نقطة النقر.";
  }

  async function samplePanoramaColor(data) {
    const node = model.getNode(currentNodeId());
    if (!node || data.textureX == null || data.textureY == null) return null;
    if (!panoramaImages.has(node.panorama)) {
      panoramaImages.set(node.panorama, new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = node.panorama;
      }));
    }
    const image = await panoramaImages.get(node.panorama);
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const x = Math.min(image.naturalWidth - 1, Math.max(0, Math.floor(data.textureX)));
    const y = Math.min(image.naturalHeight - 1, Math.max(0, Math.floor(data.textureY)));
    context.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }

  function note(msg) {
    els.note.textContent = msg;
    clearTimeout(note._t);
    note._t = setTimeout(() => (els.note.textContent = ""), 2600);
  }

  function setPublishStatus(message, type = "") {
    els.publishStatus.textContent = message;
    els.publishStatus.dataset.state = type;
  }

  let currentAnalysis = null;
  let currentAnalysisSignature = "";

  const issueDestination = (item) => {
    if (item.hotspotIndex != null) return { tab: "edit", section: "appearance" };
    const context = `${item.code || ""} ${item.message || ""}`;
    if (/tile/i.test(context)) return { tab: "assets", section: "tiles" };
    if (/panorama|thumbnail|image|الصورة|البانوراما/i.test(context)) return { tab: "assets", section: "images" };
    if (/filmstrip|numbering|ترقيم|الشريط/i.test(context)) return { tab: "scenes", section: "filmstrip" };
    if (/nadir|غطاء/i.test(context)) return { tab: "scenes", section: "nadir" };
    if (/viewSettings|initialView|sceneView|zoom|pitch|levelCorrection|العرض|التكبير|الميل/i.test(context)) {
      return { tab: "scenes", section: "scene-view" };
    }
    return item.sceneId ? { tab: "edit", section: "current-scene" } : { tab: "inspection", section: "validation" };
  };

  const issueButton = (item) => {
    const scene = model.getNode(item.sceneId);
    const link = item.hotspotIndex != null ? model.listLinks(item.sceneId)[item.hotspotIndex] : null;
    const hotspotName = link?.data?.hotspotLabel || link?.data?.hotspotId ||
      (item.hotspotIndex != null ? `نقطة ${item.hotspotIndex + 1}` : "");
    const destination = issueDestination(item);
    return `<button type="button" class="ae-validation-item" data-issue-scene="${escapeHtml(item.sceneId || "")}"` +
      ` data-issue-tab="${destination.tab}" data-issue-section="${destination.section}"` +
      `${item.hotspotIndex != null ? ` data-issue-hotspot="${item.hotspotIndex}"` : ""}>` +
      `<b>${escapeHtml(scene?.name || item.sceneId || "الجولة")}${scene?.id ? ` <small>(${escapeHtml(scene.id)})</small>` : ""}</b>` +
      `${hotspotName ? `<span>${escapeHtml(hotspotName)}</span>` : ""}<small>${escapeHtml(item.message)}</small></button>`;
  };

  function renderRelationshipMap(analysis) {
    if (!analysis || activeWorkspace !== "relationship") return;
    countRenderDomain("relationshipMap");
    const filmstrip = model.getFilmstripSettings();
    const numbering = model.getSceneNumbering();
    const visibleOrder = filmstrip.order.filter((id) => !filmstrip.hidden.includes(id));
    const numberingLanguage = numbering.language === "auto"
      ? (document.documentElement.lang?.startsWith("ar") ? "ar" : "en")
      : numbering.language;
    const truncateText = (value, maxLength) => value.length > maxLength
      ? `${value.slice(0, Math.max(1, maxLength - 1))}…`
      : value;
    const sceneDisplay = (scene) => {
      const visibleIndex = visibleOrder.indexOf(scene.id);
      if (!numbering.enabled || visibleIndex < 0) return { primary: scene.name, secondary: "" };
      const number = visibleIndex + 1;
      const primary = numbering.prefixMode === "scene"
        ? `${numberingLanguage === "ar" ? "مشهد" : "Scene"} ${number}`
        : String(number);
      return { primary, secondary: scene.name };
    };
    const sceneThumbnail = (scene) => {
      const generated = managedImages.find((image) => image.url === scene.panorama && image.valid && image.hasThumbnail)?.thumbnail || "";
      return { primary: scene.thumbnail || generated, fallback: scene.thumbnail && generated !== scene.thumbnail ? generated : "" };
    };
    const relationshipSignature = JSON.stringify({
      scenes: model.nodes.map(({ id, name }) => ({ id, name })),
      edges: analysis.connectivity.edges,
      unreachable: analysis.connectivity.unreachable,
      deadEnds: analysis.connectivity.deadEnds,
    });
    const unreachable = new Set(analysis.connectivity.unreachable);
    const deadEnds = new Set(analysis.connectivity.deadEnds);
    const current = currentNodeId();
    const sceneStates = (sceneId) => [
      sceneId === analysis.connectivity.startSceneId ? "البداية" : "",
      sceneId === current ? "الحالي" : "",
      unreachable.has(sceneId) ? "غير قابل للوصول" : "",
      deadEnds.has(sceneId) ? "نهاية مسار" : "",
    ].filter(Boolean);
    const statusBadges = (states) => {
      const widths = { "البداية": 46, "الحالي": 42, "غير قابل للوصول": 92, "نهاية مسار": 68 };
      const rows = [[]];
      let rowWidth = 0;
      for (const state of states) {
        const width = widths[state] || 56;
        if (rowWidth && rowWidth + 5 + width > 162) { rows.push([]); rowWidth = 0; }
        rows.at(-1).push({ state, width });
        rowWidth += (rowWidth ? 5 : 0) + width;
      }
      return rows.slice(0, 2).map((row, rowIndex) => {
        const total = row.reduce((sum, badge) => sum + badge.width, 0) + Math.max(0, row.length - 1) * 5;
        let x = (180 - total) / 2;
        return row.map(({ state, width }) => {
          const markup = `<g class="ae-map-badge" data-state="${escapeHtml(state)}"><rect x="${x}" y="${126 + rowIndex * 20}" width="${width}" height="16" rx="8"></rect><text x="${x + width / 2}" y="${138 + rowIndex * 20}" text-anchor="middle">${escapeHtml(state)}</text></g>`;
          x += width + 5;
          return markup;
        }).join("");
      }).join("");
    };
    if (relationshipSignature === renderedRelationshipSignature && els.relationshipMap.querySelector("svg")) {
      for (const node of els.relationshipMap.querySelectorAll("[data-map-scene]")) {
        const scene = model.getNode(node.dataset.mapScene);
        const states = sceneStates(node.dataset.mapScene);
        const stateText = states.join(" · ") || "مشهد";
        const display = sceneDisplay(scene);
        const thumbnail = sceneThumbnail(scene);
        node.classList.toggle("is-current", node.dataset.mapScene === current);
        node.classList.toggle("is-selected", node.dataset.mapScene === current);
        node.querySelector(".ae-map-label").textContent = truncateText(display.primary, 24);
        node.querySelector(".ae-map-scene-name").textContent = truncateText(display.secondary, 28);
        node.querySelector(".ae-map-badges").innerHTML = statusBadges(states);
        const image = node.querySelector(".ae-map-thumbnail");
        image.setAttribute("href", thumbnail.primary || "");
        image.dataset.fallback = thumbnail.fallback;
        image.dataset.fallbackTried = "";
        image.hidden = !thumbnail.primary;
        node.setAttribute("aria-label", `افتح ${scene?.name || node.dataset.mapScene}، ${stateText}`);
      }
      for (const edge of els.relationshipMap.querySelectorAll("[data-map-source]")) {
        const selected = edge.dataset.mapSource === current && Number(edge.dataset.mapHotspot) === selectedIndex;
        edge.nextElementSibling?.classList.toggle("is-selected", selected);
        const stateLabel = `${selected ? "، الرابط المحدد" : ""}${edge.dataset.mapBroken === "true" ? "، رابط مكسور" : ""}`;
        edge.setAttribute("aria-label", `${edge.dataset.mapSource} إلى ${edge.dataset.mapTarget || "وجهة مفقودة"}${stateLabel}`);
      }
      return;
    }
    const previousLeft = els.relationshipMap.scrollLeft;
    const previousTop = els.relationshipMap.scrollTop;
    const scenes = model.nodes;
    const columns = Math.max(1, Math.ceil(Math.sqrt(scenes.length)));
    const cellWidth = 230;
    const cellHeight = 220;
    const width = Math.max(440, columns * cellWidth + 60);
    const rows = Math.ceil(scenes.length / columns);
    const height = Math.max(250, rows * cellHeight + 70);
    const positions = new Map(scenes.map((scene, index) => [scene.id, {
      x: 40 + (index % columns) * cellWidth,
      y: 35 + Math.floor(index / columns) * cellHeight,
    }]));
    const edges = analysis.connectivity.edges.map((edge) => {
      const source = positions.get(edge.sourceId);
      const target = positions.get(edge.targetId);
      if (!source) return "";
      const x1 = source.x + 90, y1 = source.y + 92;
      const x2 = target ? target.x + 90 : source.x + 185;
      const y2 = target ? target.y + 92 : source.y - 15;
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 - 24;
      const selected = edge.sourceId === current && edge.hotspotIndex === selectedIndex;
      const stateLabel = `${selected ? "، الرابط المحدد" : ""}${edge.broken ? "، رابط مكسور" : ""}`;
      const path = `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;
      return `<path class="ae-map-edge-hit" d="${path}" tabindex="0" role="button"
        aria-label="${escapeHtml(edge.sourceId)} إلى ${escapeHtml(edge.targetId || "وجهة مفقودة")}${stateLabel}" data-map-source="${escapeHtml(edge.sourceId)}" data-map-target="${escapeHtml(edge.targetId || "")}" data-map-broken="${edge.broken}" data-map-hotspot="${edge.hotspotIndex}">
        <title>${escapeHtml(edge.sourceId)} → ${escapeHtml(edge.targetId || "مفقود")}${stateLabel}</title></path>
        <path class="ae-map-edge${selected ? " is-selected" : ""}${edge.broken ? " is-broken" : ""}" d="${path}" fill="none"
          marker-end="url(#${edge.broken ? "ae-map-arrow-broken" : "ae-map-arrow"})" aria-hidden="true"></path>`;
    }).join("");
    const nodesMarkup = scenes.map((scene) => {
      const p = positions.get(scene.id);
      const classes = [
        "ae-map-node",
        scene.id === analysis.connectivity.startSceneId ? "is-start" : "",
        scene.id === current ? "is-current is-selected" : "",
        unreachable.has(scene.id) ? "is-unreachable" : "",
        deadEnds.has(scene.id) ? "is-dead-end" : "",
      ].filter(Boolean).join(" ");
      const states = sceneStates(scene.id);
      const stateText = states.join(" · ") || "مشهد";
      const display = sceneDisplay(scene);
      const thumbnail = sceneThumbnail(scene);
      return `<g class="${classes}" data-map-scene="${escapeHtml(scene.id)}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="افتح ${escapeHtml(scene.name)}، ${escapeHtml(stateText)}">
        <title>${escapeHtml(scene.name)} (${escapeHtml(scene.id)}) — ${escapeHtml(stateText)}</title>
        <rect class="ae-map-card" width="180" height="184" rx="12"></rect>
        <text class="ae-map-label" x="90" y="19" text-anchor="middle">${escapeHtml(truncateText(display.primary, 24))}</text>
        <text class="ae-map-scene-name" x="90" y="33" text-anchor="middle">${escapeHtml(truncateText(display.secondary, 28))}</text>
        <rect class="ae-map-thumbnail-placeholder" x="10" y="40" width="160" height="78" rx="7"></rect>
        <text class="ae-map-thumbnail-empty" x="90" y="83" text-anchor="middle">لا توجد صورة مصغرة</text>
        <image class="ae-map-thumbnail" href="${escapeHtml(thumbnail.primary || "")}" data-fallback="${escapeHtml(thumbnail.fallback)}" x="10" y="40" width="160" height="78" preserveAspectRatio="xMidYMid slice"${thumbnail.primary ? "" : " hidden"}></image>
        <g class="ae-map-badges">${statusBadges(states)}</g>
        <text class="ae-map-id" x="90" y="176" text-anchor="middle">${escapeHtml(truncateText(scene.id, 28))}</text>
      </g>`;
    }).join("");
    els.relationshipMap.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-label="${scenes.length} مشاهد و${analysis.connectivity.edges.length} روابط">
      <defs><marker id="ae-map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"></path></marker><marker id="ae-map-arrow-broken" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"></path></marker></defs>
      ${edges}${nodesMarkup}</svg>`;
    renderedRelationshipSignature = relationshipSignature;
    applyRelationshipMapZoom();
    els.relationshipMap.scrollLeft = previousLeft;
    els.relationshipMap.scrollTop = previousTop;
  }

  function renderTourAnalysis() {
    countRenderDomain("analysis");
    const analysisSignature = JSON.stringify({
      scenes: model.nodes.map((scene) => ({
        id: scene.id, name: scene.name, panorama: scene.panorama, thumbnail: scene.thumbnail,
        tiles: scene.tiles, initialView: scene.initialView, viewSettings: scene.viewSettings,
        links: model.listLinks(scene.id).map((link) => ({
          nodeId: link.nodeId,
          data: link.data ? {
            hotspotId: link.data.hotspotId,
            targetView: link.data.targetView, destinationView: link.data.destinationView,
          } : null,
        })),
      })),
      tourSettings: model.toConfiguration().tourSettings,
      assets: managedImages.map(({ url, valid, hasThumbnail }) => ({ url, valid, hasThumbnail })),
      thumbnails: managedThumbnailUrls,
    });
    if (currentAnalysis && analysisSignature === currentAnalysisSignature) {
      els.publish.disabled = !publishAllowed || !currentAnalysis.valid;
      renderRelationshipMap(currentAnalysis);
      return currentAnalysis;
    }
    currentAnalysisSignature = analysisSignature;
    currentAnalysis = analyzeTourConfiguration(model.toConfiguration(), {
      assets: managedImages,
      thumbnailUrls: managedThumbnailUrls,
    });
    els.publish.disabled = !publishAllowed || !currentAnalysis.valid;
    const { summary, connectivity, results } = currentAnalysis;
    els.railValidation.hidden = summary.errorCount === 0;
    els.railValidation.textContent = String(summary.errorCount);
    els.railValidation.title = summary.errorCount
      ? `${summary.errorCount} أخطاء تحقق`
      : "لا توجد أخطاء تحقق";
    els.railValidation.setAttribute("aria-label", els.railValidation.title);
    accordion.setSummary(
      "validation",
      `${summary.errorCount} أخطاء · ${summary.warningCount} تحذيرات`,
      `${summary.errorCount} أخطاء و${summary.warningCount} تحذيرات`
    );
    els.validationSummary.innerHTML = `<b>${summary.totalScenes} مشاهد</b><span>${summary.totalNavigationHotspots} نقاط انتقال</span>` +
      `<span class="is-error">${summary.errorCount} أخطاء</span><span class="is-warning">${summary.warningCount} تحذيرات</span>` +
      `<span>${summary.unreachableSceneCount} غير قابلة للوصول</span>`;
    const groups = [
      ["الأخطاء", "error", results.errors],
      ["التحذيرات", "warning", results.warnings],
      ["معلومات", "info", results.info],
    ];
    els.validationResults.innerHTML = groups.map(([label, type, items]) => `<details class="ae-validation-group is-${type}"${type === "error" && items.length ? " open" : ""}>
      <summary>${label} (${items.length})</summary>${items.length ? items.map(issueButton).join("") : "<p>لا توجد نتائج.</p>"}</details>`).join("");
    const panels = [
      ["المشاهد غير القابلة للوصول", connectivity.unreachable, "لا يمكن الوصول إليها من مشهد البداية."],
      ["المشاهد المعزولة", connectivity.isolated, "لا تملك روابط دخول أو خروج."],
      ["نهايات المسار", connectivity.deadEnds, "لها روابط دخول ولا تملك روابط خروج."],
    ];
    els.connectivityPanels.innerHTML = panels.map(([label, ids, message]) => `<section><b>${label} (${ids.length})</b>` +
      (ids.length ? ids.map((sceneId) => issueButton({ sceneId, message })).join("") : "<p>لا توجد.</p>") + "</section>").join("") +
      `<section><b>الروابط المكسورة (${connectivity.brokenLinks.length})</b>` +
      (connectivity.brokenLinks.length ? connectivity.brokenLinks.map((edge) => issueButton({
        sceneId: edge.sourceId, hotspotIndex: edge.hotspotIndex, hotspotId: edge.hotspotId,
        message: `الوجهة ${edge.targetId || "غير معروفة"} مفقودة أو تالفة.`,
      })).join("") : "<p>لا توجد.</p>") + "</section>";
    els.mapScenesCount.textContent = String(summary.totalScenes);
    els.mapLinksCount.textContent = String(summary.totalNavigationHotspots);
    els.mapUnreachableCount.textContent = String(summary.unreachableSceneCount);
    els.mapBrokenCount.textContent = String(connectivity.brokenLinks.length);
    renderRelationshipMap(currentAnalysis);
    return currentAnalysis;
  }

  function openAnalysisLocation(sceneId, hotspotIndex = null, { tab = "edit", section = null } = {}) {
    editorTabs.activate(tab);
    if (section) accordion.revealRequired(section);
    if (section && tab !== "edit") requestAnimationFrame(() => accordion.sections.get(section)?.button.focus());
    if (!model.getNode(sceneId)) return;
    selectHotspot(hotspotIndex != null ? hotspotIndex : -1, sceneId);
    if (currentNodeId() === sceneId) {
      render();
    } else {
      pendingHotspotSelection = hotspotIndex != null ? { nodeId: sceneId, index: hotspotIndex } : null;
      nav.go(sceneId);
    }
  }

  function setSaveStatus(state, message) {
    els.saveStatus.dataset.state = state;
    els.saveStatus.textContent = message;
    els.saveStatus.title = message;
    els.railSave.dataset.state = state;
    els.railSave.title = state === "failed" ? message : els.saveStatus.textContent;
    els.railSave.setAttribute("aria-label", els.railSave.title);
    els.saveRetry.hidden = !["failed", "local"].includes(state);
  }

  function updateDraftSafetyStatus() {
    if (serverDraftSaved) {
      const message = draftValidationValid
        ? "تم حفظ المسودة"
        : "تم حفظ المسودة — توجد أخطاء تمنع النشر فقط";
      els.draftSafetyStatus.dataset.state = "saved";
      els.draftSafetyStatus.textContent = message;
      setSaveStatus("saved", "تم حفظ المسودة");
      draftHasDurableCopy = true;
      return;
    }
    if (localDraftSaved) {
      const message = failedDraft
        ? "تم حفظ المسودة محليًا — تعذر الحفظ على الخادم"
        : "المسودة محفوظة محليًا — جارٍ الحفظ على الخادم";
      els.draftSafetyStatus.dataset.state = failedDraft ? "local" : "saving";
      els.draftSafetyStatus.textContent = message;
      setSaveStatus(failedDraft ? "local" : "saving", failedDraft ? "المسودة محفوظة محليًا" : "جارٍ الحفظ على الخادم…");
      draftHasDurableCopy = true;
      return;
    }
    if (failedDraft) {
      els.draftSafetyStatus.dataset.state = "failed";
      els.draftSafetyStatus.textContent = "تعذر حفظ المسودة — لا تغلق الصفحة";
      setSaveStatus("failed", "تعذر حفظ المسودة");
      draftHasDurableCopy = false;
      return;
    }
    els.draftSafetyStatus.dataset.state = "saving";
    els.draftSafetyStatus.textContent = "جارٍ حفظ المسودة…";
    setSaveStatus("saving", "جارٍ حفظ المسودة…");
  }

  function confirmRiskyAction(message) {
    return confirm(draftHasDurableCopy
      ? message
      : `توجد تغييرات لم تُحفظ في أي نسخة بعد. لا تتابع إلا إذا كنت مستعدًا لفقدها.\n\n${message}`);
  }

  async function saveDraftToServer(draft, serialized, sequence) {
    serverDraftSaved = false;
    updateDraftSafetyStatus();
    try {
      const response = await fetch("/__beit-nhar-8/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: serialized,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
      // استجابة متأخرة سبقتها تغييرات أحدث: لا تمسح حالة "غير محفوظ".
      if (!revisionTracker.confirmSave(sequence, serialized)) return;
      failedDraft = null;
      serverDraftSaved = true;
      updateDraftSafetyStatus();
    } catch (error) {
      if (!revisionTracker.isCurrent(sequence)) return;
      failedDraft = { draft, serialized };
      serverDraftSaved = false;
      updateDraftSafetyStatus();
    }
  }

  function scheduleDraftSave(draft) {
    const serialized = JSON.stringify(draft);
    if (revisionTracker.isSaved(serialized) && !failedDraft) {
      serverDraftSaved = true;
      updateDraftSafetyStatus();
      return;
    }
    if (revisionTracker.isQueued(serialized) && !failedDraft) {
      updateDraftSafetyStatus();
      return;
    }
    failedDraft = null;
    serverDraftSaved = false;
    const sequence = revisionTracker.beginSave(serialized);
    clearTimeout(draftSaveTimer);
    updateDraftSafetyStatus();
    if (!localPublishingAvailable) {
      failedDraft = { draft, serialized };
      updateDraftSafetyStatus();
      return;
    }
    draftSaveTimer = setTimeout(() => saveDraftToServer(draft, serialized, sequence), 300);
  }

  function updateDraftState() {
    const draft = model.toConfiguration();
    observeHistory(draft);
    const validation = validateTourConfiguration(draft);
    draftValidationValid = validation.valid;
    localDraftSaved = persistDraftConfiguration(draft);
    serverDraftSaved = false;
    failedDraft = null;
    draftHasDurableCopy = localDraftSaved;
    updateDraftSafetyStatus();
    scheduleDraftSave(draft);
    const dirty = JSON.stringify(draft) !== JSON.stringify(lastPublishedConfiguration);
    els.draftState.textContent = validation.valid
      ? dirty ? "توجد تغييرات غير منشورة" : "المسودة مطابقة لآخر نسخة منشورة"
      : `غير صالحة للنشر (${validation.errors.length}) — الحفظ مستمر`;
    els.draftState.title = validation.valid ? "" : validation.errors.join("\n");
    els.draftState.dataset.state = validation.valid ? (dirty ? "dirty" : "published") : "invalid";
    previewBadge.textContent = dirty
      ? "معاينة المسودة — غير منشورة"
      : "معاينة المسودة — مطابقة للمنشور";
    return { draft, validation, dirty };
  }

  function scheduleDraftState(delay = 180) {
    draftHasDurableCopy = false;
    serverDraftSaved = false;
    els.draftSafetyStatus.dataset.state = "saving";
    els.draftSafetyStatus.textContent = "جارٍ حفظ المسودة…";
    setSaveStatus("unsaved", "تغييرات غير محفوظة");
    clearTimeout(deferredDraftTimer);
    deferredDraftTimer = setTimeout(() => {
      deferredDraftTimer = null;
      updateDraftState();
    }, delay);
  }

  /** يفرّغ أي تغيير مؤجَّل (debounce) فورًا حتى يعكس السجل والمراجعة أحدث حالة. */
  function flushPendingDraftState() {
    if (!deferredDraftTimer) return;
    clearTimeout(deferredDraftTimer);
    deferredDraftTimer = null;
    updateDraftState();
  }

  /**
   * يفرّغ التغييرات المؤجَّلة ثم يحفظ أحدث مراجعة على الخادم وينتظر تأكيدها.
   * يرمي خطأً إذا لم تُؤكَّد أحدث مراجعة (فشل الحفظ أو سبقتها مراجعة أحدث)،
   * حتى لا يُعاد التحميل فوق عمل غير محفوظ.
   */
  async function flushAndSaveLatest() {
    flushPendingDraftState();
    const draft = model.toConfiguration();
    const serialized = JSON.stringify(draft);
    if (revisionTracker.isSaved(serialized)) return;
    if (!localPublishingAvailable) throw new Error("الحفظ على الخادم غير متاح.");
    clearTimeout(draftSaveTimer);
    const sequence = revisionTracker.beginSave(serialized);
    failedDraft = null;
    serverDraftSaved = false;
    updateDraftSafetyStatus();
    await saveDraftToServer(draft, serialized, sequence);
    if (!revisionTracker.isSaved(JSON.stringify(model.toConfiguration()))) {
      throw new Error("لم تُؤكَّد أحدث مراجعة.");
    }
  }

  async function saveThenReload() {
    els.dialogConfirm.disabled = true;
    els.dialogCancel.disabled = true;
    els.dialogError.hidden = true;
    els.dialogConfirm.textContent = "جارٍ الحفظ…";
    try {
      await flushAndSaveLatest();
      location.reload();
    } catch {
      els.dialogConfirm.disabled = false;
      els.dialogCancel.disabled = false;
      els.dialogConfirm.textContent = "حفظ التغييرات ثم التحديث";
      els.dialogError.hidden = false;
      els.dialogError.textContent = "تعذّر حفظ التغييرات. لم يتم تحديث الصفحة لحماية عملك.";
    }
  }

  /* تحديث/إعادة تحميل يتحكّم به المحرر: عند وجود تغييرات غير محفوظة نعرض حوارًا
   * عربيًا بدل إعادة التحميل الفوري. الحفظ التلقائي عبر beforeunload لا يكفي هنا
   * لأنه لا يوفّر زر "حفظ ثم تحديث". */
  function requestEditorReload() {
    if (!isEditorDirty()) {
      location.reload();
      return;
    }
    openDialog({
      title: "توجد تغييرات غير محفوظة",
      message: "لديك تغييرات لم يكتمل حفظها. تحديث الصفحة الآن قد يؤدي إلى فقدانها.",
      cancelLabel: "البقاء وعدم التحديث",
      confirmLabel: "حفظ التغييرات ثم التحديث",
      onCancel: () => {},
      onConfirm: () => { saveThenReload(); },
    });
  }

  function scheduleTourAnalysis(delay = 240) {
    clearTimeout(deferredAnalysisTimer);
    deferredAnalysisTimer = setTimeout(() => {
      deferredAnalysisTimer = null;
      renderTourAnalysis();
    }, delay);
  }

  function scheduleTechnicalOutput(delay = 120) {
    clearTimeout(deferredTechnicalTimer);
    deferredTechnicalTimer = setTimeout(() => {
      deferredTechnicalTimer = null;
      const nodeId = currentNodeId();
      els.out.textContent = nodeId ? model.serializeNode(nodeId) : "—";
    }, delay);
  }

  function scheduleHotspotPersistence(delay = 180) {
    clearTimeout(deferredHotspotPersistTimer);
    deferredHotspotPersistTimer = setTimeout(() => {
      deferredHotspotPersistTimer = null;
      persistHotspots(model.nodes);
    }, delay);
  }

  function restoreHistory(index) {
    const entry = history[index];
    if (!entry) return;
    const previousConfiguration = model.toConfiguration();
    historyRestoring = true;
    model.replaceConfiguration(entry.config);
    persistHotspots(model.nodes);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    const sceneId = model.getNode(entry.sceneId) ? entry.sceneId : model.nodes[0]?.id;
    const links = model.listLinks(sceneId);
    const restoredIndex = entry.selectedHotspotId
      ? links.findIndex((link) => link.data?.hotspotId === entry.selectedHotspotId)
      : entry.selectedIndex;
    selectHotspot(restoredIndex >= 0 && restoredIndex < links.length ? restoredIndex : -1, sceneId);
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    tour.setNodes(viewerSafeNodes(model), sceneId);
    sceneFilmstrip.update({ immediate: true, refreshThumbnails: true });
    historyIndex = index;
    updateHistoryButtons();
    render();
    historyRestoring = false;
    updateDraftState();
    const restoreView = () => {
      if (currentNodeId() !== sceneId) return;
      viewer.rotate({ yaw: entry.view.yaw, pitch: entry.view.pitch });
      viewer.zoom(entry.view.zoom);
    };
    requestAnimationFrame(restoreView);
    syncRestoredThumbnails(previousConfiguration, entry.config);
  }

  function undo() {
    if (historyIndex > 0) restoreHistory(historyIndex - 1);
  }

  function redo() {
    if (historyIndex >= 0 && historyIndex < history.length - 1) restoreHistory(historyIndex + 1);
  }

  async function copy(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
      note(msg);
    } catch {
      // الحافظة محجوبة (http أو صلاحيات) — أظهر النص للنسخ اليدوي
      prompt("انسخ القيم:", text);
    }
  }

  function updateRangeTrack() {
    const min = Number(els.zoomMin.value);
    const max = Number(els.zoomMax.value);
    els.zoomRange.style.setProperty("--range-min", `${min}%`);
    els.zoomRange.style.setProperty("--range-max", `${max}%`);
  }

  function applySceneSettings(nodeId, { useInitialZoom = false } = {}) {
    const node = model.getNode(nodeId);
    if (!node) return;
    const settings = model.getSceneSettings(nodeId);
    const correction = {
      tilt: `${settings.levelCorrection.pitch}deg`,
      roll: `${settings.levelCorrection.roll}deg`,
    };
    node.sphereCorrection = correction;
    viewer.setOption("sphereCorrection", correction);
    const requestedZoom = useInitialZoom ? settings.zoom.initial : viewer.getZoomLevel();
    viewer.zoom(Math.min(settings.zoom.max, Math.max(settings.zoom.min, requestedZoom)));
    if (settings.pitchLimit.enabled) {
      const position = viewer.getPosition();
      const up = (settings.pitchLimit.up * Math.PI) / 180;
      const down = (settings.pitchLimit.down * Math.PI) / 180;
      viewer.rotate({
        yaw: position.yaw,
        pitch: Math.min(up, Math.max(-down, position.pitch)),
      });
    }
    nadirCover.update();
  }

  function saveSceneSettings(settings, options) {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.setSceneSettings(nodeId, settings);
    persistSceneSettings(model.nodes);
    applySceneSettings(nodeId, options);
    els.out.textContent = model.serializeNode(nodeId);
    updateDraftState();
  }

  function filterDestinationScenes() {
    const query = els.sceneSearch.value.trim().toLocaleLowerCase("ar");
    let visible = 0;
    for (const scene of els.scenes.querySelectorAll("[data-scene-search]")) {
      const matches = !query || scene.dataset.sceneSearch.includes(query);
      scene.hidden = !matches;
      if (matches) visible += 1;
    }
    els.sceneSearchEmpty.hidden = visible > 0;
    els.scenes.classList.toggle("is-list", sceneBrowserListView);
    els.sceneViewToggle.textContent = sceneBrowserListView ? "عرض شبكة" : "عرض قائمة";
    els.sceneViewToggle.setAttribute("aria-pressed", String(sceneBrowserListView));
  }

  function render() {
    countRenderDomain("full");
    const nodeId = currentNodeId();
    const links = nodeId ? model.listLinks(nodeId) : [];
    reconcileHotspotSelection(nodeId);

    els.node.textContent = nodeId ?? "—";
    scheduleTechnicalOutput();

    els.link.innerHTML = links.length
      ? (selectedIndex < 0 ? `<option value="" selected>لا توجد نقطة محددة</option>` : "") +
        links.map((l, i) => `<option value="${i}">→ ${l.nodeId}</option>`).join("")
      : `<option value="">لا توجد روابط في هذا المشهد</option>`;
    els.link.value = links.length && selectedIndex >= 0 ? String(selectedIndex) : "";
    els.link.disabled = !links.length;

    const hasSelection = selectedIndex >= 0 && selectedIndex < links.length;
    const selectedLink = hasSelection ? links[selectedIndex] : null;
    const validNavigationSelection = hasSelection && model.listEditableNavigationHotspots()
      .some(({ link }) => link === selectedLink);
    els.hotspotEmpty.hidden = hasSelection;
    els.hotspotSummary.hidden = !hasSelection;
    els.hotspotAdvanced.hidden = !hasSelection;
    els.emptyNearest.disabled = !links.length;
    const sourceNode = nodeId ? model.getNode(nodeId) : null;
    const targetNode = selectedLink ? model.getNode(selectedLink.nodeId) : null;
    const appearance = hasSelection
      ? model.getHotspotAppearance(nodeId, selectedIndex)
      : { style: "filled", size: 34, ground: true, orientation: "vertical", angle: 0 };
    hotspotVariant = appearance.style;
    hotspotSize = appearance.size;
    ringOnGround = appearance.ground;
    hotspotOrientation = appearance.orientation;
    hotspotAngle = appearance.angle;
    const styleLabel = HOTSPOT_VARIANTS.find(({ id }) => id === appearance.style)?.label || appearance.style;
    const hotspotLabel = selectedLink?.data?.hotspotLabel || targetNode?.name || selectedLink?.nodeId || "—";
    const hotspotId = selectedLink?.data?.hotspotId || "—";
    const yaw = selectedLink ? `${hotspotPositionDegrees(selectedLink.position?.yaw, true)}°` : "—";
    const pitch = selectedLink ? `${hotspotPositionDegrees(selectedLink.position?.pitch)}°` : "—";
    if (hasSelection) {
      const summaryValues = [
        [els.summaryLabel, hotspotLabel],
        [els.summaryId, hotspotId],
        [els.summaryPosition, `الانحراف ${yaw} · الميل ${pitch}`],
        [els.summaryAppearance, `${styleLabel} · ${appearance.size}px · ${appearance.angle}°`],
      ];
      for (const [element, value] of summaryValues) {
        element.textContent = value;
        element.title = value;
      }
      els.summaryType.textContent = "نقطة انتقال";
      els.summarySource.textContent = sourceNode?.name || nodeId || "—";
      els.summarySource.title = sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "";
      els.summaryTarget.textContent = targetNode?.name || selectedLink.nodeId || "—";
      els.summaryTarget.title = targetNode ? `${targetNode.name} (${targetNode.id})` : selectedLink.nodeId;
      els.summaryTarget.disabled = !targetNode;
      els.advancedId.textContent = hotspotId;
      els.advancedId.title = hotspotId;
      els.advancedLabel.textContent = selectedLink.data?.hotspotLabel || "— (غير محددة)";
      els.advancedLabel.title = selectedLink.data?.hotspotLabel || "";
      els.advancedIcon.textContent = selectedLink.data?.hotspotIcon || "— (الافتراضية)";
      els.advancedIcon.title = selectedLink.data?.hotspotIcon || "";
      els.advancedViewField.textContent = selectedLink.data?.targetView
        ? "targetView"
        : selectedLink.data?.destinationView
          ? "destinationView (قديم)"
          : "— (غير محدد)";
    }
    els.headerScene.textContent = sourceNode ? `المشهد: ${sourceNode.name}` : "المشهد: —";
    els.headerScene.title = sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "";
    els.headerHotspot.textContent = hasSelection
      ? `النقطة ${selectedIndex + 1}: ${selectedLink.data?.hotspotLabel || targetNode?.name || selectedLink.nodeId}`
      : "لا توجد نقطة محددة";
    accordion.setSummary("current-scene", sourceNode?.name || "لا يوجد مشهد", sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "لا يوجد مشهد حالي");
    accordion.setSummary("hotspots", hasSelection ? hotspotLabel : "لا توجد نقطة محددة", hasSelection ? `${hotspotLabel} (${hotspotId})` : "لا توجد نقطة تفاعلية محددة");
    accordion.setSummary("appearance", hasSelection ? `${styleLabel} · ${appearance.size}px · ${appearance.angle}°` : "غير متاح");
    accordion.setSummary("destination", targetNode?.name || "لا توجد وجهة", targetNode ? `${targetNode.name} (${targetNode.id})` : "لا توجد وجهة محددة");
    els.centerBtn.disabled = !hasSelection;
    els.goto.disabled = !hasSelection;
    els.deleteHotspot.disabled = !hasSelection;
    els.deleteHotspot.textContent = "حذف";
    els.duplicateHotspot.disabled = !hasSelection;
    els.hotspots.innerHTML = links.length
      ? links
          .map((link, index) => {
            const destination = model.getNode(link.nodeId);
            const selected = index === selectedIndex;
            return `<button type="button" data-hotspot-index="${index}"
              class="ae-hotspot-item${selected ? " is-active" : ""}"
              aria-pressed="${selected}">
              <b>نقطة ${index + 1}</b><span>→ ${destination?.name || link.nodeId}</span>
            </button>`;
          })
          .join("")
      : `<p>لا توجد نقاط انتقال في هذا المشهد.</p>`;
    els.source.textContent = sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "—";
    els.target.textContent = targetNode ? `${targetNode.name} (${targetNode.id})` : "—";
    const destinationOrder = model.getFilmstripSettings().order;
    els.destinationSelect.innerHTML = `<option value="">${hasSelection ? "اختر مشهد الوجهة" : "حدد نقطة أولًا"}</option>` + model.nodes
      .map((scene, index) => {
        const self = scene.id === nodeId;
        const broken = !!sceneImageError(scene);
        const number = destinationOrder.indexOf(scene.id) + 1 || index + 1;
        return `<option value="${escapeHtml(scene.id)}"${self || broken ? " disabled" : ""}>${number}. ${escapeHtml(scene.name)} · ${escapeHtml(scene.id)}${self ? " · المشهد الحالي" : ""}${broken ? " · صورة غير صالحة" : ""}</option>`;
      }).join("");
    els.destinationSelect.value = hasSelection && targetNode ? targetNode.id : "";
    els.destinationSelect.disabled = !hasSelection;
    els.scenes.innerHTML = model.nodes
      .map((scene, index) => {
        const active = scene.id === selectedLink?.nodeId;
        const self = scene.id === nodeId;
        const broken = !!sceneImageError(scene);
        const unavailable = !hasSelection || self || broken;
        const number = destinationOrder.indexOf(scene.id) + 1 || index + 1;
        return `
          <button type="button" class="ae-scene${active ? " is-active" : ""}${self ? " is-self" : ""}${broken ? " is-broken" : ""}"
            data-scene-id="${escapeHtml(scene.id)}" data-scene-search="${escapeHtml(`${scene.name} ${scene.id}`.toLocaleLowerCase("ar"))}"
            data-hotspot-drag-scene="${escapeHtml(scene.id)}" draggable="true"
            aria-pressed="${active}" aria-disabled="${unavailable}" aria-label="${escapeHtml(`${number}. ${scene.name}${active ? "، الوجهة الحالية" : ""}${self ? "، المشهد المصدر غير متاح" : ""}${broken ? "، صورة غير صالحة" : ""}`)}">
            <img src="${escapeHtml(scene.panorama)}" alt="" loading="lazy">
            <span><b><em>${number}</em>${escapeHtml(scene.name)}</b><small>${escapeHtml(scene.id)}</small>${active ? "<i>الوجهة الحالية</i>" : ""}${self ? "<i>المشهد المصدر · غير متاح</i>" : ""}${broken ? "<i>صورة غير صالحة · غير متاح</i>" : ""}</span>
          </button>`;
      })
      .join("");
    filterDestinationScenes();

    const initialView = nodeId ? model.getInitialView(nodeId) : null;
    els.initialView.textContent = initialView
      ? `الانحراف ${initialView.yaw} · الميل ${initialView.pitch} · التقريب ${initialView.zoom}%`
      : "— (غير محدد)";
    els.initialPreview.disabled = !initialView;
    els.initialReset.disabled = !initialView;
    els.initialCapture.hidden = sceneViewCapture?.nodeId !== nodeId;
    const thumbnailView = sourceNode?.thumbnailView;
    els.thumbnailView.textContent = thumbnailView
      ? `الانحراف ${norm360(toDeg(thumbnailView.yaw))}° · الميل ${toDeg(thumbnailView.pitch)}° · التقريب ${thumbnailView.zoom}%`
      : "— (السلوك الحالي)";
    els.thumbnailCapture.hidden = thumbnailCapture?.nodeId !== nodeId;
    els.initialSet.disabled = !!thumbnailCapture;
    els.thumbnailSet.disabled = !!sceneViewCapture || !localPublishingAvailable;

    const filmstripSettings = model.getFilmstripSettings();
    els.filmstripEnabled.checked = filmstripSettings.enabled;
    els.filmstripOrder.innerHTML = filmstripSettings.order.map((sceneId) => {
      const scene = model.getNode(sceneId);
      return `<div class="ae-filmstrip-order-item" data-filmstrip-scene="${sceneId}"
        role="listitem" aria-label="اسحب لتغيير موضع ${scene.name}">
        <span class="ae-filmstrip-drag-handle" aria-hidden="true">⋮⋮</span>
        <img src="${scene.thumbnail}${thumbnailRevisions.has(scene.id) ? `${scene.thumbnail.includes("?") ? "&" : "?"}draft-thumb=${thumbnailRevisions.get(scene.id)}` : ""}" alt="" width="64" height="32" loading="lazy" decoding="async">
        <span class="ae-filmstrip-name">${scene.name}</span>
      </div>`;
    }).join("");
    const numbering = model.getSceneNumbering();
    els.numberingEnabled.checked = numbering.enabled;
    els.numberingPrefix.value = numbering.prefixMode;
    els.numberingLanguage.value = numbering.language;
    const visibleIndex = filmstripSettings.order.filter((id) => !filmstripSettings.hidden.includes(id)).indexOf(nodeId);
    const previewLanguage = numbering.language === "auto" ? "ar" : numbering.language;
    const previewNumber = visibleIndex >= 0 ? visibleIndex + 1 : null;
    els.numberingPreview.textContent = previewNumber == null
      ? `المشهد مخفي؛ الاسم الداخلي: ${sourceNode?.name || nodeId}`
      : `الاسم الداخلي: ${sourceNode?.name} · عرض الزائر: ${numbering.enabled ? `${numbering.prefixMode === "scene" ? (previewLanguage === "ar" ? "مشهد " : "Scene ") : ""}${previewNumber}` : sourceNode?.name}`;
    els.numberingPrefix.disabled = !numbering.enabled;
    els.numberingLanguage.disabled = !numbering.enabled || numbering.prefixMode === "none";
    const tileState = tileStates.get(nodeId);
    const tileProcessing = processingTiles.has(nodeId);
    const tileStatusKey = tileProcessing ? "processing" : (tileState?.status || "missing");
    const tileStatusLabels = { processing: "قيد المعالجة", ready: "جاهزة", missing: "مفقودة", outdated: "قديمة", incomplete: "غير مكتملة", "original-invalid": "الصورة الأصلية غير صالحة", "original-missing": "الصورة الأصلية مفقودة", failed: "فشل المعالجة" };
    const tileManifest = tileState?.manifest;
    const sourceImage = managedImages.find((image) => image.url === sourceNode?.panorama);
    const sourceWidth = tileState?.sourceWidth || sourceImage?.width || tileManifest?.sourceWidth;
    const sourceHeight = tileState?.sourceHeight || sourceImage?.height || tileManifest?.sourceHeight;
    const highestLevel = tileManifest?.levels?.reduce((highest, level) => !highest || level.width * level.height > highest.width * highest.height ? level : highest, null);
    const tileCount = tileManifest?.levels?.reduce((sum, level) => sum + (Number(level.columns) || 0) * (Number(level.rows) || 0), 0);
    const tileNeedsAction = ["failed", "original-invalid", "original-missing"].includes(tileState?.status) || tileProcessing;
    if (tileNeedsAction) accordion.revealRequired("tiles", tileProcessing ? "tile-processing" : "tile-error");
    els.tileSceneName.textContent = sourceNode?.name || "—";
    els.tileStatus.textContent = tileStatusLabels[tileStatusKey] || tileStatusLabels.missing;
    els.tileStatus.dataset.state = tileStatusKey;
    els.tileSourceResolution.textContent = sourceWidth && sourceHeight ? `${sourceWidth} × ${sourceHeight}` : "—";
    els.tileHighestResolution.textContent = highestLevel ? `${highestLevel.width} × ${highestLevel.height}` : "—";
    els.tileVersion.textContent = tileManifest?.version || sourceNode?.tiles?.version || "—";
    els.tileCount.textContent = Number.isFinite(tileCount) ? String(tileCount) : "—";
    accordion.setSummary("tiles", els.tileStatus.textContent);
    els.tileInfo.textContent = tileManifest ? JSON.stringify(tileManifest, null, 2) : (tileState?.error || "—");
    els.tileGenerate.textContent = tileProcessing ? "قيد المعالجة…" : tileStatusKey === "failed" ? "إعادة المحاولة" : ["original-invalid", "original-missing"].includes(tileStatusKey) ? "فحص Tiles" : ["ready", "outdated", "incomplete"].includes(tileStatusKey) ? "إعادة إنشاء Tiles" : "إنشاء Tiles";
    els.tileGenerate.disabled = tileProcessing || bulkTiles || !localPublishingAvailable || !sourceNode;
    els.tileRefresh.disabled = tileProcessing || bulkTiles || !localPublishingAvailable;
    els.tileDelete.disabled = tileProcessing || bulkTiles || !tileManifest || !publishAllowed;
    els.tileGenerateAll.disabled = bulkTiles || processingTiles.size > 0 || !localPublishingAvailable;

    const sceneSettings = nodeId ? model.getSceneSettings(nodeId) : normaliseSceneSettings();
    els.zoomInitial.value = String(sceneSettings.zoom.initial);
    els.zoomInitialOut.value = `${sceneSettings.zoom.initial}`;
    els.zoomMin.value = String(sceneSettings.zoom.min);
    els.zoomMax.value = String(sceneSettings.zoom.max);
    els.zoomLimitsOut.value = `${sceneSettings.zoom.min} – ${sceneSettings.zoom.max}`;
    els.pitchEnabled.checked = sceneSettings.pitchLimit.enabled;
    els.pitchUp.disabled = !sceneSettings.pitchLimit.enabled;
    els.pitchDown.disabled = !sceneSettings.pitchLimit.enabled;
    for (const button of panel.querySelectorAll('[data-step^="pitch-"]')) {
      button.disabled = !sceneSettings.pitchLimit.enabled;
    }
    els.pitchUp.value = String(sceneSettings.pitchLimit.up);
    els.pitchDown.value = String(sceneSettings.pitchLimit.down);
    els.pitchUpOut.value = sceneSettings.pitchLimit.enabled ? `${sceneSettings.pitchLimit.up}°` : "بلا حد";
    els.pitchDownOut.value = sceneSettings.pitchLimit.enabled ? `${sceneSettings.pitchLimit.down}°` : "بلا حد";
    els.levelPitch.value = String(sceneSettings.levelCorrection.pitch);
    els.levelPitchOut.value = `${sceneSettings.levelCorrection.pitch}°`;
    els.levelRoll.value = String(sceneSettings.levelCorrection.roll);
    els.levelRollOut.value = `${sceneSettings.levelCorrection.roll}°`;
    els.verticalSection.hidden = !isPartialPanorama(sourceNode);
    els.verticalAlign.value = String(sceneSettings.verticalAlign);
    els.verticalOut.value = `${sceneSettings.verticalAlign}°`;

    const globalNadir = model.getGlobalNadir();
    const sceneNadir = nodeId ? model.getSceneNadir(nodeId) : null;
    const hasCustomNadir = ["diameter", "mode", "color", "blurStrength", "feather"]
      .some((key) => sceneNadir?.[key] != null);
    const effectiveNadirDiameter = sceneNadir?.diameter ?? globalNadir.diameter;
    const effectiveNadirMode = sceneNadir?.mode ?? globalNadir.mode ?? "solid";
    const effectiveNadirColor = sceneNadir?.color ?? globalNadir.color ?? "#000000";
    const effectiveNadirBlur = sceneNadir?.blurStrength ?? globalNadir.blurStrength ?? 12;
    const effectiveNadirFeather = sceneNadir?.feather ?? globalNadir.feather ?? 8;
    els.nadirEnabled.checked = !!globalNadir.enabled;
    els.nadirGlobal.value = String(globalNadir.diameter);
    els.nadirGlobalOut.value = `${globalNadir.diameter}°`;
    els.nadirGlobalMode.value = globalNadir.mode || "solid";
    els.nadirGlobalSolid.hidden = els.nadirGlobalMode.value !== "solid";
    els.nadirGlobalBlur.hidden = els.nadirGlobalMode.value !== "blur";
    els.nadirGlobalColor.value = globalNadir.color || "#000000";
    els.nadirGlobalHex.value = (globalNadir.color || "#000000").toUpperCase();
    els.nadirGlobalBlurStrength.value = String(globalNadir.blurStrength ?? 12);
    els.nadirGlobalBlurOut.value = `${globalNadir.blurStrength ?? 12}px`;
    els.nadirGlobalFeather.value = String(globalNadir.feather ?? 8);
    els.nadirGlobalFeatherOut.value = `${globalNadir.feather ?? 8}%`;
    els.nadirMode.textContent = hasCustomNadir ? "إعدادات مخصصة" : "يستخدم الإعدادات العالمية";
    els.nadirMode.classList.toggle("is-custom", hasCustomNadir);
    els.nadirSceneDisabled.checked = !!sceneNadir?.disabled;
    els.nadirScene.value = String(effectiveNadirDiameter);
    els.nadirScene.disabled = !hasCustomNadir;
    els.nadirSceneOut.value = `${effectiveNadirDiameter}°`;
    els.nadirCustom.disabled = hasCustomNadir;
    els.nadirUseGlobal.disabled = !hasCustomNadir;
    els.nadirSceneAppearance.hidden = !hasCustomNadir;
    els.nadirSceneMode.value = effectiveNadirMode;
    els.nadirSceneSolid.hidden = effectiveNadirMode !== "solid";
    els.nadirSceneBlur.hidden = effectiveNadirMode !== "blur";
    els.nadirSceneColor.value = effectiveNadirColor;
    els.nadirSceneHex.value = effectiveNadirColor.toUpperCase();
    els.nadirSceneBlurStrength.value = String(effectiveNadirBlur);
    els.nadirSceneBlurOut.value = `${effectiveNadirBlur}px`;
    els.nadirSceneFeather.value = String(effectiveNadirFeather);
    els.nadirSceneFeatherOut.value = `${effectiveNadirFeather}%`;
    for (const button of panel.querySelectorAll('[data-step^="nadir-scene:"]')) {
      button.disabled = !hasCustomNadir;
    }
    updateRangeTrack();

    for (const swatch of els.variants.querySelectorAll("[data-variant]")) {
      const active = swatch.dataset.variant === hotspotVariant;
      swatch.classList.toggle("is-active", active);
      swatch.setAttribute("aria-pressed", String(active));
    }
    els.variants.hidden = !hasSelection;
    const orientationCompatible = ["pin", "filled", "ring"].includes(hotspotVariant);
    els.sizeControls.hidden = !hasSelection || !["filled", "ring"].includes(hotspotVariant);
    els.ringControls.hidden = !hasSelection || hotspotVariant !== "ring";
    els.orientationControls.hidden = !hasSelection || !orientationCompatible;
    els.ringGround.checked = ringOnGround;
    els.orientation.value = hotspotOrientation;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}°`;
    els.angleMinus.disabled = hotspotAngle <= 0;
    els.anglePlus.disabled = hotspotAngle >= HOTSPOT_ANGLE_MAX;
    els.size.value = String(hotspotSize);
    els.sizeOut.value = `${hotspotSize}px`;
    els.sizeMinus.disabled = !hasSelection || hotspotSize <= 20;
    els.sizePlus.disabled = !hasSelection || hotspotSize >= 90;
    els.applySizeAll.disabled = !validNavigationSelection || bulkAppearanceBusy;
    els.applyAngleAll.disabled = !validNavigationSelection || bulkAppearanceBusy;

    // --- اتجاه الوصول ---
    els.capture.hidden = !capturing;

    if (capturing) {
      // نحن داخل المشهد الهدف نلتقط الاتجاه لرابط يخصّ مشهدًا آخر
      const v = model.getDestinationView(capturing.sourceNodeId, capturing.linkIndex);
      els.dest.textContent = `التقاط لـ ${capturing.sourceNodeId} → ${capturing.targetNodeId}`;
      els.destSet.disabled = true;
      els.destClear.disabled = !v;
    } else {
      const v = hasSelection ? model.getDestinationView(nodeId, selectedIndex) : null;
      els.dest.textContent = v
        ? `الانحراف ${v.yaw} · الميل ${v.pitch} · التقريب ${v.zoom ?? "افتراضي"}`
        : "— (سلوك PSV الافتراضي)";
      els.destSet.disabled = !hasSelection;
      els.destClear.disabled = !v;
    }

    syncRenderedHotspots();
    scheduleTourAnalysis();
    scheduleDraftState();
  }

  function renderTileSummary() {
    countRenderDomain("tiles");
    const nodeId = currentNodeId();
    const sourceNode = model.getNode(nodeId);
    const tileState = tileStates.get(nodeId);
    const processing = processingTiles.has(nodeId);
    const status = processing ? "processing" : (tileState?.status || "missing");
    const labels = { processing: "قيد المعالجة", ready: "جاهزة", missing: "مفقودة", outdated: "قديمة", incomplete: "غير مكتملة", "original-invalid": "الصورة الأصلية غير صالحة", "original-missing": "الصورة الأصلية مفقودة", failed: "فشل المعالجة" };
    const manifest = tileState?.manifest;
    const sourceImage = managedImages.find((image) => image.url === sourceNode?.panorama);
    const sourceWidth = tileState?.sourceWidth || sourceImage?.width || manifest?.sourceWidth;
    const sourceHeight = tileState?.sourceHeight || sourceImage?.height || manifest?.sourceHeight;
    const highest = manifest?.levels?.reduce((best, level) => !best || level.width * level.height > best.width * best.height ? level : best, null);
    const count = manifest?.levels?.reduce((sum, level) => sum + (Number(level.columns) || 0) * (Number(level.rows) || 0), 0);
    els.tileSceneName.textContent = sourceNode?.name || "—";
    els.tileStatus.textContent = labels[status] || labels.missing;
    els.tileStatus.dataset.state = status;
    els.tileSourceResolution.textContent = sourceWidth && sourceHeight ? `${sourceWidth} × ${sourceHeight}` : "—";
    els.tileHighestResolution.textContent = highest ? `${highest.width} × ${highest.height}` : "—";
    els.tileVersion.textContent = manifest?.version || sourceNode?.tiles?.version || "—";
    els.tileCount.textContent = Number.isFinite(count) ? String(count) : "—";
    els.tileInfo.textContent = manifest ? JSON.stringify(manifest, null, 2) : (tileState?.error || "—");
    els.tileGenerate.textContent = processing ? "قيد المعالجة…" : status === "failed" ? "إعادة المحاولة" : ["original-invalid", "original-missing"].includes(status) ? "فحص Tiles" : ["ready", "outdated", "incomplete"].includes(status) ? "إعادة إنشاء Tiles" : "إنشاء Tiles";
    els.tileGenerate.disabled = processing || bulkTiles || !localPublishingAvailable || !sourceNode;
    els.tileRefresh.disabled = processing || bulkTiles || !localPublishingAvailable;
    els.tileDelete.disabled = processing || bulkTiles || !manifest || !publishAllowed;
    els.tileGenerateAll.disabled = bulkTiles || processingTiles.size > 0 || !localPublishingAvailable;
    accordion.setSummary("tiles", els.tileStatus.textContent);
  }

  /** نقل السهم المحدد إلى إحداثيات معيّنة وتطبيقها فورًا على العارض. */
  function place(yawRad, pitchRad) {
    if (!commitSelectedHotspotPosition(yawRad, pitchRad)) {
      note("لا يوجد سهم محدد في هذا المشهد.");
      return;
    }
    note("وُضعت نقطة الانتقال في وسط العرض وحُفظ موضعها.");
  }

  function sceneImageError(scene) {
    if (!scene) return "المشهد الهدف غير موجود.";
    if (!scene.panorama || !scene.thumbnail) return "ملف صورة المشهد الهدف أو صورته المصغرة مفقود.";
    if (!managedImages.length) return "";
    const image = managedImages.find((item) => item.url === scene.panorama);
    if (!image) return "ملف صورة المشهد الهدف مفقود.";
    if (!image.valid) return image.error || "ملف صورة المشهد الهدف تالف.";
    if (!managedThumbnailUrls.includes(scene.thumbnail) && (!image.hasThumbnail || image.thumbnail !== scene.thumbnail)) return "الصورة المصغرة للمشهد الهدف مفقودة أو غير متطابقة.";
    return "";
  }

  function createNavigationHotspot(targetNodeId, yawRad, pitchRad, successMessage) {
    const sourceNodeId = currentNodeId();
    const targetNode = model.getNode(targetNodeId);
    if (!sourceNodeId) {
      note("لا يوجد مشهد حالي لإضافة نقطة الانتقال إليه.");
      return false;
    }
    if (targetNodeId === sourceNodeId) {
      note("لا يمكن ربط المشهد بنفسه.");
      return false;
    }
    const imageError = sceneImageError(targetNode);
    if (imageError) {
      note(imageError);
      return false;
    }

    const newIndex = model.addLink(
      sourceNodeId,
      targetNodeId,
      {
        yaw: `${norm360(toDeg(yawRad))}deg`,
        pitch: `${toDeg(pitchRad)}deg`,
      },
      { id: uniqueHotspotId(), style: "filled", size: 34, ground: true, orientation: "vertical", angle: 0 }
    );
    persistHotspots(model.nodes);
    pendingHotspotSelection = { nodeId: sourceNodeId, index: newIndex };
    tour.updateNode({ id: sourceNodeId, links: viewerSafeLinks(model, sourceNodeId) });
    // تحديث العقدة قد يطلق node-changed للمشهد نفسه؛ أعد اختيار النقطة الجديدة بعده.
    selectHotspot(newIndex, sourceNodeId);
    editorTabs.activate("edit");
    render();
    requestAnimationFrame(() => {
      if (currentNodeId() !== sourceNodeId || !model.listLinks(sourceNodeId)[newIndex]) return;
      selectHotspot(newIndex, sourceNodeId);
      render();
    });
    note(successMessage || `أُضيفت نقطة انتقال إلى ${targetNode.name}.`);
    return true;
  }

  function viewerPositionAt(clientX, clientY) {
    const rect = viewer.container.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    try {
      return {
        spherical: viewer.dataHelper.viewerCoordsToSphericalCoords({
          x: clientX - rect.left,
          y: clientY - rect.top,
        }),
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    } catch {
      return null;
    }
  }

  function cancelHotspotSceneDrag() {
    if (hotspotSceneDrag) hotspotSceneDrag.cancelled = true;
    cancelAnimationFrame(hotspotAutoPanFrame);
    hotspotAutoPanFrame = 0;
    hotspotAutoPanTime = 0;
    hotspotSceneDrag = null;
    hotspotDropPreview.hidden = true;
    viewer.container.classList.remove("ae-hotspot-drop-target");
    document.body.classList.remove("ae-hotspot-scene-dragging");
  }

  function hotspotAutoPanVelocity(clientX, clientY) {
    const rect = viewer.container.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const edgeZone = Math.min(90, Math.max(60, Math.min(rect.width, rect.height) * 0.12));
    const ease = (distance) => {
      const depth = Math.min(1, Math.max(0, (edgeZone - distance) / edgeZone));
      return depth * depth;
    };
    const left = ease(clientX - rect.left);
    const right = ease(rect.right - clientX);
    const top = ease(clientY - rect.top);
    const bottom = ease(rect.bottom - clientY);
    return {
      yaw: (right - left) * Math.PI / 3,
      pitch: (top - bottom) * Math.PI / 4,
    };
  }

  function stopHotspotAutoPan() {
    cancelAnimationFrame(hotspotAutoPanFrame);
    hotspotAutoPanFrame = 0;
    hotspotAutoPanTime = 0;
  }

  function runHotspotAutoPan(time) {
    hotspotAutoPanFrame = 0;
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed || !viewer.container.isConnected || !document.hasFocus()) {
      stopHotspotAutoPan();
      return;
    }
    const velocity = hotspotAutoPanVelocity(drag.clientX, drag.clientY);
    if (!velocity || (!velocity.yaw && !velocity.pitch)) {
      stopHotspotAutoPan();
      return;
    }
    const elapsed = hotspotAutoPanTime ? Math.min(0.05, (time - hotspotAutoPanTime) / 1000) : 0;
    hotspotAutoPanTime = time;
    if (elapsed) {
      const current = viewer.getPosition();
      viewer.rotate({
        yaw: current.yaw + velocity.yaw * elapsed,
        pitch: current.pitch + velocity.pitch * elapsed,
      });
      const position = viewerPositionAt(drag.clientX, drag.clientY);
      if (position) {
        drag.position = position.spherical;
        hotspotDropPreview.style.left = `${position.x}px`;
        hotspotDropPreview.style.top = `${position.y}px`;
        els.cursor.textContent = `الانحراف ${norm360(toDeg(position.spherical.yaw))}° · الميل ${toDeg(position.spherical.pitch)}°`;
      }
    }
    hotspotAutoPanFrame = requestAnimationFrame(runHotspotAutoPan);
  }

  function updateHotspotAutoPan(clientX, clientY) {
    const drag = hotspotSceneDrag;
    if (!drag) return;
    drag.clientX = clientX;
    drag.clientY = clientY;
    const velocity = hotspotAutoPanVelocity(clientX, clientY);
    if (!velocity || (!velocity.yaw && !velocity.pitch)) {
      stopHotspotAutoPan();
    } else if (!hotspotAutoPanFrame) {
      hotspotAutoPanTime = 0;
      hotspotAutoPanFrame = requestAnimationFrame(runHotspotAutoPan);
    }
  }

  const handleHotspotSceneDragStart = (event) => {
    const thumbnail = event.target.closest("[data-hotspot-drag-scene]");
    if (!thumbnail || !localPublishingAvailable) return;
    const targetNodeId = thumbnail.dataset.hotspotDragScene;
    const targetNode = model.getNode(targetNodeId);
    if (targetNodeId === currentNodeId()) {
      event.preventDefault();
      note("لا يمكن ربط المشهد بنفسه.");
      return;
    }
    const imageError = sceneImageError(targetNode);
    if (imageError) {
      event.preventDefault();
      note(imageError);
      return;
    }
    hotspotSceneDrag = { targetNodeId, completed: false, cancelled: false, clientX: 0, clientY: 0, position: null };
    event.dataTransfer.effectAllowed = "link";
    event.dataTransfer.setData("text/x-beit-nhar-8-scene", targetNodeId);
    event.dataTransfer.setData("text/plain", targetNodeId);
    document.body.classList.add("ae-hotspot-scene-dragging");
  };

  panel.addEventListener("dragstart", handleHotspotSceneDragStart);
  workspaceLayer.addEventListener("dragstart", handleHotspotSceneDragStart);
  panel.addEventListener("dragend", cancelHotspotSceneDrag);
  workspaceLayer.addEventListener("dragend", cancelHotspotSceneDrag);

  viewer.container.addEventListener("dragover", (event) => {
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed) return;
    const position = viewerPositionAt(event.clientX, event.clientY);
    if (!position || drag.targetNodeId === currentNodeId()) {
      event.dataTransfer.dropEffect = "none";
      hotspotDropPreview.hidden = true;
      viewer.container.classList.remove("ae-hotspot-drop-target");
      stopHotspotAutoPan();
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "link";
    hotspotDropPreview.style.left = `${position.x}px`;
    hotspotDropPreview.style.top = `${position.y}px`;
    hotspotDropPreview.hidden = false;
    viewer.container.classList.add("ae-hotspot-drop-target");
    drag.position = position.spherical;
    updateHotspotAutoPan(event.clientX, event.clientY);
  });

  viewer.container.addEventListener("dragleave", (event) => {
    if (event.relatedTarget && viewer.container.contains(event.relatedTarget)) return;
    hotspotDropPreview.hidden = true;
    viewer.container.classList.remove("ae-hotspot-drop-target");
    stopHotspotAutoPan();
  });

  viewer.container.addEventListener("drop", (event) => {
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed) return;
    const position = viewerPositionAt(event.clientX, event.clientY);
    event.preventDefault();
    event.stopPropagation();
    drag.completed = true;
    suppressViewerClickUntil = performance.now() + 500;
    if (!position) {
      cancelHotspotSceneDrag();
      return;
    }
    createNavigationHotspot(
      drag.targetNodeId,
      position.spherical.yaw,
      position.spherical.pitch,
      `أُضيفت نقطة انتقال إلى ${model.getNode(drag.targetNodeId)?.name || drag.targetNodeId} وحددت للتحرير.`
    );
    cancelHotspotSceneDrag();
  });

  window.addEventListener("blur", cancelHotspotSceneDrag);

  /* ---- الأحداث ---- */

  function setPreviewMode(value) {
    previewing = value;
    nav.setPreviewing(value);
    document.body.classList.toggle("ae-preview", value);
    previewExit.hidden = !value;
    previewBadge.hidden = !value;
    syncSidebarLayout();
    if (!value) render();
  }

  els.preview.addEventListener("click", () => setPreviewMode(true));
  previewExit.addEventListener("click", () => setPreviewMode(false));
  els.undo.addEventListener("click", undo);
  els.redo.addEventListener("click", redo);
  els.validateTour.addEventListener("click", () => {
    const validation = renderTourAnalysis();
    const { summary } = validation;
    setPublishStatus(
      validation.valid
        ? `اكتمل الفحص: ${summary.errorCount} أخطاء، ${summary.warningCount} تحذيرات، ${summary.unreachableSceneCount} مشاهد غير قابلة للوصول.`
        : `الفحص يمنع النشر: ${summary.errorCount} أخطاء و${summary.warningCount} تحذيرات.`,
      validation.valid ? "success" : "error"
    );
  });

  els.downloadBackup.addEventListener("click", () => {
    const draft = model.toConfiguration();
    const now = new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
      String(now.getHours()).padStart(2, "0"),
      String(now.getMinutes()).padStart(2, "0"),
    ];
    const blob = new Blob([`${JSON.stringify(draft, null, 2)}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `beit-nhar-8-draft-${stamp[0]}-${stamp[1]}-${stamp[2]}-${stamp[3]}${stamp[4]}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    note(`نُزّلت النسخة الاحتياطية ${anchor.download}.`);
  });

  /* ---- استيراد نسخة احتياطية (JSON) ----
   * محلي بالكامل: يقرأ الملف في المتصفح، يعاينه، ولا يمسّ المسودة الحالية إلا
   * بعد تأكيد صريح. النصوص المستوردة كلها تُهرّب قبل العرض. */
  const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
  let pendingImport = null;

  async function buildImportPreview(draft, filename, format) {
    const scenes = Array.isArray(draft.scenes) ? draft.scenes : [];
    const analysis = analyzeTourConfiguration(draft, { assets: managedImages, thumbnailUrls: managedThumbnailUrls });
    const hotspotCount = scenes.reduce((total, scene) => total + (Array.isArray(scene.links) ? scene.links.length : 0), 0);
    const panoramaCount = new Set(scenes.map((scene) => scene.panorama).filter(Boolean)).size;
    const assetsScanned = managedImages.length > 0;
    let missingPanorama = 0;
    let missingThumbnail = 0;
    if (assetsScanned) {
      for (const scene of scenes) {
        const asset = managedImages.find((image) => image.url === scene.panorama);
        if (!asset || !asset.valid) missingPanorama += 1;
        if (!managedThumbnailUrls.includes(scene.thumbnail) && (!asset?.hasThumbnail || asset?.thumbnail !== scene.thumbnail)) missingThumbnail += 1;
      }
    }
    let tileIssues = 0;
    const tileScenes = scenes.filter((scene) => scene.tiles);
    if (tileScenes.length && localPublishingAvailable) {
      try {
        const response = await fetch("/__beit-nhar-8/tiles/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenes: tileScenes.map(({ id, panorama }) => ({ id, panorama })) }),
        });
        const result = await response.json();
        tileIssues = response.ok && Array.isArray(result.tiles)
          ? result.tiles.filter((tile) => tile.status !== "ready").length
          : tileScenes.length;
      } catch {
        tileIssues = tileScenes.length;
      }
    }
    const unsafePaths = unsafeImportedAssetPaths(draft);
    const supportedVersion = draft.version === TOUR_CONFIG_VERSION;
    const structurallyOk = isRecoverableDraft(draft);
    const canRestore = structurallyOk && supportedVersion && unsafePaths.length === 0;
    return {
      filename, format, draft, scenes, analysis, hotspotCount, panoramaCount,
      assetsScanned, missingPanorama, missingThumbnail, tileIssues, unsafePaths,
      version: draft.version, supportedVersion, structurallyOk, canRestore,
    };
  }

  function renderImportPreview(preview) {
    const row = (label, value, tone = "") =>
      `<div class="ae-import-row${tone ? ` ${tone}` : ""}"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`;
    const formatLabel = preview.format === "raw" ? "مسودة خام" : preview.format === "wrapped" ? "صيغة مغلّفة" : "غير معروفة";
    const errorCount = preview.analysis.summary.errorCount;
    const warningCount = preview.analysis.summary.warningCount;
    const unknown = preview.assetsScanned ? null : "غير مفحوص";
    els.importPreview.innerHTML = `
      ${row("اسم الملف", preview.filename)}
      ${row("صيغة النسخة", formatLabel, preview.format === "unknown" ? "is-error" : "")}
      ${row("إصدار المخطط", preview.supportedVersion ? String(preview.version) : `${preview.version} (غير مدعوم)`, preview.supportedVersion ? "" : "is-error")}
      ${row("عدد المشاهد", String(preview.scenes.length))}
      ${row("عدد نقاط الانتقال", String(preview.hotspotCount))}
      ${row("مشهد البداية", preview.scenes[0]?.id ?? "—")}
      ${row("صور البانوراما المشار إليها", String(preview.panoramaCount))}
      ${row("صور بانوراما مفقودة", unknown ?? String(preview.missingPanorama), preview.missingPanorama ? "is-warn" : "")}
      ${row("صور مصغّرة مفقودة", unknown ?? String(preview.missingThumbnail), preview.missingThumbnail ? "is-warn" : "")}
      ${row("بلاطات مفقودة أو قديمة", String(preview.tileIssues), preview.tileIssues ? "is-warn" : "")}
      ${row("أخطاء التحقق", String(errorCount), errorCount ? "is-error" : "")}
      ${row("تحذيرات التحقق", String(warningCount), warningCount ? "is-warn" : "")}
      ${preview.unsafePaths.length ? `<p class="ae-import-block">مسارات أصول غير آمنة مرفوضة: ${escapeHtml(preview.unsafePaths.join("، "))}</p>` : ""}
      ${!preview.structurallyOk ? `<p class="ae-import-block">بنية الملف غير صالحة كمسودة قابلة للاستعادة.</p>` : ""}
      ${preview.structurallyOk && !preview.supportedVersion ? `<p class="ae-import-block">إصدار المخطط غير مدعوم؛ تعذّرت الاستعادة.</p>` : ""}
      ${preview.canRestore && errorCount ? `<p class="ae-hint">يمكن الاستعادة، لكن النشر سيبقى محظورًا حتى تُصلَح الأخطاء.</p>` : ""}
    `;
    els.importRestore.disabled = !preview.canRestore;
  }

  function applyImportedConfiguration(config, filename) {
    const previousConfiguration = model.toConfiguration();
    persistDraftConfiguration(previousConfiguration); // لقطة استرجاع قبل الاستيراد
    model.replaceConfiguration(config);
    persistHotspots(model.nodes);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    const sceneId = model.nodes[0]?.id;
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    selectHotspot(-1, sceneId);
    tour.setNodes(viewerSafeNodes(model), sceneId);
    sceneFilmstrip.update({ immediate: true, refreshThumbnails: true });
    forcedHistoryKey = "import"; // إدخال سجل واحد قابل للتراجع
    render();
    updateDraftState(); // يحفظ محليًا + لقطة + يجدول الحفظ على الخادم
    scheduleTourAnalysis();
    syncRestoredThumbnails(previousConfiguration, config);
    note(`استُعيدت النسخة الاحتياطية «${filename}» وحُفظت محليًا وعلى الخادم.`);
  }

  els.importBackup.addEventListener("click", () => els.importFile.click());
  els.importFile.addEventListener("change", async (event) => {
    const opener = els.importBackup;
    const file = event.target.files?.[0];
    els.importFile.value = ""; // اسمح بإعادة اختيار الملف نفسه
    pendingImport = null;
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      note(`الملف كبير جدًا (الحد ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)}MB).`);
      return;
    }
    let text;
    try { text = await file.text(); } catch { note("تعذّرت قراءة الملف."); return; }
    let parsed;
    try { parsed = JSON.parse(text); } catch { note("الملف ليس JSON صالحًا."); return; }
    const { format, draft } = extractImportedDraft(parsed);
    if (!draft) { note("لا يحتوي الملف على مسودة قابلة للاستعادة."); return; }
    let normalized;
    try { normalized = cloneTourConfiguration(draft); } catch { note("تعذّرت معالجة المسودة المستوردة."); return; }
    const preview = await buildImportPreview(normalized, file.name, format);
    pendingImport = preview.canRestore ? { draft: normalized, filename: file.name } : null;
    renderImportPreview(preview);
    openWorkspace("import", opener);
  });
  els.importCancel.addEventListener("click", () => { pendingImport = null; closeWorkspace(); });
  els.importRestore.addEventListener("click", () => {
    if (!pendingImport) return;
    const { draft, filename } = pendingImport;
    pendingImport = null;
    closeWorkspace();
    applyImportedConfiguration(draft, filename);
  });

  /* ---- فتح على جهاز آخر (LAN + QR) ----
   * محلي بالكامل: يجلب معلومات الشبكة الآمنة من الخادم، يولّد QR محليًا، ولا يرسل
   * شيئًا لأي خدمة خارجية. لا يظهر إطلاقًا في وضع الزائر (المحرر لا يُحمّل أصلًا). */
  let currentLanUrl = null;

  function renderSelectedNetworkAddress(info, index) {
    const addresses = Array.isArray(info.addresses) ? info.addresses : [];
    const selected = selectLanAddress(addresses, index);
    currentLanUrl = selected?.url || null;
    els.networkCopy.disabled = !currentLanUrl;
    const selectedPanel = els.networkBody.querySelector('[data-ae="network-selected"]');
    if (!selectedPanel) return;
    selectedPanel.innerHTML = currentLanUrl
      ? `<div class="ae-import-row"><span>عنوان LAN</span><b>${escapeHtml(selected.address)}</b></div>
         <div class="ae-import-row"><span>الرابط الكامل للهاتف</span><b dir="ltr">${escapeHtml(currentLanUrl)}</b></div>
         <div class="ae-network-qr" data-qr-url="${escapeHtml(currentLanUrl)}">${buildQrSvg(currentLanUrl)}</div>
         <p class="ae-network-qr-caption"><a href="${escapeHtml(currentLanUrl)}" rel="noopener">${escapeHtml(currentLanUrl)}</a></p>
         <p class="ae-network-ready">الرابط جاهز</p>`
      : `<p class="ae-import-block">تعذر اكتشاف عنوان الشبكة</p>`;
    els.networkStatus.textContent = currentLanUrl ? "الرابط جاهز" : "تعذر اكتشاف عنوان الشبكة";
  }

  async function renderNetworkInfo() {
    currentLanUrl = null;
    els.networkCopy.disabled = true;
    els.networkStatus.textContent = "";
    els.networkBody.innerHTML = `<p class="ae-hint">جارٍ جلب معلومات الشبكة…</p>`;
    let info;
    try {
      const response = await fetch("/__beit-nhar-8/network-info", { cache: "no-store", headers: { Accept: "application/json" } });
      info = await response.json();
      if (!response.ok || !info.ok) throw new Error(info.error || `HTTP ${response.status}`);
    } catch {
      els.networkBody.innerHTML = `<p class="ae-import-block">تعذر اكتشاف عنوان الشبكة</p>`;
      els.networkStatus.textContent = "تعذر اكتشاف عنوان الشبكة";
      return;
    }
    const addresses = Array.isArray(info.addresses) ? info.addresses : [];
    const row = (label, value) => `<div class="ae-import-row"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`;
    els.networkBody.innerHTML = `
      ${row("رابط الصفحة الحالي", location.href)}
      ${row("المضيف", String(info.bindHost || "—"))}
      ${row("المنفذ", String(info.port))}
      ${addresses.length > 1 ? `<label class="ae-network-selector"><span>اختر عنوان الشبكة</span><select data-ae="network-address">${addresses.map((item, index) =>
        `<option value="${index}">${escapeHtml(item.name)} · ${escapeHtml(item.address)}</option>`).join("")}</select></label>` : ""}
      <div data-ae="network-selected"></div>
      <p class="ae-network-notice">الهاتف والجهاز يجب أن يكونا على نفس الشبكة</p>
      ${!info.lanEditorEnabled
        ? `<div class="ae-network-command"><b>شغّل الخادم بوضع LAN</b><code dir="ltr">${escapeHtml(info.lanCommand || "BN8_LAN_EDITOR=1 npm run dev")}</code></div>`
        : `<p class="ae-network-safe">وضع LAN نشط. تبقى عمليات النشر والحذف متاحة من الجهاز المضيف فقط.</p>`}
    `;
    renderSelectedNetworkAddress(info, 0);
    els.networkBody.querySelector('[data-ae="network-address"]')?.addEventListener("change", (event) => {
      renderSelectedNetworkAddress(info, Number(event.currentTarget.value));
    });
  }

  els.openNetwork.addEventListener("click", (event) => openWorkspace("network", event.currentTarget));
  els.networkRefresh.addEventListener("click", renderNetworkInfo);
  els.networkClose.addEventListener("click", () => closeWorkspace());
  els.networkCopy.addEventListener("click", async () => {
    if (!currentLanUrl) return;
    const copied = await copyLanUrl(currentLanUrl, navigator.clipboard, document);
    els.networkStatus.textContent = copied ? "تم نسخ الرابط" : "تعذّر نسخ الرابط. انسخه يدويًا.";
    note(els.networkStatus.textContent);
  });

  const analysisClick = (event) => {
    const item = event.target.closest("[data-issue-scene]");
    if (!item) return;
    openAnalysisLocation(
      item.dataset.issueScene,
      item.dataset.issueHotspot != null ? Number(item.dataset.issueHotspot) : null,
      { tab: item.dataset.issueTab || "inspection", section: item.dataset.issueSection || "validation" }
    );
  };
  els.validationResults.addEventListener("click", analysisClick);
  els.connectivityPanels.addEventListener("click", analysisClick);
  els.relationshipMap.addEventListener("error", (event) => {
    const image = event.target.closest?.(".ae-map-thumbnail");
    if (!image) return;
    const fallback = image.dataset.fallback;
    if (fallback && image.dataset.fallbackTried !== "true") {
      image.dataset.fallbackTried = "true";
      image.setAttribute("href", fallback);
      image.hidden = false;
      return;
    }
    image.hidden = true;
  }, true);
  els.relationshipMap.addEventListener("load", (event) => {
    const image = event.target.closest?.(".ae-map-thumbnail");
    if (image) image.hidden = false;
  }, true);
  els.relationshipMap.addEventListener("click", (event) => {
    const edge = event.target.closest("[data-map-source]");
    if (edge) {
      closeWorkspace({ restoreFocus: false });
      accordion.revealRequired("hotspots", "map-navigation");
      openAnalysisLocation(edge.dataset.mapSource, Number(edge.dataset.mapHotspot), { tab: "edit", section: "appearance" });
      return;
    }
    const scene = event.target.closest("[data-map-scene]");
    if (scene) {
      closeWorkspace({ restoreFocus: false });
      openAnalysisLocation(scene.dataset.mapScene, null, { tab: "edit", section: "current-scene" });
    }
  });
  els.relationshipMap.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    const edge = event.target.closest("[data-map-source]");
    if (edge) {
      event.preventDefault();
      closeWorkspace({ restoreFocus: false });
      accordion.revealRequired("hotspots", "map-navigation");
      openAnalysisLocation(edge.dataset.mapSource, Number(edge.dataset.mapHotspot), { tab: "edit", section: "appearance" });
      return;
    }
    const scene = event.target.closest("[data-map-scene]");
    if (!scene) return;
    event.preventDefault();
    closeWorkspace({ restoreFocus: false });
    openAnalysisLocation(scene.dataset.mapScene, null, { tab: "edit", section: "current-scene" });
  });

  els.publish.addEventListener("click", async () => {
    if (!localPublishingAvailable) {
      setPublishStatus("النشر متاح فقط من محرر التطوير المحلي.", "error");
      return;
    }
    const { draft } = updateDraftState();
    const validation = renderTourAnalysis();
    if (!validation.valid) {
      const details = validation.results.errors.slice(0, 8).map((item) => item.message).join("\n");
      setPublishStatus(`فشل التحقق؛ لم يُنشر أي تغيير. ${validation.results.errors[0]?.message}`, "error");
      alert(`لا يمكن نشر إعداد غير صالح:\n${details}`);
      return;
    }
    if (!confirm("نشر المسودة الحالية لتصبح النسخة الظاهرة لكل الزوار؟")) return;

    els.publish.disabled = true;
    setPublishStatus("جارٍ نشر الإعداد وإعادة بناء الموقع…", "working");
    try {
      const response = await fetch("/__beit-nhar-8/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        throw new Error(result?.error || `HTTP ${response.status}`);
      }
      lastPublishedConfiguration = cloneTourConfiguration(draft);
      persistDraftConfiguration(draft);
      updateDraftState();
      setPublishStatus("تم النشر بنجاح. النسخة العامة أصبحت مطابقة لهذه المسودة.", "success");
    } catch (error) {
      setPublishStatus(`فشل النشر ولم ندّعِ نجاحه: ${error.message}`, "error");
    } finally {
      els.publish.disabled = !publishAllowed || !validateTourConfiguration(model.toConfiguration()).valid;
    }
  });

  els.restorePublished.addEventListener("click", () => {
    if (!confirmRiskyAction("استبدال المسودة الحالية بآخر نسخة منشورة؟ لن يتغير الملف المنشور.")) return;
    if (!persistDraftConfiguration(lastPublishedConfiguration)) {
      setPublishStatus("تعذّر حفظ النسخة المنشورة كمسودة.", "error");
      return;
    }
    location.reload();
  });

  els.refreshEditor.addEventListener("click", () => requestEditorReload());

  els.saveRetry.addEventListener("click", () => {
    if (!failedDraft) return;
    const retry = failedDraft;
    const sequence = revisionTracker.beginSave(retry.serialized);
    failedDraft = null;
    saveDraftToServer(retry.draft, retry.serialized, sequence);
  });

  window.addEventListener("online", () => {
    if (!failedDraft || !localPublishingAvailable) return;
    const retry = failedDraft;
    const sequence = revisionTracker.beginSave(retry.serialized);
    failedDraft = null;
    saveDraftToServer(retry.draft, retry.serialized, sequence);
  });

  // حماية أصلية من المتصفح: تُظهَر التحذير القياسي طالما تختلف النسخة الحالية عن
  // آخر مسودة أكّد الخادم حفظها — أي عند وجود تغييرات غير محفوظة أو قيد الحفظ أو
  // فشل حفظها. لا نخصّص نص التحذير لأن المتصفحات الحديثة تتجاهله.
  window.addEventListener("beforeunload", (event) => {
    if (!isEditorDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  });

  document.addEventListener("keydown", (event) => {
    const modifier = event.metaKey || event.ctrlKey;
    const typing = event.target instanceof Element && !!event.target.closest("input, textarea, select, [contenteditable='true']");
    if (modifier && event.shiftKey && event.key.toLowerCase() === "e" && !typing && !previewing) {
      event.preventDefault();
      setEditorCollapsed(!editorCollapsed);
      return;
    }
    if (event.key === "Escape" && (sceneViewCapture || thumbnailCapture)) {
      event.preventDefault();
      const capture = thumbnailCapture || sceneViewCapture;
      if (thumbnailCapture) {
        stopThumbnailPreviewLifecycle();
        endThumbnailSectionWorkflow?.();
        endThumbnailSectionWorkflow = null;
      } else {
        endSceneViewSectionWorkflow?.();
        endSceneViewSectionWorkflow = null;
      }
      thumbnailCapture = null;
      sceneViewCapture = null;
      if (currentNodeId() === capture.nodeId) {
        viewer.rotate({ yaw: capture.originalCamera.yaw, pitch: capture.originalCamera.pitch });
        viewer.zoom(capture.originalCamera.zoom);
      }
      render();
      note("أُلغي إعداد العرض دون أي تغيير.");
      return;
    }
    if (modifier && event.key.toLowerCase() === "z" && !typing && !previewing) {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (modifier && event.key.toLowerCase() === "d" && !typing && !previewing &&
        model.listLinks(currentNodeId())[selectedIndex]) {
      event.preventDefault();
      duplicateSelectedHotspot();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && !typing && !previewing &&
        model.listLinks(currentNodeId())[selectedIndex]) {
      event.preventDefault();
      deleteSelectedHotspot();
      return;
    }
    if (draggedHotspot && event.key === "Escape") {
      event.preventDefault();
      const drag = draggedHotspot;
      draggedHotspot = null;
      if (viewer.container.hasPointerCapture(drag.pointerId)) {
        viewer.container.releasePointerCapture(drag.pointerId);
      }
      const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
      if (selection) model.setLinkPosition(drag.nodeId, selection.index, drag.originalPosition);
      drag.element.style.removeProperty("translate");
      drag.element.classList.remove("is-editor-dragging");
      refreshHotspotNode(drag.nodeId);
      render();
      note("أُلغي نقل نقطة الانتقال وأعيد موضعها الأصلي.");
      return;
    }
    if (hotspotSceneDrag && event.key === "Escape") {
      event.preventDefault();
      cancelHotspotSceneDrag();
      note("أُلغي سحب المشهد.");
      return;
    }
    if (colorPicking && event.key === "Escape") {
      setColorPicking(null);
      return;
    }
    if (previewing && event.key === "Escape") setPreviewMode(false);
  });

  function syncRenderedHotspots() {
    const links = model.listLinks(currentNodeId());
    const hotspots = viewer.container.querySelectorAll(
      ".psv-virtual-tour-link.bn8-hotspot"
    );
    hotspots.forEach((hotspot, index) => {
      const appearance = model.getHotspotAppearance(currentNodeId(), index);
      const ringHeight = Math.round((appearance.size * 16) / 34);
      for (const variant of HOTSPOT_VARIANTS) {
        hotspot.classList.toggle(`bn8-v-${variant.id}`, variant.id === appearance.style);
      }
      const compatible = ["pin", "filled", "ring"].includes(appearance.style);
      hotspot.dataset.hotspotIndex = String(index);
      hotspot.classList.toggle("bn8-oriented", compatible);
      hotspot.classList.toggle("bn8-ground", appearance.style === "ring" && appearance.ground);
      hotspot.classList.toggle("is-editor-selected", index === selectedIndex && !!links[index]);
      hotspot.style.setProperty("--bn8-hotspot-size", `${appearance.size}px`);
      hotspot.style.setProperty("--bn8-ring-width", `${appearance.size}px`);
      hotspot.style.setProperty("--bn8-ring-height", `${ringHeight}px`);
      hotspot.style.setProperty("--bn8-hotspot-angle", `${appearance.angle}deg`);
    });
  }

  function renderHotspotAppearance() {
    countRenderDomain("appearance");
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    const appearance = model.getHotspotAppearance(nodeId, selectedIndex);
    const styleLabel = HOTSPOT_VARIANTS.find(({ id }) => id === appearance.style)?.label || appearance.style;
    els.summaryAppearance.textContent = `${styleLabel} · ${appearance.size}px · ${appearance.angle}°`;
    els.summaryAppearance.title = els.summaryAppearance.textContent;
    accordion.setSummary("appearance", els.summaryAppearance.textContent);
    els.size.value = String(appearance.size);
    els.sizeOut.value = `${appearance.size}px`;
    els.sizeMinus.disabled = appearance.size <= 20;
    els.sizePlus.disabled = appearance.size >= 90;
    els.ringGround.checked = appearance.ground;
    els.orientation.value = appearance.orientation;
    els.angle.value = String(appearance.angle);
    els.angleOut.value = `${appearance.angle}°`;
    els.angleMinus.disabled = appearance.angle <= 0;
    els.anglePlus.disabled = appearance.angle >= HOTSPOT_ANGLE_MAX;
    els.sizeControls.hidden = !["filled", "ring"].includes(appearance.style);
    els.ringControls.hidden = appearance.style !== "ring";
    els.orientationControls.hidden = !["pin", "filled", "ring"].includes(appearance.style);
    syncRenderedHotspots();
  }

  function renderHotspotPosition() {
    countRenderDomain("position");
    const link = resolveSelectedHotspot()?.link;
    if (!link) return;
    const value = `الانحراف ${hotspotPositionDegrees(link.position?.yaw, true)}° · الميل ${hotspotPositionDegrees(link.position?.pitch)}°`;
    els.summaryPosition.textContent = value;
    els.summaryPosition.title = value;
    syncRenderedHotspots();
  }

  function commitTargetedHotspotEdit({ connectivity = false } = {}) {
    setSaveStatus("unsaved", "تغييرات غير محفوظة");
    scheduleHotspotPersistence();
    scheduleTechnicalOutput();
    scheduleDraftState();
    if (connectivity) scheduleTourAnalysis();
  }

  function resolveSelectedHotspot(nodeId = currentNodeId(), hotspotId = selectedHotspotId, fallbackIndex = selectedIndex) {
    if (!nodeId) return null;
    const links = model.listLinks(nodeId);
    const index = hotspotId
      ? links.findIndex((link) => link.data?.hotspotId === hotspotId)
      : normaliseHotspotIndex(fallbackIndex);
    if (index < 0 || index >= links.length) return null;
    const link = links[index];
    if (nodeId === currentNodeId()) {
      selectedIndex = index;
      selectedHotspotId = link.data?.hotspotId || null;
    }
    return { nodeId, index, link, hotspotId: link.data?.hotspotId || null };
  }

  function refreshHotspotNode(nodeId) {
    tour.updateNode({ id: nodeId, links: viewerSafeLinks(model, nodeId) });
  }

  function commitSelectedHotspotPosition(yaw, pitch, selection = resolveSelectedHotspot()) {
    if (!selection || ![yaw, pitch].every(Number.isFinite)) return false;
    const updated = model.setLinkPosition(
      selection.nodeId,
      selection.index,
      normaliseHotspotPosition(yaw, pitch)
    );
    if (!updated) return false;
    refreshHotspotNode(selection.nodeId);
    renderHotspotPosition();
    commitTargetedHotspotEdit();
    return true;
  }

  function applySelectedAppearance({ commit = true } = {}) {
    const nodeId = currentNodeId();
    if (!nodeId || !model.listLinks(nodeId)[selectedIndex]) return;
    model.setHotspotAppearance(nodeId, selectedIndex, {
      style: hotspotVariant,
      size: hotspotSize,
      ground: ringOnGround,
      orientation: hotspotOrientation,
      angle: hotspotAngle,
    });
    renderHotspotAppearance();
    if (commit) commitTargetedHotspotEdit();
    else setSaveStatus("unsaved", "تغييرات غير محفوظة");
  }

  /* PSV يعيد إنشاء عناصر الروابط عند تغيير المشهد أو تحديث عقدة. */
  const hotspotObserver = new MutationObserver(() => {
    syncRenderedHotspots();
  });
  hotspotObserver.observe(viewer.container, { childList: true, subtree: true });

  syncRenderedHotspots();

  viewer.container.addEventListener("pointerdown", (event) => {
    if (previewing || capturing || draggedHotspot || event.button !== 0) return;
    const hotspot = event.target.closest(".psv-virtual-tour-link.bn8-hotspot.is-editor-selected");
    if (!hotspot) return;
    const index = Number(hotspot.dataset.hotspotIndex);
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[index];
    if (!link) return;
    draggedHotspot = {
      pointerId: event.pointerId,
      nodeId,
      index,
      hotspotId: link.data?.hotspotId || null,
      element: hotspot,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      originalPosition: cloneTourConfiguration(link.position),
    };
    viewer.container.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  viewer.container.addEventListener("pointermove", (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    const position = viewerPositionAt(event.clientX, event.clientY);
    if (position) {
      const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
      if (selection) model.setLinkPosition(
        drag.nodeId,
        selection.index,
        normaliseHotspotPosition(position.spherical.yaw, position.spherical.pitch)
      );
      drag.element.style.translate = `${dx}px ${dy}px`;
      drag.element.classList.add("is-editor-dragging");
      els.cursor.textContent = `الانحراف ${norm360(toDeg(position.spherical.yaw))}° · الميل ${toDeg(position.spherical.pitch)}°`;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  const finishHotspotDrag = (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    draggedHotspot = null;
    if (viewer.container.hasPointerCapture(event.pointerId)) viewer.container.releasePointerCapture(event.pointerId);
    drag.element.style.removeProperty("translate");
    drag.element.classList.remove("is-editor-dragging");
    if (drag.moved) {
      suppressViewerClickUntil = performance.now() + 500;
      const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
      const position = selection?.link?.position;
      if (selection && position && commitSelectedHotspotPosition(position.yaw, position.pitch, selection)) {
        note("تم نقل نقطة الانتقال وحفظ موضعها.");
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  viewer.container.addEventListener("pointerup", finishHotspotDrag, true);
  viewer.container.addEventListener("pointercancel", (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    draggedHotspot = null;
    const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
    if (selection) model.setLinkPosition(drag.nodeId, selection.index, drag.originalPosition);
    drag.element.style.removeProperty("translate");
    drag.element.classList.remove("is-editor-dragging");
    refreshHotspotNode(drag.nodeId);
    renderHotspotPosition();
  }, true);

  viewer.container.addEventListener(
    "click",
    (event) => {
      if (performance.now() < suppressViewerClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (colorPicking) return;
      if (event.target.closest(".psv-navbar")) return;
      const hotspot = event.target.closest(".psv-virtual-tour-link.bn8-hotspot");
      deletePending = null;
      if (hotspot) {
        selectHotspot(Number(hotspot.dataset.hotspotIndex));
        editorTabs.activate("edit");
        render();
        if (!previewing) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }
      // النقر على مساحة فارغة ليس أمرًا صريحًا لإلغاء التحديد، كما أن PSV
      // قد يصدر هذه النقرة بعد سحب البانوراما للدوران.
    },
    true
  );

  els.variants.addEventListener("click", (event) => {
    const button = event.target.closest("[data-variant]");
    if (!button) return;

    hotspotVariant = button.dataset.variant;
    for (const swatch of els.variants.querySelectorAll("[data-variant]")) {
      const active = swatch.dataset.variant === hotspotVariant;
      swatch.classList.toggle("is-active", active);
      swatch.setAttribute("aria-pressed", String(active));
    }
    els.sizeControls.hidden = !["filled", "ring"].includes(hotspotVariant);
    els.ringControls.hidden = hotspotVariant !== "ring";
    els.orientationControls.hidden = !["pin", "filled", "ring"].includes(hotspotVariant);
    applySelectedAppearance();
  });

  els.size.addEventListener("input", () => {
    hotspotSize = Number(els.size.value);
    applySelectedAppearance({ commit: false });
  });
  els.size.addEventListener("change", () => commitTargetedHotspotEdit());

  els.sizeMinus.addEventListener("click", () => {
    hotspotSize = Math.max(20, hotspotSize - 1);
    applySelectedAppearance();
  });

  els.sizePlus.addEventListener("click", () => {
    hotspotSize = Math.min(90, hotspotSize + 1);
    applySelectedAppearance();
  });

  function runBulkAppearance(kind) {
    if (bulkAppearanceBusy || performance.now() < bulkAppearanceUntil) return;
    const nodeId = currentNodeId();
    const selectedLink = model.listLinks(nodeId)[selectedIndex];
    if (!selectedLink || !model.listEditableNavigationHotspots().some(({ link }) => link === selectedLink)) return;
    const count = model.listEditableNavigationHotspots().length;
    const value = kind === "size" ? hotspotSize : clampHotspotAngle(hotspotAngle);
    const unit = kind === "size" ? "px" : "°";
    const propertyLabel = kind === "size" ? "الحجم" : "الزاوية";
    if (!confirm(`القيمة المختارة: ${value}${unit}\nعدد النقاط المتأثرة: ${count}\nسيتم تحديث ${propertyLabel} لجميع نقاط الانتقال في كل المشاهد.`)) return;

    bulkAppearanceBusy = true;
    bulkAppearanceUntil = performance.now() + 1000;
    const before = JSON.stringify(model.toConfiguration());
    forcedHistoryKey = `bulk-hotspot-${kind}`;
    const affected = kind === "size"
      ? model.applyHotspotSizeToAll(value)
      : model.applyHotspotAngleToAll(value);
    if (JSON.stringify(model.toConfiguration()) === before) forcedHistoryKey = null;
    persistHotspots(model.nodes);
    for (const node of model.nodes) tour.updateNode({ id: node.id, links: viewerSafeLinks(model, node.id) });
    render();
    bulkAppearanceBusy = false;
    render();
    note(kind === "size" ? `طُبّق الحجم على ${affected} نقطة` : `طُبّقت الزاوية على ${affected} نقطة`);
  }

  els.applySizeAll.addEventListener("click", () => runBulkAppearance("size"));
  els.applyAngleAll.addEventListener("click", () => runBulkAppearance("angle"));

  els.ringGround.addEventListener("change", () => {
    ringOnGround = els.ringGround.checked;
    applySelectedAppearance();
  });

  els.orientation.addEventListener("change", () => {
    hotspotOrientation = els.orientation.value;
    hotspotAngle =
      hotspotOrientation === "vertical"
        ? 0
        : hotspotOrientation === "horizontal"
          ? HOTSPOT_ANGLE_MAX
          : 45;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}°`;
    applySelectedAppearance();
  });

  els.angle.addEventListener("input", () => {
    hotspotAngle = clampHotspotAngle(els.angle.value);
    hotspotOrientation =
      hotspotAngle === 0
        ? "vertical"
        : hotspotAngle === HOTSPOT_ANGLE_MAX
          ? "horizontal"
          : "angled";
    els.orientation.value = hotspotOrientation;
    els.angleOut.value = `${hotspotAngle}°`;
    applySelectedAppearance({ commit: false });
  });
  els.angle.addEventListener("change", () => commitTargetedHotspotEdit());

  function stepHotspotAngle(delta) {
    hotspotAngle = clampHotspotAngle(hotspotAngle + delta);
    hotspotOrientation =
      hotspotAngle === 0
        ? "vertical"
        : hotspotAngle === HOTSPOT_ANGLE_MAX
          ? "horizontal"
          : "angled";
    els.orientation.value = hotspotOrientation;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}°`;
    applySelectedAppearance();
  }

  els.angleMinus.addEventListener("click", () => stepHotspotAngle(-1));
  els.anglePlus.addEventListener("click", () => stepHotspotAngle(1));

  function applyInitialView(nodeId) {
    const view = model.getInitialView(nodeId);
    if (!view) return false;
    viewer.rotate({ yaw: view.yaw, pitch: view.pitch });
    viewer.zoom(view.zoom);
    return true;
  }

  els.initialSet.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId || thumbnailCapture) return;
    editorTabs.activate("scenes");
    const position = viewer.getPosition();
    sceneViewCapture = {
      nodeId,
      originalCamera: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() },
    };
    endSceneViewSectionWorkflow?.();
    endSceneViewSectionWorkflow = accordion.beginRequiredOpen("scene-view");
    render();
    note("اضبط اتجاه المشهد ثم اضغط حفظ أو إلغاء.");
  });

  $("initial-save").addEventListener("click", () => {
    if (!sceneViewCapture || sceneViewCapture.nodeId !== currentNodeId()) return;
    const nodeId = sceneViewCapture.nodeId;
    const position = viewer.getPosition();
    const zoom = viewer.getZoomLevel();
    if (![position.yaw, position.pitch, zoom].every(Number.isFinite) ||
        Math.abs(position.pitch) > Math.PI / 2 || zoom < 0 || zoom > 100) {
      note("تعذّر حفظ sceneView غير صالح.");
      return;
    }
    model.setInitialView(nodeId, {
      yaw: position.yaw,
      pitch: position.pitch,
      zoom: +zoom.toFixed(2),
    });
    sceneViewCapture = null;
    endSceneViewSectionWorkflow?.();
    endSceneViewSectionWorkflow = null;
    persistInitialViews(model.nodes);
    render();
    note("حُفظ sceneView دون تغيير الصورة المصغرة.");
  });

  $("initial-cancel").addEventListener("click", () => {
    if (!sceneViewCapture) return;
    const capture = sceneViewCapture;
    sceneViewCapture = null;
    endSceneViewSectionWorkflow?.();
    endSceneViewSectionWorkflow = null;
    if (currentNodeId() === capture.nodeId) {
      viewer.rotate({ yaw: capture.originalCamera.yaw, pitch: capture.originalCamera.pitch });
      viewer.zoom(capture.originalCamera.zoom);
    }
    render();
    note("أُلغي إعداد العرض الابتدائي دون أي تغيير.");
  });

  els.initialPreview.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (nodeId) applyInitialView(nodeId);
  });

  els.initialReset.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.clearInitialView(nodeId);
    persistInitialViews(model.nodes);
    render();
    note("أُزيل العرض الابتدائي لهذا المشهد.");
  });

  function updateThumbnailPreview({ resizeOnly = false } = {}) {
    if (!thumbnailCapture || thumbnailPreviewFrame) return;
    thumbnailPreviewFrame = setTimeout(async () => {
      thumbnailPreviewFrame = null;
      const capture = thumbnailCapture;
      const scene = capture && model.getNode(capture.nodeId);
      if (!scene || capture !== thumbnailCapture) return;
      const canvas = els.thumbnailPreview;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(2, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (resizeOnly && canvas.width === width && canvas.height === height && canvas.dataset.pixelRatio === String(dpr)) return;
      const renderToken = ++thumbnailPreviewRenderToken;
      const position = viewer.getPosition();
      try {
        const rendered = document.createElement("canvas");
        await renderThumbnailProjection(scene, {
          yaw: position.yaw,
          pitch: position.pitch,
          zoom: viewer.getZoomLevel(),
        }, rendered, width, height);
        if (capture !== thumbnailCapture || renderToken !== thumbnailPreviewRenderToken) return;
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(rendered, 0, 0);
        canvas.dataset.pixelRatio = String(dpr);
        canvas.dataset.renderSize = `${width}×${height}`;
      } catch (error) {
        els.thumbnailStatus.textContent = `تعذّرت معاينة الصورة: ${error.message}`;
      }
    }, 120);
  }

  function startThumbnailPreviewLifecycle() {
    thumbnailPreviewObserver?.disconnect();
    thumbnailPreviewObserver = new ResizeObserver(() => updateThumbnailPreview({ resizeOnly: true }));
    thumbnailPreviewObserver.observe(els.thumbnailPreview);
    window.addEventListener("resize", updateThumbnailPreviewAfterResize);
  }

  const updateThumbnailPreviewAfterResize = () => updateThumbnailPreview({ resizeOnly: true });

  function stopThumbnailPreviewLifecycle() {
    thumbnailPreviewObserver?.disconnect();
    thumbnailPreviewObserver = null;
    window.removeEventListener("resize", updateThumbnailPreviewAfterResize);
    clearTimeout(thumbnailPreviewFrame);
    thumbnailPreviewFrame = null;
    thumbnailPreviewRenderToken += 1;
  }

  const panoramaImageCache = new Map();
  const panoramaPixelCache = new Map();
  async function panoramaImage(url) {
    if (!panoramaImageCache.has(url)) {
      panoramaImageCache.set(url, new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("تعذّر تحميل البانوراما الأصلية."));
        image.src = url;
      }));
    }
    return panoramaImageCache.get(url);
  }

  async function renderThumbnailProjection(scene, view, output, outputWidth, outputHeight) {
    if (!panoramaPixelCache.has(scene.panorama)) {
      panoramaPixelCache.set(scene.panorama, (async () => {
        const image = await panoramaImage(scene.panorama);
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(4096, image.naturalWidth);
        canvas.height = Math.round(canvas.width / (image.naturalWidth / image.naturalHeight));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return { width: canvas.width, height: canvas.height, pixels: context.getImageData(0, 0, canvas.width, canvas.height).data };
      })());
    }
    const source = await panoramaPixelCache.get(scene.panorama);
    output.width = outputWidth;
    output.height = outputHeight;
    const outputContext = output.getContext("2d");
    outputContext.imageSmoothingEnabled = true;
    outputContext.imageSmoothingQuality = "high";
    const frame = outputContext.createImageData(outputWidth, outputHeight);
    const horizontalFov = ((110 - Math.min(100, Math.max(0, view.zoom)) * 0.9) * Math.PI) / 180;
    const tanH = Math.tan(horizontalFov / 2);
    const tanV = tanH * outputHeight / outputWidth;
    const cosYaw = Math.cos(view.yaw), sinYaw = Math.sin(view.yaw);
    const cosPitch = Math.cos(view.pitch), sinPitch = Math.sin(view.pitch);
    for (let y = 0; y < outputHeight; y += 1) {
      for (let x = 0; x < outputWidth; x += 1) {
        let rx = (2 * (x + 0.5) / outputWidth - 1) * tanH;
        let ry = (1 - 2 * (y + 0.5) / outputHeight) * tanV;
        let rz = 1;
        const length = Math.hypot(rx, ry, rz); rx /= length; ry /= length; rz /= length;
        const pitchedY = ry * cosPitch + rz * sinPitch;
        const pitchedZ = rz * cosPitch - ry * sinPitch;
        const worldX = rx * cosYaw + pitchedZ * sinYaw;
        const worldZ = pitchedZ * cosYaw - rx * sinYaw;
        const sampleYaw = Math.atan2(worldX, worldZ);
        const samplePitch = Math.asin(Math.min(1, Math.max(-1, pitchedY)));
        const sourceX = ((sampleYaw / (2 * Math.PI) + 0.5 + 1) % 1) * source.width;
        const sourceY = Math.min(source.height - 1, Math.max(0, (0.5 - samplePitch / Math.PI) * source.height));
        const sourceIndex = (Math.floor(sourceY) * source.width + Math.floor(sourceX)) * 4;
        const targetIndex = (y * outputWidth + x) * 4;
        frame.data[targetIndex] = source.pixels[sourceIndex];
        frame.data[targetIndex + 1] = source.pixels[sourceIndex + 1];
        frame.data[targetIndex + 2] = source.pixels[sourceIndex + 2];
        frame.data[targetIndex + 3] = 255;
      }
    }
    outputContext.putImageData(frame, 0, 0);
    return output;
  }

  async function generateThumbnailJpeg(scene, view) {
    const output = document.createElement("canvas");
    await renderThumbnailProjection(scene, view, output, 320, 160);
    return output.toDataURL("image/jpeg", 0.86);
  }

  async function generateThumbnailFile(scene, view) {
    const jpeg = await generateThumbnailJpeg(scene, view);
    const response = await fetch("/__beit-nhar-8/images/thumbnail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sceneId: scene.id, panorama: scene.panorama, thumbnailView: view, jpeg }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
    if (!managedThumbnailUrls.includes(result.thumbnail)) managedThumbnailUrls.push(result.thumbnail);
    return result.thumbnail;
  }

  async function syncRestoredThumbnails(previousConfiguration, restoredConfiguration) {
    const previousById = new Map((previousConfiguration?.scenes || []).map((scene) => [scene.id, scene]));
    for (const scene of restoredConfiguration?.scenes || []) {
      const previous = previousById.get(scene.id);
      const viewChanged = JSON.stringify(previous?.thumbnailView) !== JSON.stringify(scene.thumbnailView);
      const fileChanged = previous?.thumbnail !== scene.thumbnail;
      if (!viewChanged && !fileChanged) continue;
      if (scene.thumbnailView && localPublishingAvailable) {
        try {
          els.thumbnailStatus.textContent = `جارٍ استعادة الصورة المصغرة للمشهد ${scene.name}…`;
          await generateThumbnailFile(scene, scene.thumbnailView);
          els.thumbnailStatus.textContent = "تمت استعادة الصورة المصغرة مع سجل التراجع.";
        } catch (error) {
          els.thumbnailStatus.textContent = `تعذّرت استعادة الصورة المصغرة: ${error.message}`;
          note("استُعيدت الإعدادات، لكن تعذّر إعادة توليد الصورة المصغرة.");
        }
      }
      refreshSceneThumbnail(scene.id);
    }
  }

  function refreshSceneThumbnail(sceneId) {
    thumbnailRevisions.set(sceneId, (thumbnailRevisions.get(sceneId) || 0) + 1);
    sceneFilmstrip.update({ immediate: true, refreshThumbnailId: sceneId });
  }

  els.thumbnailSet.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId || sceneViewCapture || !localPublishingAvailable) return;
    editorTabs.activate("scenes");
    const position = viewer.getPosition();
    thumbnailCapture = {
      nodeId,
      originalCamera: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() },
    };
    endThumbnailSectionWorkflow?.();
    endThumbnailSectionWorkflow = accordion.beginRequiredOpen("thumbnail");
    els.thumbnailStatus.textContent = "دوّر المشهد واضبط التقريب ثم احفظ.";
    render();
    startThumbnailPreviewLifecycle();
    updateThumbnailPreview();
  });

  $("thumbnail-save").addEventListener("click", async () => {
    if (!thumbnailCapture || thumbnailCapture.nodeId !== currentNodeId()) return;
    const scene = model.getNode(thumbnailCapture.nodeId);
    const position = viewer.getPosition();
    const view = { yaw: position.yaw, pitch: position.pitch, zoom: +viewer.getZoomLevel().toFixed(2) };
    if (![view.yaw, view.pitch, view.zoom].every(Number.isFinite) || Math.abs(view.pitch) > Math.PI / 2 || view.zoom < 0 || view.zoom > 100) {
      els.thumbnailStatus.textContent = "قيم thumbnailView غير صالحة.";
      return;
    }
    els.thumbnailStatus.textContent = "جارٍ توليد الصورة المصغرة من البانوراما الأصلية…";
    $("thumbnail-save").disabled = true;
    try {
      const thumbnail = await generateThumbnailFile(scene, view);
      scene.thumbnailView = view;
      scene.thumbnail = thumbnail;
      stopThumbnailPreviewLifecycle();
      thumbnailCapture = null;
      endThumbnailSectionWorkflow?.();
      endThumbnailSectionWorkflow = null;
      refreshSceneThumbnail(scene.id);
      render();
      note("تم تحديث صورة هذا المشهد فقط دون تغيير sceneView أو targetView.");
    } catch (error) {
      els.thumbnailStatus.textContent = `فشل التوليد؛ بقيت الصورة السابقة: ${error.message}`;
    } finally {
      $("thumbnail-save").disabled = false;
    }
  });

  $("thumbnail-cancel").addEventListener("click", () => {
    if (!thumbnailCapture) return;
    const capture = thumbnailCapture;
    stopThumbnailPreviewLifecycle();
    thumbnailCapture = null;
    endThumbnailSectionWorkflow?.();
    endThumbnailSectionWorkflow = null;
    if (currentNodeId() === capture.nodeId) {
      viewer.rotate({ yaw: capture.originalCamera.yaw, pitch: capture.originalCamera.pitch });
      viewer.zoom(capture.originalCamera.zoom);
    }
    render();
    note("أُلغي إعداد الصورة المصغرة دون أي تغيير.");
  });

  function saveFilmstripSettings(message) {
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    sceneFilmstrip.update({ immediate: true });
    scheduleTechnicalOutput();
    render();
    if (message) note(message);
  }

  els.filmstripEnabled.addEventListener("change", () => {
    model.setFilmstripSettings({ enabled: els.filmstripEnabled.checked });
    saveFilmstripSettings(
      els.filmstripEnabled.checked ? "فُعّل شريط المشاهد." : "عُطّل شريط المشاهد."
    );
  });

  function saveNumbering(patch, message) {
    model.setSceneNumbering(patch);
    sceneFilmstrip.update({ immediate: true });
    render();
    note(message);
  }
  els.numberingEnabled.addEventListener("change", () => saveNumbering({ enabled: els.numberingEnabled.checked }, "حُدّث ترقيم المشاهد."));
  els.numberingPrefix.addEventListener("change", () => saveNumbering({ prefixMode: els.numberingPrefix.value }, "حُدّث نمط الترقيم."));
  els.numberingLanguage.addEventListener("change", () => saveNumbering({ language: els.numberingLanguage.value }, "حُدّثت لغة الترقيم."));

  async function refreshTileStates() {
    if (!localPublishingAvailable) return;
    try {
      const response = await fetch("/__beit-nhar-8/tiles/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scenes: model.nodes.map(({ id, panorama }) => ({ id, panorama })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      result.tiles.forEach((state) => tileStates.set(state.sceneId, state));
    } catch (error) { note(`فشل فحص البلاطات: ${error.message}`); }
    renderTileSummary();
  }

  async function generateOne(scene) {
    const endTilesWorkflow = accordion.beginRequiredOpen("tiles");
    processingTiles.add(scene.id); renderTileSummary();
    try {
      const response = await fetch("/__beit-nhar-8/tiles/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneId: scene.id, panorama: scene.panorama }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      scene.tiles = { required: false, version: result.manifest.generationVersion, manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`, sourceHash: result.manifest.sourceSha256 };
      tileStates.set(scene.id, { status: "ready", sceneId: scene.id, manifest: result.manifest });
      scheduleDraftState();
      scheduleTourAnalysis();
      note("Tiles جاهزة");
    } catch (error) { tileStates.set(scene.id, { status: "failed", sceneId: scene.id, error: error.message }); note(`فشلت معالجة Tiles: ${error.message}`); }
    finally { processingTiles.delete(scene.id); endTilesWorkflow(); renderTileSummary(); }
  }
  els.tileGenerate.addEventListener("click", () => {
    const state = tileStates.get(currentNodeId());
    if (["original-invalid", "original-missing"].includes(state?.status)) refreshTileStates();
    else generateOne(model.getNode(currentNodeId()));
  });
  els.tileRefresh.addEventListener("click", refreshTileStates);
  els.tileDelete.addEventListener("click", async () => {
    const scene = model.getNode(currentNodeId());
    if (!scene || !confirm(`هل تريد حذف Tiles المنشأة للمشهد «${scene.name}»؟ ستبقى صورة البانوراما الأصلية محفوظة.`)) return;
    const response = await fetch("/__beit-nhar-8/tiles/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneId: scene.id }) });
    const result = await response.json();
    if (!response.ok) return note(`فشل الحذف: ${result.error}`);
    delete scene.tiles; tileStates.set(scene.id, { status: "missing", sceneId: scene.id }); renderTileSummary(); scheduleDraftState(); scheduleTourAnalysis(); note("حُذفت البلاطات وبقيت الصورة الأصلية.");
  });
  els.tileGenerateAll.addEventListener("click", async () => {
    if (bulkTiles) return;
    const endTilesWorkflow = accordion.beginRequiredOpen("tiles");
    bulkTiles = true; renderTileSummary();
    try {
      const response = await fetch("/__beit-nhar-8/tiles/generate-all", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scenes: model.nodes.map(({ id, panorama }) => ({ id, panorama })) }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      for (const item of result.results) {
        const scene = model.getNode(item.sceneId);
        if (item.ok && item.manifest) { scene.tiles = { required: false, version: item.manifest.generationVersion, manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`, sourceHash: item.manifest.sourceSha256 }; tileStates.set(scene.id, { status: "ready", sceneId: scene.id, manifest: item.manifest }); }
        else if (!item.ok) tileStates.set(item.sceneId, { status: "failed", sceneId: item.sceneId, error: item.error });
      }
      scheduleDraftState();
      scheduleTourAnalysis();
      note("اكتملت معالجة البلاطات لكل المشاهد المؤهلة.");
    } catch (error) { note(`فشلت المعالجة الجماعية: ${error.message}`); }
    finally { bulkTiles = false; endTilesWorkflow(); renderTileSummary(); }
  });
  queueMicrotask(refreshTileStates);

  let filmstripDrag = null;

  function clearFilmstripDrag() {
    els.filmstripOrder.classList.remove("is-dragging");
    for (const item of els.filmstripOrder.querySelectorAll(".ae-filmstrip-order-item")) {
      item.classList.remove("is-dragging", "is-drop-before", "is-drop-after");
    }
    filmstripDrag = null;
  }

  els.filmstripOrder.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const item = event.target.closest("[data-filmstrip-scene]");
    if (!item) return;
    filmstripDrag = {
      id: event.pointerId,
      item,
      sceneId: item.dataset.filmstripScene,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      targetId: null,
      before: true,
    };
    item.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  els.filmstripOrder.addEventListener("pointermove", (event) => {
    const drag = filmstripDrag;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) {
      return;
    }
    drag.active = true;
    els.filmstripOrder.classList.add("is-dragging");
    drag.item.classList.add("is-dragging");

    for (const item of els.filmstripOrder.querySelectorAll(".is-drop-before, .is-drop-after")) {
      item.classList.remove("is-drop-before", "is-drop-after");
    }
    const target = document.elementFromPoint(event.clientX, event.clientY)
      ?.closest?.("[data-filmstrip-scene]");
    if (!target || target === drag.item || !els.filmstripOrder.contains(target)) {
      drag.targetId = null;
      return;
    }
    const rect = target.getBoundingClientRect();
    drag.targetId = target.dataset.filmstripScene;
    drag.before = event.clientY < rect.top + rect.height / 2;
    target.classList.add(drag.before ? "is-drop-before" : "is-drop-after");
    event.preventDefault();
  });

  function finishFilmstripDrag(event, cancelled = false) {
    const drag = filmstripDrag;
    if (!drag || drag.id !== event.pointerId) return;
    const { active, sceneId, targetId, before } = drag;
    if (drag.item.hasPointerCapture(event.pointerId)) {
      drag.item.releasePointerCapture(event.pointerId);
    }
    clearFilmstripDrag();
    if (cancelled || !active || !targetId) return;

    const order = model.getFilmstripSettings().order.filter((id) => id !== sceneId);
    let targetIndex = order.indexOf(targetId);
    if (targetIndex < 0) return;
    if (!before) targetIndex += 1;
    order.splice(targetIndex, 0, sceneId);
    model.setFilmstripOrder(order);
    saveFilmstripSettings("تم تحديث ترتيب شريط المشاهد.");
  }

  els.filmstripOrder.addEventListener("pointerup", (event) => finishFilmstripDrag(event));
  els.filmstripOrder.addEventListener("pointercancel", (event) => finishFilmstripDrag(event, true));

  let managedImages = [];
  let managedThumbnailUrls = [];
  const selectedImages = new Set();
  let imageLibraryListView = false;
  let pendingImageApproval = null;

  function setImageStatus(message, state = "") {
    els.imageStatus.textContent = message;
    els.imageStatus.dataset.state = state;
  }

  function referencedImageUrls() {
    return new Set(model.nodes.flatMap((node) => [node.panorama, node.thumbnail]));
  }

  const formatFileSize = (bytes) => Number.isFinite(bytes)
    ? bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`
    : "غير متاح";

  function imageLibraryRecords() {
    const byUrl = new Map(managedImages.map((image) => [image.url, image]));
    const usedUrls = new Set(model.nodes.map((scene) => scene.panorama));
    const records = managedImages.map((image) => {
      const scenes = model.nodes.filter((scene) => scene.panorama === image.url);
      const broken = !image.valid || !image.hasThumbnail || scenes.some((scene) =>
        !managedThumbnailUrls.includes(scene.thumbnail) && image.thumbnail !== scene.thumbnail);
      return {
        key: image.url, image, scenes, name: image.name, statuses: [usedUrls.has(image.url) ? "used" : "unused", ...(broken ? ["broken"] : [])],
        search: `${image.name} ${image.url} ${scenes.map(({ name, id }) => `${name} ${id}`).join(" ")}`.toLocaleLowerCase("ar"),
        size: image.size || 0, modifiedAt: image.modifiedAt || "", broken,
      };
    });
    for (const scene of model.nodes) {
      if (byUrl.has(scene.panorama)) continue;
      records.push({
        key: `missing:${scene.id}`, image: null, scenes: [scene], name: scene.name, statuses: ["used", "missing"],
        search: `${scene.name} ${scene.id} ${scene.panorama}`.toLocaleLowerCase("ar"), size: 0, modifiedAt: "", broken: true,
      });
    }
    return records;
  }

  function updateImageSummary(records = imageLibraryRecords()) {
    const count = (status) => records.filter((record) => record.statuses.includes(status)).length;
    els.imageTotalCount.textContent = String(records.length);
    els.imageUsedCount.textContent = String(count("used"));
    els.imageUnusedCount.textContent = String(count("unused"));
    els.imageBrokenCount.textContent = String(count("broken"));
    els.imageMissingCount.textContent = String(count("missing"));
    els.imageSelectionSummary.textContent = selectedImages.size
      ? `تم تحديد ${selectedImages.size} صور.`
      : "لا توجد صور محددة.";
    accordion.setSummary("images", `${records.length} صور · ${count("broken") + count("missing")} مشكلات`);
    updateBulkUnusedButton();
  }

  /** عدد الصور غير المستخدمة القابلة للتحويل إلى مشاهد الآن. */
  function addableUnusedCount() {
    return countAddableUnusedImages(managedImages, model.nodes.map((scene) => scene.panorama));
  }

  /** يحدّث حالة زر "إضافة كل الصور غير المستخدمة كمشاهد" وعدده ورسالته. */
  function updateBulkUnusedButton() {
    const count = addableUnusedCount();
    els.imageAddAllUnused.disabled = !localPublishingAvailable || bulkAddInProgress || count === 0;
    els.imageAddAllUnused.textContent = count > 0
      ? `إضافة كل الصور غير المستخدمة كمشاهد (${count})`
      : "إضافة كل الصور غير المستخدمة كمشاهد";
    els.imageAddAllUnused.title = !localPublishingAvailable
      ? "إدارة الصور معطّلة في الموقع المنشور."
      : count === 0
        ? "لا توجد صور غير مستخدمة."
        : "";
  }

  function renderImageManager() {
    const local = localPublishingAvailable;
    for (const control of [els.imageUpload, els.imageRefresh, els.imageAddScenes]) control.disabled = !local;
    els.imageUploadCompact.disabled = !local;
    els.imageRefreshCompact.disabled = !local;
    els.imageHelp.textContent = local
      ? "المجلد المحلي: public/images/beit-nhar-8/panoramas — الإضافة تحفظ المسودة فقط حتى تضغط نشر التغييرات."
      : "إدارة ملفات الصور معطّلة في الموقع المنشور. افتح المحرر عبر npm run dev محليًا.";
    const records = imageLibraryRecords();
    updateImageSummary(records);
    if (activeWorkspace !== "images") return;
    countRenderDomain("imageLibrary");
    const query = els.imageSearch.value.trim().toLocaleLowerCase("ar");
    const filter = els.imageFilter.value;
    const statusRank = { missing: 0, broken: 1, unused: 2, used: 3 };
    const visible = records.filter((record) => (!query || record.search.includes(query)) && (filter === "all" || record.statuses.includes(filter)));
    visible.sort((a, b) => {
      if (els.imageSort.value === "modified") return b.modifiedAt.localeCompare(a.modifiedAt);
      if (els.imageSort.value === "size") return b.size - a.size;
      if (els.imageSort.value === "status") return Math.min(...a.statuses.map((s) => statusRank[s])) - Math.min(...b.statuses.map((s) => statusRank[s]));
      return a.name.localeCompare(b.name, "ar");
    });
    const statusLabels = { used: "مستخدمة", unused: "غير مستخدمة", broken: "تالفة", missing: "مفقودة" };
    els.imageLibraryResults.classList.toggle("is-list", imageLibraryListView);
    els.imageViewToggle.textContent = imageLibraryListView ? "عرض شبكة" : "عرض قائمة";
    els.imageViewToggle.setAttribute("aria-pressed", String(imageLibraryListView));
    els.imageLibraryEmpty.hidden = visible.length > 0;
    els.imageLibraryResults.innerHTML = visible.map((record) => {
      const { image, scenes } = record;
      const primaryScene = scenes[0];
      const canDrag = !!primaryScene && !!image?.valid && !!image?.hasThumbnail;
      const thumbnail = primaryScene?.thumbnail || image?.thumbnail;
      const metadata = image
        ? `${image.width || "?"}×${image.height || "?"} · ${formatFileSize(image.size)}${image.modifiedAt ? ` · ${new Date(image.modifiedAt).toLocaleDateString("ar")}` : ""}`
        : `ملف الصورة مفقود · ${primaryScene?.panorama || ""}`;
      return `<article class="ae-library-item${record.broken ? " is-broken" : ""}" role="listitem" data-library-status="${record.statuses.join(" ")}">
        <div class="ae-library-preview">${thumbnail ? `<img src="${escapeHtml(thumbnail)}" alt="" loading="lazy" decoding="async"${canDrag ? ` data-hotspot-drag-scene="${escapeHtml(primaryScene.id)}" draggable="true"` : " draggable=\"false\""}>` : '<span aria-hidden="true">لا توجد معاينة</span>'}</div>
        <div class="ae-library-content"><div class="ae-library-badges">${record.statuses.map((status) => `<span data-state="${status}">${statusLabels[status]}</span>`).join("")}</div>
        <b title="${escapeHtml(record.name)}">${escapeHtml(primaryScene?.name || record.name)}</b><small title="${escapeHtml(record.search)}">${escapeHtml(primaryScene ? `${primaryScene.id} · ${record.name}` : record.name)}</small><small>${escapeHtml(metadata)}</small>
        ${record.statuses.includes("unused") && image ? `<label class="ae-library-select"><input type="checkbox" data-image-select="${escapeHtml(image.url)}"${selectedImages.has(image.url) ? " checked" : ""}${image.valid && image.hasThumbnail ? "" : " disabled"}><span>تحديد لإضافتها كمشهد</span></label><input type="text" data-image-name="${escapeHtml(image.url)}" value="${escapeHtml(pathName(image.name))}" maxlength="120" aria-label="اسم المشهد الجديد">` : ""}
        <div class="ae-library-actions">${image?.valid ? `<button type="button" data-image-process="${escapeHtml(image.url)}">إعادة معالجة الصورة المصغرة</button>` : ""}${record.statuses.includes("unused") && image && publishAllowed ? `<button type="button" class="ae-button--danger" data-image-delete="${escapeHtml(image.url)}">حذف الملف</button>` : ""}${primaryScene ? `<button type="button" class="ae-button--danger" data-image-remove-scene="${escapeHtml(primaryScene.id)}"${model.nodes.length <= 1 ? " disabled" : ""}>إزالة المشهد</button>` : ""}</div></div>
      </article>`;
    }).join("");
  }

  const pathName = sceneNameFromFilename;

  async function imageApi(action, options = {}) {
    const response = await fetch(`/__beit-nhar-8/images/${action}`, options);
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
    return result;
  }

  async function refreshManagedImages(message = "تم تحديث قائمة الصور.") {
    if (!localPublishingAvailable) return;
    setImageStatus("جارٍ فحص الصور…", "working");
    try {
      const result = await imageApi("scan");
      managedImages = result.images;
      managedThumbnailUrls = Array.isArray(result.thumbnailUrls) ? result.thumbnailUrls : [];
      for (const url of [...selectedImages]) if (!managedImages.some((image) => image.url === url)) selectedImages.delete(url);
      renderImageManager();
      scheduleTourAnalysis();
      setImageStatus(message, "success");
    } catch (error) {
      setImageStatus(`تعذّر فحص الصور: ${error.message}`, "error");
    }
  }

  const approvalDecisionLabel = (decision) => ({
    "already-approved": "معتمدة مسبقًا — لا تغيير",
    "duplicate-reuse": "بصمة مطابقة — إعادة استخدام النسخة الإنتاجية",
    copy: "نسخ جديد",
  }[decision] || decision);

  function renderImageApprovalPlan(plan) {
    els.imageApprovalPreview.innerHTML = `
      <div class="ae-approval-table-wrap">
        <table class="ae-approval-table">
          <thead><tr><th>المشهد</th><th>المصدر الحالي</th><th>SHA-256</th><th>الأبعاد</th><th>الحجم</th><th>اسم الإنتاج</th><th>مسار الإنتاج</th><th>الصورة المصغرة</th><th>القرار</th></tr></thead>
          <tbody>${plan.map((record) => `<tr>
            <td><b>${escapeHtml(record.sceneName)}</b><small>${escapeHtml(record.sceneId)}</small></td>
            <td><code>${escapeHtml(record.sourcePath)}</code></td>
            <td><code title="${escapeHtml(record.sourceSha256)}">${escapeHtml(record.sourceSha256)}</code></td>
            <td>${record.sourceWidth}×${record.sourceHeight}</td>
            <td>${escapeHtml(formatFileSize(record.sourceBytes))}</td>
            <td><code>${escapeHtml(record.productionFilename)}</code></td>
            <td><code>${escapeHtml(record.productionPath)}</code></td>
            <td><code>${escapeHtml(record.thumbnailPath)}</code></td>
            <td>${escapeHtml(approvalDecisionLabel(record.decision))}</td>
          </tr>`).join("")}</tbody>
        </table>
      </div>`;
  }

  async function openImageApprovalPreview(opener) {
    pendingImageApproval = null;
    els.imageApprovalCheck.checked = false;
    els.imageApprovalApply.disabled = true;
    els.imageApprovalStatus.textContent = "جارٍ إعداد المعاينة دون تغيير أي ملف…";
    els.imageApprovalPreview.innerHTML = "";
    openWorkspace("image-approval", opener);
    try {
      const result = await imageApi("approval/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: model.toConfiguration() }),
      });
      pendingImageApproval = { plan: result.plan, confirmation: result.confirmationText };
      els.imageApprovalConfirmation.textContent = result.confirmationText;
      renderImageApprovalPlan(result.plan);
      els.imageApprovalStatus.textContent = "المعاينة فقط؛ لم تُنسخ ملفات ولم تتغيّر المسودة.";
    } catch (error) {
      els.imageApprovalConfirmation.textContent = "تعذّر إنشاء خطة آمنة.";
      els.imageApprovalStatus.textContent = `فشلت المعاينة: ${error.message}`;
    }
  }

  function applyApprovedConfiguration(config) {
    const previousConfiguration = model.toConfiguration();
    persistDraftConfiguration(previousConfiguration);
    model.replaceConfiguration(config);
    persistHotspots(model.nodes);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    const sceneId = model.nodes[0]?.id;
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    selectHotspot(-1, sceneId);
    tour.setNodes(viewerSafeNodes(model), sceneId);
    sceneFilmstrip.update({ immediate: true, refreshThumbnails: true });
    forcedHistoryKey = "image-approval";
    render();
    updateDraftState();
    scheduleTourAnalysis();
  }

  /**
   * يطبّق دفعة إضافة مشاهد كعملية ذرّية واحدة: خطوة تراجع/إعادة واحدة، حفظ عبر
   * خط الأنابيب القائم، ومنع الحالة الجزئية عبر الاستعادة عند الفشل.
   */
  function applySceneAdditions(additions) {
    if (!additions.length) return 0;
    flushPendingDraftState();
    const previousConfiguration = model.toConfiguration();
    // ضمان خط أساس للتراجع حتى لو كانت هذه أول عملية في الجلسة.
    if (historyIndex < 0) observeHistory(previousConfiguration);
    try {
      for (const scene of additions) {
        if (!model.addScene(scene)) throw new Error(`تعذّر إنشاء المشهد ${scene.id}`);
      }
    } catch (error) {
      model.replaceConfiguration(previousConfiguration);
      persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
      tour.setNodes(viewerSafeNodes(model), currentNodeId() || model.nodes[0]?.id);
      sceneFilmstrip.update({ immediate: true });
      render();
      renderImageManager();
      throw error;
    }
    tour.setNodes(viewerSafeNodes(model), tour.getCurrentNode()?.id || model.nodes[0]?.id);
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    sceneFilmstrip.update({ immediate: true });
    forcedHistoryKey = "scene-additions"; // إدخال سجل واحد غير قابل للدمج
    render();
    renderImageManager();
    updateDraftState(); // خطوة سجل واحدة + حفظ محلي + جدولة حفظ على الخادم
    return additions.length;
  }

  els.imageSearch.addEventListener("input", renderImageManager);
  els.imageFilter.addEventListener("change", renderImageManager);
  els.imageSort.addEventListener("change", renderImageManager);
  els.imageViewToggle.addEventListener("click", () => {
    imageLibraryListView = !imageLibraryListView;
    renderImageManager();
  });
  els.imageUploadCompact.addEventListener("click", (event) => {
    openWorkspace("images", event.currentTarget);
    els.imageFileInput.click();
  });
  els.imageRefreshCompact.addEventListener("click", () => refreshManagedImages());
  els.openImageApproval.addEventListener("click", (event) => openImageApprovalPreview(event.currentTarget));
  els.imageApprovalCheck.addEventListener("change", () => {
    els.imageApprovalApply.disabled = !pendingImageApproval || !els.imageApprovalCheck.checked;
  });
  els.imageApprovalCancel.addEventListener("click", () => {
    pendingImageApproval = null;
    closeWorkspace();
  });
  els.imageApprovalApply.addEventListener("click", async () => {
    if (!pendingImageApproval || !els.imageApprovalCheck.checked) return;
    els.imageApprovalApply.disabled = true;
    els.imageApprovalStatus.textContent = "جارٍ النسخ والتحقق والحفظ الذري…";
    try {
      const result = await imageApi("approval/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: model.toConfiguration(),
          plan: pendingImageApproval.plan,
          confirmed: true,
          confirmation: pendingImageApproval.confirmation,
        }),
      });
      pendingImageApproval = null;
      applyApprovedConfiguration(result.approved);
      closeWorkspace();
      await refreshManagedImages("تم اعتماد صور الإنتاج والتحقق من البصمات وتحديث المسودة.");
      note("تم اعتماد صور الإنتاج فقط؛ بقيت إعدادات الكاميرا ونقاط الانتقال كما هي.");
    } catch (error) {
      els.imageApprovalStatus.textContent = `فشل الاعتماد؛ لم تُعدّل المسودة: ${error.message}`;
      els.imageApprovalApply.disabled = !els.imageApprovalCheck.checked;
    }
  });
  els.imageUpload.addEventListener("click", () => els.imageFileInput.click());
  els.imageRefresh.addEventListener("click", () => refreshManagedImages());
  els.imageFileInput.addEventListener("change", async () => {
    const files = [...els.imageFileInput.files];
    if (!files.length) return;
    setImageStatus(`جارٍ رفع ومعالجة ${files.length} صورة…`, "working");
    try {
      const uploads = await Promise.all(files.map((file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, base64: String(reader.result).split(",")[1] || "" });
        reader.onerror = () => reject(new Error(`${file.name}: تعذّرت القراءة`));
        reader.readAsDataURL(file);
      })));
      const result = await imageApi("upload", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ files: uploads }),
      });
      result.images.forEach((image) => selectedImages.add(image.url));
      await refreshManagedImages(`تمت معالجة ${result.images.length} صورة. اختر الأسماء ثم أضفها كمشاهد.`);
    } catch (error) {
      setImageStatus(`فشل رفع الصور: ${error.message}`, "error");
    } finally {
      els.imageFileInput.value = "";
    }
  });

  els.imageManager.addEventListener("change", (event) => {
    const url = event.target.dataset.imageSelect;
    if (!url) return;
    if (event.target.checked) selectedImages.add(url); else selectedImages.delete(url);
    updateImageSummary();
  });

  els.imageAddScenes.addEventListener("click", () => {
    const used = new Set(model.nodes.map((scene) => scene.panorama));
    const taken = new Set(model.listNodeIds());
    const selected = managedImages.filter((image) =>
      selectedImages.has(image.url) && image.valid && image.hasThumbnail && !used.has(image.url));
    const additions = selected.map((image) => {
      const nameInput = els.imageManager.querySelector(`[data-image-name="${CSS.escape(image.url)}"]`);
      return buildSceneObject({
        id: allocateSceneId(image.name, taken),
        name: nameInput?.value.trim() || pathName(image.name),
        panorama: image.url,
        thumbnail: image.thumbnail,
        sceneSettings: DEFAULT_SCENE_SETTINGS,
        cloneSettings: cloneTourConfiguration,
      });
    });
    if (!additions.length) {
      setImageStatus("اختر صورة صالحة غير مستخدمة واحدة على الأقل.", "error");
      return;
    }
    try {
      const added = applySceneAdditions(additions);
      for (const image of selected) selectedImages.delete(image.url);
      setImageStatus(`أُضيف ${added} مشهد إلى المسودة. لم يُنشر بعد.`, "success");
    } catch (error) {
      setImageStatus(`تعذّرت إضافة المشاهد: ${error.message}`, "error");
    }
  });

  function confirmBulkAddUnused(count) {
    return new Promise((resolve) => {
      openDialog({
        title: "إضافة كل الصور غير المستخدمة كمشاهد",
        message: `سيتم تحويل ${count} صور غير مستخدمة إلى مشاهد جديدة. هل تريد المتابعة؟`,
        cancelLabel: "إلغاء",
        confirmLabel: "إضافة المشاهد",
        onCancel: () => resolve(false),
        onConfirm: () => { closeDialog(); resolve(true); },
      });
    });
  }

  els.imageAddAllUnused.addEventListener("click", async () => {
    if (bulkAddInProgress) return; // منع التفعيل المزدوج أثناء التنفيذ
    if (!localPublishingAvailable) {
      setImageStatus("إدارة الصور معطّلة في الموقع المنشور.", "error");
      return;
    }
    // إعادة حساب الصور غير المستخدمة قبل الحوار مباشرةً.
    if (addableUnusedCount() === 0) {
      updateBulkUnusedButton();
      setImageStatus("لا توجد صور غير مستخدمة.", "");
      note("لا توجد صور غير مستخدمة.");
      return;
    }
    const confirmed = await confirmBulkAddUnused(addableUnusedCount());
    if (!confirmed || bulkAddInProgress) return;
    bulkAddInProgress = true;
    updateBulkUnusedButton();
    try {
      // إعادة حساب مرة أخرى قبل التطبيق: تجاوز أي صور صارت مستخدمة بأمان.
      const additions = buildUnusedSceneAdditions({
        images: managedImages,
        usedPanoramaUrls: model.nodes.map((scene) => scene.panorama),
        existingSceneIds: model.listNodeIds(),
        sceneSettings: DEFAULT_SCENE_SETTINGS,
        cloneSettings: cloneTourConfiguration,
      });
      if (!additions.length) {
        setImageStatus("لا توجد صور غير مستخدمة.", "");
        note("لا توجد صور غير مستخدمة.");
        return;
      }
      const added = applySceneAdditions(additions);
      for (const scene of additions) selectedImages.delete(scene.panorama);
      setImageStatus(`تمت إضافة ${added} مشاهد بنجاح.`, "success");
      note(`تمت إضافة ${added} مشاهد بنجاح.`);
    } catch (error) {
      setImageStatus(`تعذّرت إضافة المشاهد؛ لم تتغيّر المسودة: ${error.message}`, "error");
    } finally {
      bulkAddInProgress = false;
      updateBulkUnusedButton();
    }
  });

  els.imageManager.addEventListener("click", async (event) => {
    const processUrl = event.target.dataset.imageProcess;
    const deleteUrl = event.target.dataset.imageDelete;
    const removeSceneId = event.target.dataset.imageRemoveScene;
    try {
      if (processUrl) {
        setImageStatus("جارٍ إعادة معالجة الصورة…", "working");
        await imageApi("process", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: processUrl }) });
        await refreshManagedImages("اكتملت إعادة المعالجة.");
      } else if (deleteUrl) {
        if (!confirm("حذف ملف الصورة والصورة المصغرة نهائيًا؟ لا يمكن التراجع.")) return;
        await imageApi("delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: deleteUrl }) });
        selectedImages.delete(deleteUrl);
        await refreshManagedImages("حُذف ملف الصورة.");
      } else if (removeSceneId) {
        const inbound = model.inboundLinks(removeSceneId);
        const warning = inbound.length ? ` توجد ${inbound.length} نقطة انتقال تشير إليه وستُحذف.` : "";
        if (!confirmRiskyAction(`إزالة المشهد من المسودة؟${warning} لن تُحذف ملفات الصور.`)) return;
        const wasCurrent = currentNodeId() === removeSceneId;
        if (!model.removeScene(removeSceneId)) return;
        const nextId = model.nodes[0].id;
        tour.setNodes(viewerSafeNodes(model), wasCurrent ? nextId : currentNodeId());
        persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
        sceneFilmstrip.update({ immediate: true });
        render();
        renderImageManager();
        setImageStatus("أُزيل المشهد من المسودة فقط؛ ملفات الصور لم تُحذف.", "success");
      }
    } catch (error) {
      setImageStatus(`فشلت العملية: ${error.message}`, "error");
    }
  });

  function updateZoomSettings(changed) {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    const settings = model.getSceneSettings(nodeId);
    let min = Number(els.zoomMin.value);
    let max = Number(els.zoomMax.value);
    if (changed === "min" && min > max) min = max;
    if (changed === "max" && max < min) max = min;
    settings.zoom.min = min;
    settings.zoom.max = max;
    settings.zoom.initial = Math.min(max, Math.max(min, Number(els.zoomInitial.value)));
    els.zoomInitial.value = String(settings.zoom.initial);
    model.setSceneSettings(nodeId, settings);
    persistSceneSettings(model.nodes);
    applySceneSettings(nodeId);
    render();
  }

  els.zoomInitial.addEventListener("input", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.zoom.initial = Math.min(
      settings.zoom.max,
      Math.max(settings.zoom.min, Number(els.zoomInitial.value))
    );
    saveSceneSettings(settings, { useInitialZoom: true });
    render();
  });
  els.zoomMin.addEventListener("input", () => updateZoomSettings("min"));
  els.zoomMax.addEventListener("input", () => updateZoomSettings("max"));

  /* مدخلان range متراكبان لا يسلّمان السحب بشكل موثوق في كل المتصفحات.
   * نعالج مؤشر المسار نفسه بقيمة LTR صريحة، مع إبقاء المدخلين الأصليين
   * للوحة المفاتيح وتقنيات الوصول. */
  let draggedZoomLimit = null;
  const zoomValueAt = (clientX) => {
    const rect = els.zoomRange.getBoundingClientRect();
    return Math.round(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  };
  const moveDraggedZoomLimit = (clientX) => {
    if (!draggedZoomLimit) return;
    const input = draggedZoomLimit === "min" ? els.zoomMin : els.zoomMax;
    input.value = String(zoomValueAt(clientX));
    updateZoomSettings(draggedZoomLimit);
  };
  els.zoomRange.addEventListener("pointerdown", (event) => {
    const value = zoomValueAt(event.clientX);
    const minDistance = Math.abs(value - Number(els.zoomMin.value));
    const maxDistance = Math.abs(value - Number(els.zoomMax.value));
    draggedZoomLimit = minDistance <= maxDistance ? "min" : "max";
    els.zoomRange.setPointerCapture(event.pointerId);
    moveDraggedZoomLimit(event.clientX);
    event.preventDefault();
  });
  els.zoomRange.addEventListener("pointermove", (event) => {
    if (draggedZoomLimit) moveDraggedZoomLimit(event.clientX);
  });
  const stopZoomLimitDrag = (event) => {
    if (!draggedZoomLimit) return;
    draggedZoomLimit = null;
    if (els.zoomRange.hasPointerCapture(event.pointerId)) {
      els.zoomRange.releasePointerCapture(event.pointerId);
    }
  };
  els.zoomRange.addEventListener("pointerup", stopZoomLimitDrag);
  els.zoomRange.addEventListener("pointercancel", stopZoomLimitDrag);

  els.pitchEnabled.addEventListener("change", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit.enabled = els.pitchEnabled.checked;
    saveSceneSettings(settings);
    render();
  });
  els.pitchUp.addEventListener("input", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit.up = Number(els.pitchUp.value);
    saveSceneSettings(settings);
    render();
  });
  els.pitchDown.addEventListener("input", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit.down = Number(els.pitchDown.value);
    saveSceneSettings(settings);
    render();
  });

  function updateLevelCorrection() {
    const settings = model.getSceneSettings(currentNodeId());
    settings.levelCorrection.pitch = Number(els.levelPitch.value);
    settings.levelCorrection.roll = Number(els.levelRoll.value);
    saveSceneSettings(settings);
    render();
  }
  els.levelPitch.addEventListener("input", updateLevelCorrection);
  els.levelRoll.addEventListener("input", updateLevelCorrection);

  let verticalReload = 0;
  els.verticalAlign.addEventListener("input", () => {
    const nodeId = currentNodeId();
    const node = model.getNode(nodeId);
    if (!isPartialPanorama(node)) return;
    const settings = model.getSceneSettings(nodeId);
    settings.verticalAlign = Number(els.verticalAlign.value);
    model.setSceneSettings(nodeId, settings);
    persistSceneSettings(model.nodes);
    render();
    clearTimeout(verticalReload);
    verticalReload = setTimeout(() => {
      const p = node.panoData;
      const free = p.fullHeight - p.croppedHeight;
      const baseY = verticalBaseY.get(nodeId) ?? free / 2;
      node.panoData = {
        ...p,
        croppedY: Math.round(Math.min(free, Math.max(0, baseY - (settings.verticalAlign / 180) * p.fullHeight))),
      };
      const position = viewer.getPosition();
      viewer.setPanorama(node.panorama, {
        panoData: node.panoData,
        sphereCorrection: node.sphereCorrection,
        position,
        zoom: viewer.getZoomLevel(),
        transition: false,
      });
    }, 80);
  });

  panel.addEventListener("click", (event) => {
    const stepButton = event.target.closest("[data-step]");
    if (!stepButton) return;
    const [name, delta] = stepButton.dataset.step.split(":");
    const input = $(name);
    if (!input || input.disabled) return;
    input.value = String(
      Math.min(Number(input.max), Math.max(Number(input.min), Number(input.value) + Number(delta) * Number(input.step || 1)))
    );
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  $("zoom-reset").addEventListener("click", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.zoom = { ...DEFAULT_SCENE_SETTINGS.zoom };
    saveSceneSettings(settings, { useInitialZoom: true });
    render();
  });
  $("pitch-reset").addEventListener("click", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit = { ...DEFAULT_SCENE_SETTINGS.pitchLimit };
    saveSceneSettings(settings);
    render();
  });
  $("level-reset").addEventListener("click", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.levelCorrection = { ...DEFAULT_SCENE_SETTINGS.levelCorrection };
    saveSceneSettings(settings);
    render();
  });
  $("vertical-reset").addEventListener("click", () => {
    els.verticalAlign.value = "0";
    els.verticalAlign.dispatchEvent(new Event("input", { bubbles: true }));
  });

  function saveNadirSettings(message) {
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    nadirCover.update();
    render();
    if (message) note(message);
  }

  els.nadirEnabled.addEventListener("change", () => {
    model.setGlobalNadir({ enabled: els.nadirEnabled.checked });
    saveNadirSettings(
      els.nadirEnabled.checked ? "فُعّل غطاء القاع عالميًا." : "عُطّل غطاء القاع عالميًا."
    );
  });

  els.nadirGlobal.addEventListener("input", () => {
    model.setGlobalNadir({ diameter: Number(els.nadirGlobal.value) });
    saveNadirSettings();
  });

  const saveGlobalAppearance = () => {
    model.setGlobalNadir({
      mode: els.nadirGlobalMode.value,
      color: els.nadirGlobalColor.value.toUpperCase(),
      blurStrength: Number(els.nadirGlobalBlurStrength.value),
      feather: Number(els.nadirGlobalFeather.value),
    });
    saveNadirSettings();
  };
  els.nadirGlobalMode.addEventListener("change", saveGlobalAppearance);
  els.nadirGlobalColor.addEventListener("input", saveGlobalAppearance);
  els.nadirGlobalBlurStrength.addEventListener("input", saveGlobalAppearance);
  els.nadirGlobalFeather.addEventListener("input", saveGlobalAppearance);

  $("nadir-apply-all").addEventListener("click", () => {
    const global = model.getGlobalNadir();
    for (const node of model.nodes) {
      model.setSceneNadir(node.id, {
        diameter: null, mode: null, color: null, blurStrength: null, feather: null,
      });
    }
    saveNadirSettings(`طُبّقت الإعدادات العالمية (${global.diameter}°) على كل المشاهد.`);
  });

  els.nadirCustom.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    const global = model.getGlobalNadir();
    model.setSceneNadir(nodeId, {
      diameter: global.diameter,
      mode: global.mode || "solid",
      color: global.color || "#000000",
      blurStrength: global.blurStrength ?? 12,
      feather: global.feather ?? 8,
    });
    saveNadirSettings("أصبحت للمشهد الحالي إعدادات مخصصة.");
  });

  els.nadirScene.addEventListener("input", () => {
    const nodeId = currentNodeId();
    if (!nodeId || !model.getSceneNadir(nodeId)) return;
    model.setSceneNadir(nodeId, { diameter: Number(els.nadirScene.value) });
    saveNadirSettings();
  });

  els.nadirUseGlobal.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.useGlobalNadirSettings(nodeId);
    saveNadirSettings("عاد المشهد الحالي إلى الإعدادات العالمية.");
  });

  const saveSceneAppearance = () => {
    const nodeId = currentNodeId();
    if (!nodeId || !model.getSceneNadir(nodeId)) return;
    model.setSceneNadir(nodeId, {
      mode: els.nadirSceneMode.value,
      color: els.nadirSceneColor.value.toUpperCase(),
      blurStrength: Number(els.nadirSceneBlurStrength.value),
      feather: Number(els.nadirSceneFeather.value),
    });
    saveNadirSettings();
  };
  els.nadirSceneMode.addEventListener("change", saveSceneAppearance);
  els.nadirSceneColor.addEventListener("input", saveSceneAppearance);
  els.nadirSceneBlurStrength.addEventListener("input", saveSceneAppearance);
  els.nadirSceneFeather.addEventListener("input", saveSceneAppearance);
  els.nadirPickGlobal.addEventListener("click", () => setColorPicking("global"));
  els.nadirPickScene.addEventListener("click", () => setColorPicking("scene"));

  els.nadirSceneDisabled.addEventListener("change", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.setSceneNadir(nodeId, { disabled: els.nadirSceneDisabled.checked });
    saveNadirSettings(
      els.nadirSceneDisabled.checked
        ? "عُطّل الغطاء في هذا المشهد."
        : "أعيد تفعيل الغطاء في هذا المشهد."
    );
  });

  els.link.addEventListener("change", () => {
    deletePending = null;
    pendingHotspotSelection = null;
    selectHotspot(els.link.value);
    render();
  });

  els.hotspots.addEventListener("click", (event) => {
    const button = event.target.closest("[data-hotspot-index]");
    if (!button) return;
    deletePending = null;
    pendingHotspotSelection = null;
    selectHotspot(Number(button.dataset.hotspotIndex));
    render();
  });

  els.emptyAdd.addEventListener("click", () => $("add-hotspot").click());
  els.emptyScenes.addEventListener("click", () => {
    editorTabs.activate("edit");
    accordion.setOpen("destination", true);
    requestAnimationFrame(() => els.sceneSearch.focus());
  });
  els.emptyNearest.addEventListener("click", () => {
    const links = model.listLinks(currentNodeId());
    if (!links.length) return;
    const camera = viewer.getPosition();
    const radians = (value) => {
      const numeric = Number.parseFloat(value);
      return typeof value === "string" && value.includes("deg") ? numeric * Math.PI / 180 : numeric;
    };
    let nearest = -1;
    let nearestDistance = Infinity;
    links.forEach((link, index) => {
      const yaw = radians(link.position?.yaw);
      const pitch = radians(link.position?.pitch);
      if (![yaw, pitch].every(Number.isFinite)) return;
      const yawDistance = Math.atan2(Math.sin(yaw - camera.yaw), Math.cos(yaw - camera.yaw));
      const distance = yawDistance ** 2 + (pitch - camera.pitch) ** 2;
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    if (nearest < 0) {
      note("لا توجد نقطة صالحة يمكن تحديدها.");
      return;
    }
    selectHotspot(nearest);
    render();
    note("تم تحديد أقرب نقطة إلى مركز العرض.");
  });
  els.summarySource.addEventListener("click", () => {
    const source = model.getNode(currentNodeId());
    if (source) note(`أنت في المشهد المصدر: ${source.name}.`);
  });
  els.summaryTarget.addEventListener("click", () => {
    const link = model.listLinks(currentNodeId())[selectedIndex];
    if (link && model.getNode(link.nodeId)) nav.go(link.nodeId, link);
  });
  els.sceneSearch.addEventListener("input", filterDestinationScenes);
  els.sceneViewToggle.addEventListener("click", () => {
    sceneBrowserListView = !sceneBrowserListView;
    filterDestinationScenes();
  });

  $("add-hotspot").addEventListener("click", () => {
    const nodeId = currentNodeId();
    const targetNodeId = model.availableTargets(nodeId)[0];
    if (!nodeId || !targetNodeId) {
      note("لا يوجد مشهد آخر متاح كوجهة.");
      return;
    }
    const position = viewer.getPosition();
    createNavigationHotspot(
      targetNodeId,
      position.yaw,
      position.pitch,
      "أُضيفت نقطة انتقال جديدة في مركز العرض الحالي."
    );
  });

  function duplicateSelectedHotspot() {
    if (performance.now() < duplicateActionUntil) return;
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    duplicateActionUntil = performance.now() + 350;
    const duplicateIndex = model.duplicateLink(nodeId, selectedIndex, uniqueHotspotId());
    if (duplicateIndex < 0) {
      note("تعذّر تكرار نقطة انتقال غير صالحة.");
      return;
    }
    selectHotspot(duplicateIndex, nodeId);
    pendingHotspotSelection = { nodeId, index: duplicateIndex };
    persistHotspots(model.nodes);
    tour.updateNode({ id: nodeId, links: viewerSafeLinks(model, nodeId) });
    render();
    note("تم تكرار نقطة الانتقال وتحديد النسخة الجديدة.");
  }

  function deleteSelectedHotspot() {
    if (destructiveActionPending) return;
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    destructiveActionPending = true;
    const source = model.getNode(nodeId);
    const target = model.getNode(link.nodeId);
    const identity = link.data?.hotspotLabel || link.data?.hotspotId || `نقطة ${selectedIndex + 1}`;
    const confirmed = confirm(
      `حذف نقطة الانتقال «${identity}» فقط؟\n` +
      `المشهد المصدر: ${source?.name || nodeId}\n` +
      `المشهد الهدف: ${target?.name || link.nodeId}\n\n` +
      "لن يُحذف المشهد أو صورة البانوراما أو الصورة المصغرة."
    );
    if (confirmed) {
      model.removeLink(nodeId, selectedIndex);
      selectHotspot(-1, nodeId);
      pendingHotspotSelection = null;
      persistHotspots(model.nodes);
      tour.updateNode({ id: nodeId, links: viewerSafeLinks(model, nodeId) });
      render();
      note("حُذفت نقطة الانتقال فقط.");
    }
    setTimeout(() => { destructiveActionPending = false; }, 250);
  }

  els.duplicateHotspot.addEventListener("click", duplicateSelectedHotspot);
  els.deleteHotspot.addEventListener("click", deleteSelectedHotspot);

  function changeSelectedDestination(targetNodeId) {
    const sourceNodeId = currentNodeId();
    if (!sourceNodeId) return;
    const targetNode = model.getNode(targetNodeId);
    if (targetNodeId === sourceNodeId) {
      note("لا يمكن اختيار المشهد المصدر وجهةً لنفسه.");
      return;
    }
    const imageError = sceneImageError(targetNode);
    if (imageError) {
      note(imageError);
      return;
    }
    const link = model.listLinks(sourceNodeId)[selectedIndex];
    const previousTargetId = link?.nodeId;
    const updated = model.setLinkTarget(sourceNodeId, selectedIndex, targetNodeId);
    if (!updated) return;
    try {
      tour.updateNode({ id: sourceNodeId, links: viewerSafeLinks(model, sourceNodeId) });
    } catch (error) {
      /* PSV 5 يمنع الروابط الذاتية في مصدر البيانات. لا نترك الموديل في
       * حالة لا يستطيع العارض تمثيلها حتى لو أكد المستخدم المحاولة. */
      model.setLinkTarget(sourceNodeId, selectedIndex, previousTargetId);
      render();
      note("تعذّر تطبيق هذه الوجهة؛ أعيدت الوجهة السابقة.");
      return;
    }
    persistHotspots(model.nodes);
    render();
    note(`تم تغيير الوجهة إلى ${model.getNode(targetNodeId).name}.`);
  }

  els.scenes.addEventListener("click", (event) => {
    const button = event.target.closest("[data-scene-id]");
    if (!button || button.getAttribute("aria-disabled") === "true") return;
    changeSelectedDestination(button.dataset.sceneId);
  });
  els.destinationSelect.addEventListener("change", () => {
    if (els.destinationSelect.value) changeSelectedDestination(els.destinationSelect.value);
  });

  els.centerBtn.addEventListener("click", () => {
    const p = viewer.getPosition();
    place(p.yaw, p.pitch);
  });

  els.goto.addEventListener("click", () => {
    const link = model.listLinks(currentNodeId())[selectedIndex];
    if (link) nav.go(link.nodeId, link);
  });

  /* --- ضبط اتجاه الوصول: انتقل للهدف، وجّه الكاميرا، ثم احفظ --- */
  els.destSet.addEventListener("click", () => {
    const sourceNodeId = currentNodeId();
    const link = model.listLinks(sourceNodeId)[selectedIndex];
    if (!link) return;
    editorTabs.activate("edit");
    capturing = { sourceNodeId, linkIndex: selectedIndex, targetNodeId: link.nodeId };
    endDestinationSectionWorkflow?.();
    endDestinationSectionWorkflow = accordion.beginRequiredOpen("destination");
    nav.go(link.nodeId, link);
    note("وجّه الكاميرا ثم اضغط «احفظ اتجاه الوصول».");
  });

  els.destClear.addEventListener("click", () => {
    const t = capturing
      ? { id: capturing.sourceNodeId, i: capturing.linkIndex }
      : { id: currentNodeId(), i: selectedIndex };
    model.clearDestinationView(t.id, t.i);
    persistHotspots(model.nodes);
    render();
    note("أُلغي اتجاه الوصول — سيعود لسلوك PSV الافتراضي.");
  });

  $("dest-save").addEventListener("click", () => {
    if (!capturing) return;
    const p = viewer.getPosition();
    const zoom = viewer.getZoomLevel();
    if (![p.yaw, p.pitch, zoom].every(Number.isFinite) || zoom < 0 || zoom > 100 ||
        p.pitch < -Math.PI / 2 || p.pitch > Math.PI / 2) {
      note("تعذّر حفظ اتجاه وجهة غير صالح.");
      return;
    }
    model.setDestinationView(capturing.sourceNodeId, capturing.linkIndex, {
      yaw: p.yaw,
      pitch: p.pitch,
      zoom: Math.round(zoom * 100) / 100,
    });
    persistHotspots(model.nodes);
    const src = capturing.sourceNodeId;
    capturing = null;
    endDestinationSectionWorkflow?.();
    endDestinationSectionWorkflow = null;
    nav.go(src); // ارجع للمشهد المصدر لرؤية النتيجة
    render();
    copy(model.serializeNode(src), "حُفظ اتجاه الوصول ونُسخت القيم.");
  });

  $("dest-cancel").addEventListener("click", () => {
    const src = capturing?.sourceNodeId;
    capturing = null;
    endDestinationSectionWorkflow?.();
    endDestinationSectionWorkflow = null;
    if (src) nav.go(src);
    render();
  });

  $("copy-node").addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (nodeId) copy(model.serializeNode(nodeId), "تم نسخ روابط المشهد.");
  });

  $("copy-all").addEventListener("click", () =>
    copy(model.serializeAll(), "تم نسخ الجولة كاملة.")
  );

  viewer.container.addEventListener("mousemove", (e) => {
    const r = viewer.container.getBoundingClientRect();
    try {
      const pos = viewer.dataHelper.viewerCoordsToSphericalCoords({
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      });
      els.cursor.textContent = `الانحراف ${norm360(toDeg(pos.yaw))}° · الميل ${toDeg(pos.pitch)}°`;
    } catch {
      els.cursor.textContent = "—";
    }
  });

  const updateCenter = () => {
    const p = viewer.getPosition();
    els.center.textContent = `الانحراف ${norm360(toDeg(p.yaw))}° · الميل ${toDeg(p.pitch)}°`;
  };
  let enforcingPitch = false;
  viewer.addEventListener("position-updated", () => {
    updateCenter();
    updateThumbnailPreview();
    if (enforcingPitch) return;
    const settings = model.getSceneSettings(currentNodeId());
    if (!settings.pitchLimit.enabled) return;
    const up = (settings.pitchLimit.up * Math.PI) / 180;
    const down = (settings.pitchLimit.down * Math.PI) / 180;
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
    updateThumbnailPreview();
    if (enforcingZoom) return;
    const { zoom } = model.getSceneSettings(currentNodeId());
    const current = viewer.getZoomLevel();
    const clamped = Math.min(zoom.max, Math.max(zoom.min, current));
    if (Math.abs(clamped - current) > 0.01) {
      enforcingZoom = true;
      viewer.zoom(clamped);
      enforcingZoom = false;
    }
  });

  viewer.addEventListener("dblclick", ({ data }) => {
    if (!previewing) place(data.yaw, data.pitch);
  });

  viewer.addEventListener("click", async ({ data }) => {
    const target = colorPicking;
    if (!target) return;
    setColorPicking(null);
    try {
      const color = await samplePanoramaColor(data);
      if (!color) throw new Error("لا توجد إحداثيات صورة عند هذه النقطة");
      if (target === "global") {
        model.setGlobalNadir({ mode: "solid", color });
      } else {
        const nodeId = currentNodeId();
        const global = model.getGlobalNadir();
        if (!model.getSceneNadir(nodeId)) {
          model.setSceneNadir(nodeId, {
            diameter: global.diameter,
            mode: "solid",
            color,
            blurStrength: global.blurStrength ?? 12,
            feather: global.feather ?? 8,
          });
        } else {
          model.setSceneNadir(nodeId, { mode: "solid", color });
        }
      }
      saveNadirSettings(`تم اختيار اللون ${color} من بكسل البانوراما.`);
    } catch (error) {
      note(`تعذّر اختيار اللون: ${error.message}`);
    }
  });

  tour.addEventListener("node-changed", () => {
    cancelHotspotSceneDrag();
    deletePending = null;
    const nodeId = currentNodeId();
    if (pendingHotspotSelection?.nodeId === nodeId) {
      selectHotspot(pendingHotspotSelection.index, nodeId);
    } else if (nodeId !== selectedNodeId) {
      pendingHotspotSelection = null;
      selectHotspot(-1, nodeId);
    }
    selectedNodeId = nodeId;
    applySceneSettings(nodeId);
    render();
  });

  viewer.addEventListener("ready", () => {
    render();
    updateCenter();
  });

  /* يطبّق العرض المحفوظ مرة واحدة فقط على المشهد الأول في تحميل الصفحة.
   * الانتقالات اللاحقة تبقى بالكامل تحت سلطة destinationView. */
  let firstViewApplied = false;
  const applyFirstLoadedView = () => {
    if (firstViewApplied) return;
    firstViewApplied = true;
    const firstNodeId = model.nodes[0]?.id;
    if (currentNodeId() === firstNodeId) {
      applySceneSettings(firstNodeId, { useInitialZoom: !model.getInitialView(firstNodeId) });
      applyInitialView(firstNodeId);
    }
  };
  if (viewer.state.ready) {
    queueMicrotask(applyFirstLoadedView);
  } else {
    viewer.addEventListener("ready", applyFirstLoadedView, { once: true });
  }

  render();
  refreshManagedImages("اكتمل فحص مجلد الصور.");

  return { note, render, setPreviewMode };
}

/* ---------------------------------------------------------------------------
 * نقطة الدخول
 * ------------------------------------------------------------------------- */
export async function initArrowEditor({
  viewer,
  tour,
  nodes,
  tourSettings,
  nadirCover,
  sceneFilmstrip,
  publishedConfig,
}) {
  loadStyles();
  // The server draft is authoritative on the local editor. Falling back to
  // browser storage preserves offline recovery without allowing an older
  // browser-local copy to overwrite a newer server draft on page load.
  const serverDraft = await loadServerDraftConfiguration();
  const canonicalDraft = serverDraft || loadDraftConfiguration();
  const draftSource = serverDraft ? "server" : canonicalDraft ? "browser" : "none";
  if (canonicalDraft) {
    applyDraftConfiguration(canonicalDraft, nodes, tourSettings);
  } else {
    /* ترحيل تلقائي للمسودات القديمة المجزأة. أول render يحفظها بعد ذلك
     * في DRAFT_CONFIG_KEY كإعداد كامل واحد. */
    loadInitialViews(nodes);
    loadHotspots(nodes);
    loadSceneSettings(nodes);
    loadNadirSettings(nodes, tourSettings);
    loadFilmstripSettings(nodes, tourSettings);
  }

  const model = createTourModel(nodes, tourSettings, publishedConfig);

  // مرجع مؤجّل حتى تُنشأ اللوحة، لأن الحارس يحتاج note() منها.
  let panel = null;
  const nav = createNavigationGuard(viewer, tour, () =>
    panel?.note('التنقل معطّل هنا — استخدم زر "انتقل لهذا المشهد".')
  );

  panel = createPanel({
    viewer,
    tour,
    model,
    nav,
    nadirCover,
    sceneFilmstrip,
    publishedConfig,
    draftSource,
  });
  nadirCover.update();
  sceneFilmstrip.update({ immediate: true });

  const restorePersistedHotspots = () => {
    tour.setNodes(viewerSafeNodes(model), tour.getCurrentNode()?.id || model.nodes[0]?.id);
    panel.render();
  };
  if (viewer.state.ready) {
    queueMicrotask(restorePersistedHotspots);
  } else {
    viewer.addEventListener("ready", restorePersistedHotspots, { once: true });
  }

  const api = { model, panel, nav, viewer, tour };

  // متاح في وضع التحرير فقط — مفيد للفحص من console وللبناء عليه لاحقًا:
  //   psv.rotate({ yaw: "325deg", pitch: "-12deg" })
  //   arrowEditor.model.addLink("scene-1", "scene-2", { yaw: "0deg", pitch: "0deg" })
  //   arrowEditor.panel.render()
  window.psv = viewer;
  window.tour = tour;
  window.NODES = nodes;
  window.arrowEditor = api;

  return api;
}
