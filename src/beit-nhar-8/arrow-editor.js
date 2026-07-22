import {
  analyzeTourConfiguration,
  cloneTourConfiguration,
  HOTSPOT_ANGLE_MAX,
  TOUR_CONFIG_VERSION,
  validateTourConfiguration,
} from "./tour-config.js";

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
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const clampHotspotAngle = (value) => {
  const angle = Number(value);
  return Number.isFinite(angle) ? Math.min(HOTSPOT_ANGLE_MAX, Math.max(0, angle)) : 0;
};

function loadDraftConfiguration() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_CONFIG_KEY) || "null");
    if (!draft) return null;
    return validateTourConfiguration(draft).valid ? draft : null;
  } catch {
    return null;
  }
}

function persistDraftConfiguration(config) {
  try {
    localStorage.setItem(DRAFT_CONFIG_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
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
            `        position: { yaw: "${l.position.yaw}", pitch: "${l.position.pitch}" },\n` +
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

function createPanel({
  viewer,
  tour,
  model,
  nav,
  nadirCover,
  sceneFilmstrip,
  publishedConfig,
}) {
  let selectedIndex = 0;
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
    <div class="ae-head">
      <b>وضع تحديد الأسهم</b>
      <div class="ae-head-actions">
        <button type="button" data-ae="undo" disabled>تراجع</button>
        <button type="button" data-ae="redo" disabled>إعادة</button>
        <button type="button" data-ae="preview">معاينة المسودة كزائر</button>
        <button type="button" class="ae-min" title="طيّ">–</button>
      </div>
    </div>
    <div class="ae-body">
      <div class="ae-publish-box">
        <div class="ae-draft-state" data-ae="draft-state">جارٍ فحص المسودة…</div>
        <div class="ae-save-row">
          <span class="ae-save-status" data-ae="save-status" data-state="unsaved">تغييرات غير محفوظة</span>
          <button type="button" data-ae="save-retry" hidden>إعادة المحاولة</button>
        </div>
        <div class="ae-actions">
          <button type="button" data-ae="validate-tour">Validate tour</button>
          <button type="button" class="ae-publish-button" data-ae="publish">نشر التغييرات</button>
          <button type="button" data-ae="restore-published">استعادة آخر تغيير</button>
        </div>
        <p class="ae-hint" data-ae="publish-help"></p>
        <p class="ae-publish-status" data-ae="publish-status" role="status"></p>
      </div>
      <div class="ae-sep">فحص ترابط الجولة</div>
      <div class="ae-validation-summary" data-ae="validation-summary"></div>
      <div class="ae-validation-results" data-ae="validation-results"></div>
      <div class="ae-connectivity-panels" data-ae="connectivity-panels"></div>

      <div class="ae-sep">خريطة علاقات المشاهد</div>
      <div class="ae-relationship-map" data-ae="relationship-map" role="region" aria-label="خريطة علاقات المشاهد"></div>
      <p class="ae-hint">انقر نقرًا مزدوجًا داخل الصورة لنقل السهم المحدد إلى ذلك المكان.</p>
      <div class="ae-row"><span>المشهد الحالي</span><b data-ae="node">—</b></div>
      <div class="ae-row"><span>المؤشر</span><b data-ae="cursor">—</b></div>
      <div class="ae-row"><span>مركز الشاشة</span><b data-ae="center">—</b></div>
      <label class="ae-row ae-sel">
        <span>السهم</span>
        <select data-ae="link"></select>
      </label>
      <div class="ae-hotspot-list" data-ae="hotspots" role="group" aria-label="نقاط المشهد الحالي"></div>
      <div class="ae-actions ae-hotspot-actions">
        <button type="button" data-ae="add-hotspot">إضافة نقطة انتقال</button>
        <button type="button" data-ae="duplicate-hotspot">Duplicate hotspot</button>
        <button type="button" data-ae="delete-hotspot">Delete hotspot</button>
      </div>
      <div class="ae-route">
        <div class="ae-row"><span>المشهد المصدر</span><b data-ae="source">—</b></div>
        <div class="ae-row"><span>الوجهة المحددة</span><b data-ae="target">—</b></div>
        <div class="ae-scenes" data-ae="scenes" role="group" aria-label="اختر مشهد الوجهة"></div>
      </div>
      <div class="ae-actions">
        <button type="button" data-ae="center-btn">ضع السهم في مركز الشاشة</button>
        <button type="button" data-ae="goto">انتقل لهذا المشهد</button>
      </div>

      <div class="ae-sep">مقارنة شكل نقطة الانتقال</div>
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

      <div class="ae-sep">اتجاه الوصول للمشهد الهدف</div>
      <div class="ae-row"><span>محفوظ</span><b data-ae="dest">— (سلوك PSV الافتراضي)</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="dest-set">Set destination view</button>
        <button type="button" data-ae="dest-clear">مسح</button>
      </div>
      <div class="ae-capture" data-ae="capture" hidden>
        <p>وجّه الكاميرا كما تريد أن يراها الزائر عند وصوله، ثم احفظ.</p>
        <div class="ae-actions">
          <button type="button" data-ae="dest-save">Save view</button>
          <button type="button" data-ae="dest-cancel">Cancel</button>
        </div>
      </div>

      <div class="ae-sep">العرض الابتدائي للمشهد</div>
      <div class="ae-row"><span>المحفوظ</span><b data-ae="initial-view">—</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="initial-set">Set initial scene view</button>
        <button type="button" data-ae="initial-preview">معاينة</button>
        <button type="button" data-ae="initial-reset">إعادة ضبط</button>
      </div>
      <div class="ae-capture" data-ae="initial-capture" hidden>
        <p>دوّر المشهد واضبط التقريب. لن يتغير العرض إلا بعد الحفظ.</p>
        <div class="ae-actions"><button type="button" data-ae="initial-save">Save</button><button type="button" data-ae="initial-cancel">Cancel</button></div>
      </div>

      <div class="ae-sep">صورة شريط المشاهد</div>
      <div class="ae-row"><span>اتجاه الصورة</span><b data-ae="thumbnail-view">— (السلوك الحالي)</b></div>
      <button type="button" data-ae="thumbnail-set">Set filmstrip thumbnail</button>
      <div class="ae-thumbnail-capture" data-ae="thumbnail-capture" hidden>
        <canvas data-ae="thumbnail-preview" width="320" height="160" aria-label="معاينة قص الصورة المصغرة"></canvas>
        <p data-ae="thumbnail-status" role="status">دوّر المشهد واضبط التقريب ثم احفظ.</p>
        <div class="ae-actions"><button type="button" data-ae="thumbnail-save">Save</button><button type="button" data-ae="thumbnail-cancel">Cancel</button></div>
      </div>

      <div class="ae-sep">شريط صور المشاهد</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="filmstrip-enabled"><span>إظهار الشريط للزائر</span></label>
        <p class="ae-hint">رتّب المشاهد كما ستظهر من اليسار إلى اليمين.</p>
        <div class="ae-filmstrip-order" data-ae="filmstrip-order" role="list"></div>
      </div>

      <div class="ae-sep">تسمية المشاهد للزائر</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="numbering-enabled"><span>استخدام أرقام متسلسلة</span></label>
        <label class="ae-row ae-sel"><span>العرض</span><select data-ae="numbering-prefix"><option value="none">رقم فقط</option><option value="scene">مع كلمة مشهد / Scene</option></select></label>
        <label class="ae-row ae-sel"><span>اللغة</span><select data-ae="numbering-language"><option value="auto">تلقائي</option><option value="ar">العربية</option><option value="en">English</option></select></label>
        <p class="ae-hint" data-ae="numbering-preview"></p>
      </div>

      <div class="ae-sep">بلاطات البانوراما</div>
      <div class="ae-scene-control">
        <p class="ae-hint" data-ae="tile-status">جارٍ فحص البلاطات…</p>
        <div class="ae-actions"><button type="button" data-ae="tile-generate">Generate tiles</button><button type="button" data-ae="tile-delete">Delete generated tiles</button><button type="button" data-ae="tile-generate-all">Generate tiles for all</button></div>
        <details><summary>Inspect tile information</summary><pre data-ae="tile-info">—</pre></details>
      </div>

      <div class="ae-sep">إدارة صور المشاهد</div>
      <div class="ae-scene-control ae-image-manager" data-ae="image-manager">
        <div class="ae-actions">
          <button type="button" data-ae="image-upload">إضافة صور</button>
          <button type="button" data-ae="image-refresh">تحديث الصور</button>
          <button type="button" data-ae="image-add-scenes">إضافة كمشاهد</button>
        </div>
        <input type="file" data-ae="image-file-input" accept="image/jpeg,image/png,image/webp" multiple hidden>
        <p class="ae-hint" data-ae="image-help"></p>
        <p class="ae-image-status" data-ae="image-status" role="status"></p>
        <div class="ae-image-group"><b>الصور المستخدمة</b><div data-ae="images-used"></div></div>
        <div class="ae-image-group"><b>صور جديدة / غير مستخدمة</b><div data-ae="images-unused"></div></div>
        <div class="ae-image-group"><b>صور مفقودة أو تالفة</b><div data-ae="images-broken"></div></div>
      </div>

      <div class="ae-sep">إعدادات التكبير</div>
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

      <div class="ae-sep">حد الحركة الرأسية</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="pitch-enabled"><span>تفعيل الحد</span></label>
        <div class="ae-control-head"><span>أقصى زاوية للأعلى</span><output data-ae="pitch-up-out">90°</output></div>
        <div class="ae-step-slider">
          <button type="button" data-step="pitch-up:-1">−</button><input type="range" data-ae="pitch-up" min="0" max="90" step="1" value="90" aria-label="أقصى زاوية للأعلى"><button type="button" data-step="pitch-up:1">+</button>
        </div>
        <div class="ae-control-head"><span>أقصى زاوية للأسفل</span><output data-ae="pitch-down-out">90°</output></div>
        <div class="ae-step-slider">
          <button type="button" data-step="pitch-down:-1">−</button><input type="range" data-ae="pitch-down" min="0" max="90" step="1" value="90" aria-label="أقصى زاوية للأسفل"><button type="button" data-step="pitch-down:1">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="pitch-reset">إعادة ضبط حد الحركة</button></div>
      </div>

      <div class="ae-sep">تصحيح الاستواء</div>
      <div class="ae-scene-control">
        <div class="ae-control-head"><span>ميل رأسي</span><output data-ae="level-pitch-out">0°</output></div>
        <div class="ae-step-slider"><button type="button" data-step="level-pitch:-1" aria-label="تقليل الميل الرأسي">−</button><input type="range" data-ae="level-pitch" min="-30" max="30" step="0.5" value="0" aria-label="تصحيح الميل الرأسي"><button type="button" data-step="level-pitch:1" aria-label="زيادة الميل الرأسي">+</button></div>
        <div class="ae-control-head"><span>الدوران</span><output data-ae="level-roll-out">0°</output></div>
        <div class="ae-step-slider"><button type="button" data-step="level-roll:-1" aria-label="تقليل الدوران">−</button><input type="range" data-ae="level-roll" min="-30" max="30" step="0.5" value="0" aria-label="تصحيح الدوران"><button type="button" data-step="level-roll:1" aria-label="زيادة الدوران">+</button></div>
        <div class="ae-actions"><button type="button" data-ae="level-reset">إعادة ضبط الاستواء</button></div>
      </div>

      <div data-ae="vertical-section" hidden>
        <div class="ae-sep">المحاذاة الرأسية</div>
        <div class="ae-scene-control">
          <div class="ae-control-head"><span>موضع البانوراما الجزئية</span><output data-ae="vertical-out">0°</output></div>
          <div class="ae-step-slider"><button type="button" data-step="vertical-align:-1" aria-label="خفض المحاذاة الرأسية">−</button><input type="range" data-ae="vertical-align" min="-90" max="90" step="1" value="0" aria-label="المحاذاة الرأسية"><button type="button" data-step="vertical-align:1" aria-label="رفع المحاذاة الرأسية">+</button></div>
          <div class="ae-actions"><button type="button" data-ae="vertical-reset">إعادة ضبط المحاذاة</button></div>
        </div>
      </div>

      <div class="ae-sep">غطاء قاع البانوراما</div>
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
          <div class="ae-control-head"><span>قوة التمويه</span><output data-ae="nadir-global-blur-out">12px</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-global-blur-strength:-1">−</button><input type="range" data-ae="nadir-global-blur-strength" min="0" max="30" step="1" value="12" dir="ltr" aria-label="قوة التمويه العالمية"><button type="button" data-step="nadir-global-blur-strength:1">+</button></div>
          <div class="ae-control-head"><span>تنعيم الحافة</span><output data-ae="nadir-global-feather-out">8%</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-global-feather:-1">−</button><input type="range" data-ae="nadir-global-feather" min="0" max="40" step="1" value="8" dir="ltr" aria-label="تنعيم الحافة العالمي"><button type="button" data-step="nadir-global-feather:1">+</button></div>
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
            <div class="ae-control-head"><span>قوة التمويه</span><output data-ae="nadir-scene-blur-out">12px</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-scene-blur-strength:-1">−</button><input type="range" data-ae="nadir-scene-blur-strength" min="0" max="30" step="1" value="12" dir="ltr" aria-label="قوة تمويه المشهد"><button type="button" data-step="nadir-scene-blur-strength:1">+</button></div>
            <div class="ae-control-head"><span>تنعيم الحافة</span><output data-ae="nadir-scene-feather-out">8%</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-scene-feather:-1">−</button><input type="range" data-ae="nadir-scene-feather" min="0" max="40" step="1" value="8" dir="ltr" aria-label="تنعيم حافة المشهد"><button type="button" data-step="nadir-scene-feather:1">+</button></div>
          </div>
        </div>
        <p class="ae-hint" data-ae="nadir-pick-status">اختيار اللون يقرأ بكسل الصورة الأصلية عند نقطة النقر.</p>
      </div>

      <pre data-ae="out">—</pre>
      <div class="ae-actions">
        <button type="button" data-ae="copy-node">نسخ روابط المشهد الحالي</button>
        <button type="button" data-ae="copy-all">نسخ الإعداد الكامل (JSON)</button>
      </div>

      <p class="ae-note" data-ae="note"></p>
    </div>`;
  document.body.appendChild(panel);
  document.body.classList.add("ae-on");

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

  const $ = (name) => panel.querySelector(`[data-ae="${name}"]`);
  const els = {
    node: $("node"),
    cursor: $("cursor"),
    center: $("center"),
    link: $("link"),
    hotspots: $("hotspots"),
    out: $("out"),
    note: $("note"),
    draftState: $("draft-state"),
    validateTour: $("validate-tour"),
    validationSummary: $("validation-summary"),
    validationResults: $("validation-results"),
    connectivityPanels: $("connectivity-panels"),
    relationshipMap: $("relationship-map"),
    undo: $("undo"),
    redo: $("redo"),
    saveStatus: $("save-status"),
    saveRetry: $("save-retry"),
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
    imageManager: $("image-manager"),
    imageUpload: $("image-upload"),
    imageRefresh: $("image-refresh"),
    imageAddScenes: $("image-add-scenes"),
    imageFileInput: $("image-file-input"),
    imageHelp: $("image-help"),
    imageStatus: $("image-status"),
    imagesUsed: $("images-used"),
    imagesUnused: $("images-unused"),
    imagesBroken: $("images-broken"),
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

  const currentNodeId = () => tour.getCurrentNode()?.id ?? model.nodes[0]?.id ?? null;
  const localPublishingAvailable = ["localhost", "127.0.0.1", "0.0.0.0", "::1"]
    .includes(location.hostname);
  els.publish.disabled = !localPublishingAvailable;
  els.publishHelp.textContent = localPublishingAvailable
    ? "النشر المحلي يحدّث ملف الإعداد القابل للنشر ثم يعيد بناء الموقع."
    : "النشر معطّل على الموقع المنشور. افتح المحرر عبر npm run dev لنشر التغييرات.";

  /* حالة التقاط اتجاه الوصول:
   * { sourceNodeId, linkIndex, targetNodeId } أثناء وجود المستخدم في المشهد الهدف. */
  let capturing = null;
  let deletePending = null;
  let colorPicking = null;
  let hotspotSceneDrag = null;
  let selectedNodeId = currentNodeId();
  let pendingHotspotSelection = null;
  let suppressViewerClickUntil = 0;
  let draggedHotspot = null;
  let draftSaveTimer = null;
  let draftSaveSequence = 0;
  let lastQueuedDraft = "";
  let failedDraft = null;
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
  let thumbnailPreviewFrame = null;
  const thumbnailRevisions = new Map();
  const tileStates = new Map();
  const processingTiles = new Set();
  let bulkTiles = false;
  let bulkAppearanceBusy = false;
  let bulkAppearanceUntil = 0;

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

  const issueButton = (item) => {
    const scene = model.getNode(item.sceneId);
    const link = item.hotspotIndex != null ? model.listLinks(item.sceneId)[item.hotspotIndex] : null;
    const hotspotName = link?.data?.hotspotLabel || link?.data?.hotspotId ||
      (item.hotspotIndex != null ? `نقطة ${item.hotspotIndex + 1}` : "");
    return `<button type="button" class="ae-validation-item" data-issue-scene="${escapeHtml(item.sceneId || "")}"` +
      `${item.hotspotIndex != null ? ` data-issue-hotspot="${item.hotspotIndex}"` : ""}>` +
      `<b>${escapeHtml(scene?.name || item.sceneId || "الجولة")}${scene?.id ? ` <small>(${escapeHtml(scene.id)})</small>` : ""}</b>` +
      `${hotspotName ? `<span>${escapeHtml(hotspotName)}</span>` : ""}<small>${escapeHtml(item.message)}</small></button>`;
  };

  function renderRelationshipMap(analysis) {
    const previousLeft = els.relationshipMap.scrollLeft;
    const previousTop = els.relationshipMap.scrollTop;
    const scenes = model.nodes;
    const columns = Math.max(1, Math.ceil(Math.sqrt(scenes.length)));
    const cellWidth = 190;
    const cellHeight = 120;
    const width = Math.max(440, columns * cellWidth + 60);
    const rows = Math.ceil(scenes.length / columns);
    const height = Math.max(250, rows * cellHeight + 70);
    const positions = new Map(scenes.map((scene, index) => [scene.id, {
      x: 40 + (index % columns) * cellWidth,
      y: 35 + Math.floor(index / columns) * cellHeight,
    }]));
    const unreachable = new Set(analysis.connectivity.unreachable);
    const deadEnds = new Set(analysis.connectivity.deadEnds);
    const current = currentNodeId();
    const edges = analysis.connectivity.edges.map((edge) => {
      const source = positions.get(edge.sourceId);
      const target = positions.get(edge.targetId);
      if (!source) return "";
      const x1 = source.x + 70, y1 = source.y + 28;
      const x2 = target ? target.x + 70 : source.x + 145;
      const y2 = target ? target.y + 28 : source.y - 15;
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 - 24;
      return `<path class="ae-map-edge${edge.broken ? " is-broken" : ""}" d="M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}"
        fill="none" marker-end="url(#ae-map-arrow)" tabindex="0" role="button"
        aria-label="${escapeHtml(edge.sourceId)} إلى ${escapeHtml(edge.targetId || "وجهة مفقودة")}" data-map-source="${escapeHtml(edge.sourceId)}" data-map-hotspot="${edge.hotspotIndex}">
        <title>${escapeHtml(edge.sourceId)} → ${escapeHtml(edge.targetId || "مفقود")}</title></path>`;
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
      return `<g class="${classes}" data-map-scene="${escapeHtml(scene.id)}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="افتح ${escapeHtml(scene.name)}">
        <rect width="140" height="56" rx="10"></rect>
        <text x="70" y="23" text-anchor="middle">${escapeHtml(scene.name.slice(0, 22))}</text>
        <text class="ae-map-id" x="70" y="42" text-anchor="middle">${escapeHtml(scene.id)}</text>
      </g>`;
    }).join("");
    els.relationshipMap.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-label="${scenes.length} مشاهد و${analysis.connectivity.edges.length} روابط">
      <defs><marker id="ae-map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"></path></marker></defs>
      ${edges}${nodesMarkup}</svg>`;
    els.relationshipMap.scrollLeft = previousLeft;
    els.relationshipMap.scrollTop = previousTop;
  }

  function renderTourAnalysis() {
    currentAnalysis = analyzeTourConfiguration(model.toConfiguration(), {
      assets: managedImages,
      thumbnailUrls: managedThumbnailUrls,
    });
    const { summary, connectivity, results } = currentAnalysis;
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
    renderRelationshipMap(currentAnalysis);
    return currentAnalysis;
  }

  function openAnalysisLocation(sceneId, hotspotIndex = null) {
    if (!model.getNode(sceneId)) return;
    selectedIndex = hotspotIndex != null && model.listLinks(sceneId)[hotspotIndex] ? hotspotIndex : -1;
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
    els.saveRetry.hidden = state !== "failed";
  }

  async function saveDraftToServer(draft, serialized, sequence) {
    setSaveStatus("saving", "جارٍ الحفظ…");
    try {
      const response = await fetch("/__beit-nhar-8/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: serialized,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
      if (sequence !== draftSaveSequence) return;
      failedDraft = null;
      setSaveStatus("saved", "تم الحفظ");
    } catch (error) {
      if (sequence !== draftSaveSequence) return;
      failedDraft = { draft, serialized };
      setSaveStatus("failed", `فشل الحفظ: ${error.message}`);
    }
  }

  function scheduleDraftSave(draft) {
    const serialized = JSON.stringify(draft);
    if (serialized === lastQueuedDraft && !failedDraft) return;
    lastQueuedDraft = serialized;
    failedDraft = null;
    const sequence = ++draftSaveSequence;
    clearTimeout(draftSaveTimer);
    setSaveStatus("unsaved", "تغييرات غير محفوظة");
    if (!localPublishingAvailable) return;
    draftSaveTimer = setTimeout(() => saveDraftToServer(draft, serialized, sequence), 300);
  }

  function updateDraftState() {
    const draft = model.toConfiguration();
    observeHistory(draft);
    const validation = validateTourConfiguration(draft);
    const saved = persistDraftConfiguration(draft);
    if (validation.valid && saved) {
      scheduleDraftSave(draft);
    } else {
      clearTimeout(draftSaveTimer);
      draftSaveSequence += 1;
      setSaveStatus("failed", validation.valid ? "فشل حفظ المسودة محليًا" : "تغييرات غير صالحة غير محفوظة");
    }
    const dirty = JSON.stringify(draft) !== JSON.stringify(lastPublishedConfiguration);
    els.draftState.textContent = validation.valid
      ? dirty
        ? saved
          ? "● مسودة محفوظة — توجد تغييرات غير منشورة"
          : "● تغييرات غير منشورة — تعذّر حفظ المسودة محليًا"
        : "✓ المسودة مطابقة لآخر نسخة منشورة"
      : `⚠ المسودة غير صالحة للنشر (${validation.errors.length})`;
    els.draftState.title = validation.valid ? "" : validation.errors.join("\n");
    els.draftState.dataset.state = validation.valid ? (dirty ? "dirty" : "published") : "invalid";
    previewBadge.textContent = dirty
      ? "معاينة المسودة — غير منشورة"
      : "معاينة المسودة — مطابقة للمنشور";
    return { draft, validation, dirty };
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
    selectedIndex = entry.selectedIndex >= 0 && entry.selectedIndex < links.length
      ? entry.selectedIndex
      : -1;
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    tour.setNodes(model.nodes, sceneId);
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

  function render() {
    const nodeId = currentNodeId();
    const links = nodeId ? model.listLinks(nodeId) : [];

    if (selectedIndex >= links.length) selectedIndex = 0;

    els.node.textContent = nodeId ?? "—";
    els.out.textContent = nodeId ? model.serializeNode(nodeId) : "—";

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
    els.centerBtn.disabled = !hasSelection;
    els.goto.disabled = !hasSelection;
    els.deleteHotspot.disabled = !hasSelection;
    els.deleteHotspot.textContent = "Delete hotspot";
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
    els.scenes.innerHTML = model.nodes
      .map((scene) => {
        const active = scene.id === selectedLink?.nodeId;
        const self = scene.id === nodeId;
        return `
          <button type="button" class="ae-scene${active ? " is-active" : ""}${self ? " is-self" : ""}"
            data-scene-id="${scene.id}" data-hotspot-drag-scene="${scene.id}" draggable="true"
            aria-pressed="${active}" aria-disabled="${!hasSelection}">
            <img src="${scene.panorama}" alt="" loading="lazy">
            <span><b>${scene.name}</b><small>${scene.id}${self ? " · المشهد الحالي" : ""}</small></span>
          </button>`;
      })
      .join("");

    const initialView = nodeId ? model.getInitialView(nodeId) : null;
    els.initialView.textContent = initialView
      ? `yaw ${initialView.yaw} · pitch ${initialView.pitch} · zoom ${initialView.zoom}%`
      : "— (غير محدد)";
    els.initialPreview.disabled = !initialView;
    els.initialReset.disabled = !initialView;
    els.initialCapture.hidden = sceneViewCapture?.nodeId !== nodeId;
    const thumbnailView = sourceNode?.thumbnailView;
    els.thumbnailView.textContent = thumbnailView
      ? `yaw ${norm360(toDeg(thumbnailView.yaw))}° · pitch ${toDeg(thumbnailView.pitch)}° · zoom ${thumbnailView.zoom}%`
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
    els.tileStatus.textContent = processingTiles.has(nodeId) ? "Processing" : ({ ready: "Tiles ready", missing: "Tiles missing", outdated: "Tiles outdated", incomplete: "Tile files incomplete", "original-invalid": "Original panorama invalid", "original-missing": "Original panorama missing", failed: "Processing failed" }[tileState?.status] || "Tiles missing");
    els.tileInfo.textContent = tileState?.manifest ? JSON.stringify(tileState.manifest, null, 2) : (tileState?.error || "—");
    els.tileGenerate.textContent = tileState?.manifest ? "Regenerate tiles" : "Generate tiles";
    els.tileGenerate.disabled = processingTiles.has(nodeId) || bulkTiles || !localPublishingAvailable;
    els.tileDelete.disabled = processingTiles.has(nodeId) || bulkTiles || !tileState?.manifest || !localPublishingAvailable;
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
        ? `yaw ${v.yaw} · pitch ${v.pitch} · zoom ${v.zoom ?? "افتراضي"}`
        : "— (سلوك PSV الافتراضي)";
      els.destSet.disabled = !hasSelection;
      els.destClear.disabled = !v;
    }

    syncRenderedHotspots();
    renderImageManager();
    renderTourAnalysis();
    updateDraftState();
  }

  /** نقل السهم المحدد إلى إحداثيات معيّنة وتطبيقها فورًا على العارض. */
  function place(yawRad, pitchRad) {
    const nodeId = currentNodeId();
    if (!nodeId) return;

    const updated = model.setLinkPosition(nodeId, selectedIndex, {
      yaw: `${norm360(toDeg(yawRad))}deg`,
      pitch: `${toDeg(pitchRad)}deg`,
    });
    if (!updated) {
      note("لا يوجد سهم محدد في هذا المشهد.");
      return;
    }

    // إعادة رسم الأسهم بدون إعادة تحميل البانوراما
    tour.updateNode({ id: nodeId, links: model.listLinks(nodeId) });
    persistHotspots(model.nodes);

    render();
    copy(model.serializeNode(nodeId), "تم نقل السهم ونسخ القيم.");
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
    tour.updateNode({ id: sourceNodeId, links: model.listLinks(sourceNodeId) });
    // تحديث العقدة قد يطلق node-changed للمشهد نفسه؛ أعد اختيار النقطة الجديدة بعده.
    selectedIndex = newIndex;
    render();
    requestAnimationFrame(() => {
      if (currentNodeId() !== sourceNodeId || !model.listLinks(sourceNodeId)[newIndex]) return;
      selectedIndex = newIndex;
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
    hotspotSceneDrag = null;
    hotspotDropPreview.hidden = true;
    viewer.container.classList.remove("ae-hotspot-drop-target");
    document.body.classList.remove("ae-hotspot-scene-dragging");
  }

  panel.addEventListener("dragstart", (event) => {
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
    hotspotSceneDrag = { targetNodeId, completed: false, cancelled: false };
    event.dataTransfer.effectAllowed = "link";
    event.dataTransfer.setData("text/x-beit-nhar-8-scene", targetNodeId);
    event.dataTransfer.setData("text/plain", targetNodeId);
    document.body.classList.add("ae-hotspot-scene-dragging");
  });

  panel.addEventListener("dragend", () => cancelHotspotSceneDrag());

  viewer.container.addEventListener("dragover", (event) => {
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed) return;
    const position = viewerPositionAt(event.clientX, event.clientY);
    if (!position || drag.targetNodeId === currentNodeId()) {
      event.dataTransfer.dropEffect = "none";
      hotspotDropPreview.hidden = true;
      viewer.container.classList.remove("ae-hotspot-drop-target");
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "link";
    hotspotDropPreview.style.left = `${position.x}px`;
    hotspotDropPreview.style.top = `${position.y}px`;
    hotspotDropPreview.hidden = false;
    viewer.container.classList.add("ae-hotspot-drop-target");
  });

  viewer.container.addEventListener("dragleave", (event) => {
    if (event.relatedTarget && viewer.container.contains(event.relatedTarget)) return;
    hotspotDropPreview.hidden = true;
    viewer.container.classList.remove("ae-hotspot-drop-target");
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

  /* ---- الأحداث ---- */

  function setPreviewMode(value) {
    previewing = value;
    nav.setPreviewing(value);
    document.body.classList.toggle("ae-preview", value);
    previewExit.hidden = !value;
    previewBadge.hidden = !value;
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

  const analysisClick = (event) => {
    const item = event.target.closest("[data-issue-scene]");
    if (!item) return;
    openAnalysisLocation(item.dataset.issueScene, item.dataset.issueHotspot != null ? Number(item.dataset.issueHotspot) : null);
  };
  els.validationResults.addEventListener("click", analysisClick);
  els.connectivityPanels.addEventListener("click", analysisClick);
  els.relationshipMap.addEventListener("click", (event) => {
    const edge = event.target.closest("[data-map-source]");
    if (edge) {
      openAnalysisLocation(edge.dataset.mapSource, Number(edge.dataset.mapHotspot));
      return;
    }
    const scene = event.target.closest("[data-map-scene]");
    if (scene) openAnalysisLocation(scene.dataset.mapScene);
  });
  els.relationshipMap.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    const edge = event.target.closest("[data-map-source]");
    if (edge) {
      event.preventDefault();
      openAnalysisLocation(edge.dataset.mapSource, Number(edge.dataset.mapHotspot));
      return;
    }
    const scene = event.target.closest("[data-map-scene]");
    if (!scene) return;
    event.preventDefault();
    openAnalysisLocation(scene.dataset.mapScene);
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
      els.publish.disabled = !localPublishingAvailable;
    }
  });

  els.restorePublished.addEventListener("click", () => {
    if (!confirm("استبدال المسودة الحالية بآخر نسخة منشورة؟ لن يتغير الملف المنشور.")) return;
    if (!persistDraftConfiguration(lastPublishedConfiguration)) {
      setPublishStatus("تعذّر حفظ النسخة المنشورة كمسودة.", "error");
      return;
    }
    location.reload();
  });

  els.saveRetry.addEventListener("click", () => {
    if (!failedDraft) return;
    const retry = failedDraft;
    const sequence = ++draftSaveSequence;
    failedDraft = null;
    saveDraftToServer(retry.draft, retry.serialized, sequence);
  });

  document.addEventListener("keydown", (event) => {
    const modifier = event.metaKey || event.ctrlKey;
    const typing = event.target instanceof Element && !!event.target.closest("input, textarea, select, [contenteditable='true']");
    if (event.key === "Escape" && (sceneViewCapture || thumbnailCapture)) {
      event.preventDefault();
      const capture = thumbnailCapture || sceneViewCapture;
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
      model.setLinkPosition(drag.nodeId, drag.index, drag.originalPosition);
      drag.element.style.removeProperty("translate");
      drag.element.classList.remove("is-editor-dragging");
      tour.updateNode({ id: drag.nodeId, links: model.listLinks(drag.nodeId) });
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

  function applySelectedAppearance() {
    const nodeId = currentNodeId();
    if (!nodeId || !model.listLinks(nodeId)[selectedIndex]) return;
    model.setHotspotAppearance(nodeId, selectedIndex, {
      style: hotspotVariant,
      size: hotspotSize,
      ground: ringOnGround,
      orientation: hotspotOrientation,
      angle: hotspotAngle,
    });
    persistHotspots(model.nodes);
    syncRenderedHotspots();
    els.out.textContent = model.serializeNode(nodeId);
    els.size.value = String(hotspotSize);
    els.sizeOut.value = `${hotspotSize}px`;
    els.sizeMinus.disabled = hotspotSize <= 20;
    els.sizePlus.disabled = hotspotSize >= 90;
    els.angleMinus.disabled = hotspotAngle <= 0;
    els.anglePlus.disabled = hotspotAngle >= HOTSPOT_ANGLE_MAX;
    updateDraftState();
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
      model.setLinkPosition(drag.nodeId, drag.index, {
        yaw: `${norm360(toDeg(position.spherical.yaw))}deg`,
        pitch: `${toDeg(position.spherical.pitch)}deg`,
      });
      drag.element.style.translate = `${dx}px ${dy}px`;
      drag.element.classList.add("is-editor-dragging");
      els.cursor.textContent = `yaw ${norm360(toDeg(position.spherical.yaw))}°  ·  pitch ${toDeg(position.spherical.pitch)}°`;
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
      persistHotspots(model.nodes);
      tour.updateNode({ id: drag.nodeId, links: model.listLinks(drag.nodeId) });
      render();
      note("تم نقل نقطة الانتقال وحفظ موضعها.");
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  viewer.container.addEventListener("pointerup", finishHotspotDrag, true);
  viewer.container.addEventListener("pointercancel", (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    draggedHotspot = null;
    model.setLinkPosition(drag.nodeId, drag.index, drag.originalPosition);
    drag.element.style.removeProperty("translate");
    drag.element.classList.remove("is-editor-dragging");
    tour.updateNode({ id: drag.nodeId, links: model.listLinks(drag.nodeId) });
    render();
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
        selectedIndex = Number(hotspot.dataset.hotspotIndex);
        render();
        if (!previewing) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }
      selectedIndex = -1;
      render();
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
    applySelectedAppearance();
  });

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
    for (const node of model.nodes) tour.updateNode({ id: node.id, links: model.listLinks(node.id) });
    render();
    bulkAppearanceBusy = false;
    render();
    note(`Applied ${kind} to ${affected} hotspots`);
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
    applySelectedAppearance();
  });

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
    render();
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
    const position = viewer.getPosition();
    sceneViewCapture = {
      nodeId,
      originalCamera: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() },
    };
    render();
    note("اضبط اتجاه المشهد ثم اضغط Save أو Cancel.");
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
    persistInitialViews(model.nodes);
    render();
    note("حُفظ sceneView دون تغيير الصورة المصغرة.");
  });

  $("initial-cancel").addEventListener("click", () => {
    if (!sceneViewCapture) return;
    const capture = sceneViewCapture;
    sceneViewCapture = null;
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

  function updateThumbnailPreview() {
    if (!thumbnailCapture || thumbnailPreviewFrame) return;
    thumbnailPreviewFrame = setTimeout(async () => {
      thumbnailPreviewFrame = null;
      const capture = thumbnailCapture;
      const scene = capture && model.getNode(capture.nodeId);
      if (!scene || capture !== thumbnailCapture) return;
      const position = viewer.getPosition();
      try {
        const previewUrl = await generateThumbnailJpeg(scene, {
          yaw: position.yaw,
          pitch: position.pitch,
          zoom: viewer.getZoomLevel(),
        });
        if (capture !== thumbnailCapture) return;
        const previewImage = new Image();
        previewImage.onload = () => {
          if (capture !== thumbnailCapture) return;
          els.thumbnailPreview.getContext("2d")?.drawImage(previewImage, 0, 0, 320, 160);
        };
        previewImage.src = previewUrl;
      } catch (error) {
        els.thumbnailStatus.textContent = `تعذّرت معاينة الصورة: ${error.message}`;
      }
    }, 120);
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

  async function generateThumbnailJpeg(scene, view) {
    if (!panoramaPixelCache.has(scene.panorama)) {
      panoramaPixelCache.set(scene.panorama, (async () => {
        const image = await panoramaImage(scene.panorama);
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(2048, image.naturalWidth);
        canvas.height = Math.round(canvas.width / (image.naturalWidth / image.naturalHeight));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return { width: canvas.width, height: canvas.height, pixels: context.getImageData(0, 0, canvas.width, canvas.height).data };
      })());
    }
    const source = await panoramaPixelCache.get(scene.panorama);
    const output = document.createElement("canvas");
    output.width = 320; output.height = 160;
    const outputContext = output.getContext("2d");
    const frame = outputContext.createImageData(320, 160);
    const horizontalFov = ((110 - Math.min(100, Math.max(0, view.zoom)) * 0.9) * Math.PI) / 180;
    const tanH = Math.tan(horizontalFov / 2);
    const tanV = tanH / 2;
    const cosYaw = Math.cos(view.yaw), sinYaw = Math.sin(view.yaw);
    const cosPitch = Math.cos(view.pitch), sinPitch = Math.sin(view.pitch);
    for (let y = 0; y < 160; y += 1) {
      for (let x = 0; x < 320; x += 1) {
        let rx = (2 * (x + 0.5) / 320 - 1) * tanH;
        let ry = (1 - 2 * (y + 0.5) / 160) * tanV;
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
        const targetIndex = (y * 320 + x) * 4;
        frame.data[targetIndex] = source.pixels[sourceIndex];
        frame.data[targetIndex + 1] = source.pixels[sourceIndex + 1];
        frame.data[targetIndex + 2] = source.pixels[sourceIndex + 2];
        frame.data[targetIndex + 3] = 255;
      }
    }
    outputContext.putImageData(frame, 0, 0);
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
    const position = viewer.getPosition();
    thumbnailCapture = {
      nodeId,
      originalCamera: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() },
    };
    els.thumbnailStatus.textContent = "دوّر المشهد واضبط التقريب ثم احفظ.";
    render();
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
      thumbnailCapture = null;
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
    thumbnailCapture = null;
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
    els.out.textContent = model.serializeNode(currentNodeId());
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
    render();
  }

  async function generateOne(scene) {
    processingTiles.add(scene.id); render();
    try {
      const response = await fetch("/__beit-nhar-8/tiles/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneId: scene.id, panorama: scene.panorama }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      scene.tiles = { required: false, version: result.manifest.version, manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`, sourceHash: result.manifest.sourceHash };
      tileStates.set(scene.id, { status: "ready", sceneId: scene.id, manifest: result.manifest });
      note("Tiles ready");
    } catch (error) { tileStates.set(scene.id, { status: "failed", sceneId: scene.id, error: error.message }); note(`Processing failed: ${error.message}`); }
    finally { processingTiles.delete(scene.id); render(); }
  }
  els.tileGenerate.addEventListener("click", () => generateOne(model.getNode(currentNodeId())));
  els.tileDelete.addEventListener("click", async () => {
    const scene = model.getNode(currentNodeId());
    if (!scene || !confirm(`Delete generated tiles for ${scene.name}? The original panorama will remain.`)) return;
    const response = await fetch("/__beit-nhar-8/tiles/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneId: scene.id }) });
    const result = await response.json();
    if (!response.ok) return note(`فشل الحذف: ${result.error}`);
    delete scene.tiles; tileStates.set(scene.id, { status: "missing", sceneId: scene.id }); render(); note("حُذفت البلاطات وبقيت الصورة الأصلية.");
  });
  els.tileGenerateAll.addEventListener("click", async () => {
    if (bulkTiles) return; bulkTiles = true; render();
    try {
      const response = await fetch("/__beit-nhar-8/tiles/generate-all", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scenes: model.nodes.map(({ id, panorama }) => ({ id, panorama })) }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      for (const item of result.results) {
        const scene = model.getNode(item.sceneId);
        if (item.ok && item.manifest) { scene.tiles = { required: false, version: item.manifest.version, manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`, sourceHash: item.manifest.sourceHash }; tileStates.set(scene.id, { status: "ready", sceneId: scene.id, manifest: item.manifest }); }
        else if (!item.ok) tileStates.set(item.sceneId, { status: "failed", sceneId: item.sceneId, error: item.error });
      }
      note("اكتملت معالجة البلاطات لكل المشاهد المؤهلة.");
    } catch (error) { note(`فشلت المعالجة الجماعية: ${error.message}`); }
    finally { bulkTiles = false; render(); }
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

  function setImageStatus(message, state = "") {
    els.imageStatus.textContent = message;
    els.imageStatus.dataset.state = state;
  }

  function referencedImageUrls() {
    return new Set(model.nodes.flatMap((node) => [node.panorama, node.thumbnail]));
  }

  function renderImageManager() {
    const local = localPublishingAvailable;
    for (const control of [els.imageUpload, els.imageRefresh, els.imageAddScenes]) control.disabled = !local;
    els.imageHelp.textContent = local
      ? "المجلد المحلي: public/images/beit-nhar-8/panoramas — الإضافة تحفظ المسودة فقط حتى تضغط نشر التغييرات."
      : "إدارة ملفات الصور معطّلة في الموقع المنشور. افتح المحرر عبر npm run dev محليًا.";

    const byUrl = new Map(managedImages.map((image) => [image.url, image]));
    const usedRows = model.nodes.map((scene) => {
      const image = byUrl.get(scene.panorama);
      const broken = !image?.valid || (!managedThumbnailUrls.includes(scene.thumbnail) && (!image?.hasThumbnail || image.thumbnail !== scene.thumbnail));
      return `<div class="ae-image-row${broken ? " is-broken" : ""}">
        <img src="${escapeHtml(scene.thumbnail)}" alt="" width="72" height="36"
          data-hotspot-drag-scene="${escapeHtml(scene.id)}" draggable="true">
        <span><b>${escapeHtml(scene.name)}</b><small>${escapeHtml(scene.panorama)}</small></span>
        <button type="button" data-image-remove-scene="${escapeHtml(scene.id)}"${model.nodes.length <= 1 ? " disabled" : ""}>إزالة المشهد</button>
      </div>`;
    });
    els.imagesUsed.innerHTML = usedRows.join("") || '<p class="ae-hint">لا توجد مشاهد.</p>';

    const referenced = referencedImageUrls();
    const unused = managedImages.filter((image) => !referenced.has(image.url));
    els.imagesUnused.innerHTML = unused.map((image) => `<label class="ae-image-row${image.valid ? "" : " is-broken"}">
      <input type="checkbox" data-image-select="${escapeHtml(image.url)}"${selectedImages.has(image.url) ? " checked" : ""}${image.valid ? "" : " disabled"}>
      ${image.thumbnail ? `<img src="${escapeHtml(image.thumbnail)}" alt="" width="72" height="36">` : ""}
      <span><input type="text" data-image-name="${escapeHtml(image.url)}" value="${escapeHtml(pathName(image.name))}" maxlength="120" aria-label="اسم المشهد"><small>${escapeHtml(image.name)} · ${image.width || "?"}×${image.height || "?"}${image.equirectangular === false ? " · ليست 2:1" : ""}</small></span>
      <button type="button" data-image-process="${escapeHtml(image.url)}">إعادة المعالجة</button>
      <button type="button" data-image-delete="${escapeHtml(image.url)}">حذف</button>
    </label>`).join("") || '<p class="ae-hint">لا توجد صور غير مستخدمة.</p>';

    const broken = [
      ...managedImages.filter((image) => !image.valid || !image.hasThumbnail),
      ...model.nodes.filter((scene) => !byUrl.has(scene.panorama)).map((scene) => ({
        url: scene.panorama, name: scene.name, error: "ملف الصورة مفقود", sceneId: scene.id,
      })),
    ];
    els.imagesBroken.innerHTML = broken.map((image) => `<div class="ae-image-row is-broken"><span><b>${escapeHtml(image.name)}</b><small>${escapeHtml(image.error || (!image.hasThumbnail ? "الصورة المصغرة مفقودة" : "ملف غير صالح"))}</small></span>${image.valid ? `<button type="button" data-image-process="${escapeHtml(image.url)}">إعادة المعالجة</button>` : ""}</div>`).join("") || '<p class="ae-hint">لا توجد صور مفقودة أو تالفة.</p>';
  }

  function pathName(filename) {
    return String(filename || "مشهد جديد").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "مشهد جديد";
  }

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
      renderTourAnalysis();
      setImageStatus(message, "success");
    } catch (error) {
      setImageStatus(`تعذّر فحص الصور: ${error.message}`, "error");
    }
  }

  function uniqueSceneId(filename) {
    const base = String(filename || "scene").normalize("NFKD").toLowerCase()
      .replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "scene";
    let id = base;
    let suffix = 2;
    while (model.getNode(id)) id = `${base}-${suffix++}`;
    return id;
  }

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
  });

  els.imageAddScenes.addEventListener("click", () => {
    const additions = managedImages.filter((image) => selectedImages.has(image.url) && image.valid && image.hasThumbnail);
    if (!additions.length) {
      setImageStatus("اختر صورة صالحة واحدة على الأقل.", "error");
      return;
    }
    for (const image of additions) {
      const nameInput = els.imageManager.querySelector(`[data-image-name="${CSS.escape(image.url)}"]`);
      model.addScene({
        id: uniqueSceneId(image.name),
        name: nameInput?.value.trim() || pathName(image.name),
        panorama: image.url,
        thumbnail: image.thumbnail,
        initialView: { yaw: "0deg", pitch: "0deg", zoom: 50 },
        viewSettings: cloneTourConfiguration(DEFAULT_SCENE_SETTINGS),
        links: [],
      });
      selectedImages.delete(image.url);
    }
    tour.setNodes(model.nodes, currentNodeId());
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    sceneFilmstrip.update({ immediate: true });
    render();
    setImageStatus(`أُضيف ${additions.length} مشهد إلى المسودة. لم يُنشر بعد.`, "success");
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
        if (!confirm(`إزالة المشهد من المسودة؟${warning} لن تُحذف ملفات الصور.`)) return;
        const wasCurrent = currentNodeId() === removeSceneId;
        if (!model.removeScene(removeSceneId)) return;
        const nextId = model.nodes[0].id;
        tour.setNodes(model.nodes, wasCurrent ? nextId : currentNodeId());
        persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
        sceneFilmstrip.update({ immediate: true });
        render();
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

  panel.querySelector(".ae-min").addEventListener("click", () => {
    panel.classList.toggle("is-min");
  });

  els.link.addEventListener("change", () => {
    deletePending = null;
    pendingHotspotSelection = null;
    selectedIndex = Number(els.link.value) || 0;
    render();
  });

  els.hotspots.addEventListener("click", (event) => {
    const button = event.target.closest("[data-hotspot-index]");
    if (!button) return;
    deletePending = null;
    pendingHotspotSelection = null;
    selectedIndex = Number(button.dataset.hotspotIndex);
    render();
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
    selectedIndex = duplicateIndex;
    pendingHotspotSelection = { nodeId, index: duplicateIndex };
    persistHotspots(model.nodes);
    tour.updateNode({ id: nodeId, links: model.listLinks(nodeId) });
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
      selectedIndex = -1;
      pendingHotspotSelection = null;
      persistHotspots(model.nodes);
      tour.updateNode({ id: nodeId, links: model.listLinks(nodeId) });
      render();
      note("حُذفت نقطة الانتقال فقط.");
    }
    setTimeout(() => { destructiveActionPending = false; }, 250);
  }

  els.duplicateHotspot.addEventListener("click", duplicateSelectedHotspot);
  els.deleteHotspot.addEventListener("click", deleteSelectedHotspot);

  els.scenes.addEventListener("click", (event) => {
    const button = event.target.closest("[data-scene-id]");
    if (!button) return;

    const sourceNodeId = currentNodeId();
    const targetNodeId = button.dataset.sceneId;
    if (!sourceNodeId) return;
    if (
      targetNodeId === sourceNodeId &&
      !confirm("هذه الوجهة هي المشهد الحالي نفسه. هل تريد إنشاء الرابط الذاتي؟")
    ) {
      return;
    }

    const link = model.listLinks(sourceNodeId)[selectedIndex];
    const previousTargetId = link?.nodeId;
    const updated = model.setLinkTarget(sourceNodeId, selectedIndex, targetNodeId);
    if (!updated) return;
    try {
      tour.updateNode({ id: sourceNodeId, links: model.listLinks(sourceNodeId) });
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
    capturing = { sourceNodeId, linkIndex: selectedIndex, targetNodeId: link.nodeId };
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
    nav.go(src); // ارجع للمشهد المصدر لرؤية النتيجة
    render();
    copy(model.serializeNode(src), "حُفظ اتجاه الوصول ونُسخت القيم.");
  });

  $("dest-cancel").addEventListener("click", () => {
    const src = capturing?.sourceNodeId;
    capturing = null;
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
      els.cursor.textContent = `yaw ${norm360(toDeg(pos.yaw))}°  ·  pitch ${toDeg(pos.pitch)}°`;
    } catch {
      els.cursor.textContent = "—";
    }
  });

  const updateCenter = () => {
    const p = viewer.getPosition();
    els.center.textContent = `yaw ${norm360(toDeg(p.yaw))}°  ·  pitch ${toDeg(p.pitch)}°`;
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
    deletePending = null;
    const nodeId = currentNodeId();
    if (pendingHotspotSelection?.nodeId === nodeId) {
      selectedIndex = pendingHotspotSelection.index;
    } else if (nodeId !== selectedNodeId) {
      pendingHotspotSelection = null;
      selectedIndex = 0;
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
export function initArrowEditor({
  viewer,
  tour,
  nodes,
  tourSettings,
  nadirCover,
  sceneFilmstrip,
  publishedConfig,
}) {
  loadStyles();
  const canonicalDraft = loadDraftConfiguration();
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
  });
  nadirCover.update();
  sceneFilmstrip.update({ immediate: true });

  const restorePersistedHotspots = () => {
    for (const node of nodes) {
      tour.updateNode({ id: node.id, links: model.listLinks(node.id) });
    }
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
