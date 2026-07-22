export const TOUR_CONFIG_VERSION = 1;
export const HOTSPOT_ANGLE_MAX = 80;

const HOTSPOT_STYLES = new Set(["ring", "filled", "pin", "door"]);
const HOTSPOT_ORIENTATIONS = new Set(["vertical", "angled", "horizontal"]);
const NADIR_MODES = new Set(["solid", "blur"]);

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const finite = (value) => typeof value === "number" && Number.isFinite(value);
const inRange = (value, min, max) => finite(value) && value >= min && value <= max;
const isAngle = (value) =>
  finite(value) || (typeof value === "string" && /^-?\d+(?:\.\d+)?deg$/.test(value));
const isHexColor = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

function rejectUnknown(value, allowed, path, errors) {
  if (!isObject(value)) return;
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) errors.push(`${path}.${key}: حقل غير معروف`);
  }
}

function validateNadir(value, path, errors, { global = false } = {}) {
  if (!isObject(value)) {
    errors.push(`${path}: يجب أن يكون كائنًا`);
    return;
  }
  rejectUnknown(
    value,
    new Set(["enabled", "disabled", "diameter", "mode", "color", "blurStrength", "feather"]),
    path,
    errors
  );
  if (global && typeof value.enabled !== "boolean") errors.push(`${path}.enabled: مطلوب`);
  if (value.disabled != null && typeof value.disabled !== "boolean") {
    errors.push(`${path}.disabled: يجب أن يكون منطقيًا`);
  }
  if (value.diameter != null && !inRange(value.diameter, 2, 90)) {
    errors.push(`${path}.diameter: خارج النطاق 2–90`);
  }
  if (value.mode != null && !NADIR_MODES.has(value.mode)) {
    errors.push(`${path}.mode: قيمة غير صالحة`);
  }
  if (value.color != null && !isHexColor(value.color)) {
    errors.push(`${path}.color: لون HEX غير صالح`);
  }
  if (value.blurStrength != null && !inRange(value.blurStrength, 0, 40)) {
    errors.push(`${path}.blurStrength: خارج النطاق 0–40`);
  }
  if (value.feather != null && !inRange(value.feather, 0, 40)) {
    errors.push(`${path}.feather: خارج النطاق 0–40`);
  }
}

function validateViewSettings(value, path, errors) {
  if (!isObject(value)) {
    errors.push(`${path}: يجب أن يكون كائنًا`);
    return;
  }
  rejectUnknown(value, new Set(["zoom", "pitchLimit", "levelCorrection", "verticalAlign"]), path, errors);
  const zoom = value.zoom;
  if (!isObject(zoom) || !inRange(zoom.min, 0, 100) || !inRange(zoom.initial, 0, 100) ||
      !inRange(zoom.max, 0, 100) || zoom.min > zoom.initial || zoom.initial > zoom.max) {
    errors.push(`${path}.zoom: يجب أن يحقق 0 ≤ min ≤ initial ≤ max ≤ 100`);
  } else {
    rejectUnknown(zoom, new Set(["initial", "min", "max"]), `${path}.zoom`, errors);
  }
  const pitch = value.pitchLimit;
  if (!isObject(pitch) || typeof pitch.enabled !== "boolean" ||
      !inRange(pitch.up, 0, 90) || !inRange(pitch.down, 0, 90)) {
    errors.push(`${path}.pitchLimit: قيم غير صالحة`);
  } else {
    rejectUnknown(pitch, new Set(["enabled", "up", "down"]), `${path}.pitchLimit`, errors);
  }
  const correction = value.levelCorrection;
  if (!isObject(correction) || !inRange(correction.pitch, -90, 90) ||
      !inRange(correction.roll, -90, 90)) {
    errors.push(`${path}.levelCorrection: قيم غير صالحة`);
  } else {
    rejectUnknown(correction, new Set(["pitch", "roll"]), `${path}.levelCorrection`, errors);
  }
  if (!inRange(value.verticalAlign, -90, 90)) {
    errors.push(`${path}.verticalAlign: خارج النطاق -90–90`);
  }
}

function validateLink(link, path, sceneIds, errors) {
  if (!isObject(link)) {
    errors.push(`${path}: يجب أن يكون كائنًا`);
    return;
  }
  rejectUnknown(link, new Set(["nodeId", "position", "data"]), path, errors);
  if (typeof link.nodeId !== "string" || !sceneIds.has(link.nodeId)) {
    errors.push(`${path}.nodeId: مشهد هدف غير معروف`);
  }
  if (!isObject(link.position) || !isAngle(link.position.yaw) || !isAngle(link.position.pitch)) {
    errors.push(`${path}.position: yaw وpitch مطلوبان`);
  } else {
    rejectUnknown(link.position, new Set(["yaw", "pitch"]), `${path}.position`, errors);
  }
  if (link.data == null) return;
  if (!isObject(link.data)) {
    errors.push(`${path}.data: يجب أن يكون كائنًا`);
    return;
  }
  rejectUnknown(
    link.data,
    new Set([
      "destinationView", "targetView", "hotspotStyle", "hotspotSize", "hotspotGround",
      "hotspotOrientation", "hotspotAngle", "hotspotId", "hotspotLabel", "hotspotIcon",
      "hotspotType",
    ]),
    `${path}.data`,
    errors
  );
  if (link.data.hotspotStyle != null && !HOTSPOT_STYLES.has(link.data.hotspotStyle)) {
    errors.push(`${path}.data.hotspotStyle: قيمة غير صالحة`);
  }
  if (link.data.hotspotId != null &&
      (typeof link.data.hotspotId !== "string" || !/^[a-z0-9][a-z0-9-]{0,95}$/.test(link.data.hotspotId))) {
    errors.push(`${path}.data.hotspotId: معرّف غير صالح`);
  }
  if (link.data.hotspotLabel != null &&
      (typeof link.data.hotspotLabel !== "string" || link.data.hotspotLabel.length > 120)) {
    errors.push(`${path}.data.hotspotLabel: تسمية غير صالحة`);
  }
  if (link.data.hotspotIcon != null &&
      (typeof link.data.hotspotIcon !== "string" || link.data.hotspotIcon.length > 500)) {
    errors.push(`${path}.data.hotspotIcon: أيقونة غير صالحة`);
  }
  if (link.data.hotspotType != null && !["navigation", "information"].includes(link.data.hotspotType)) {
    errors.push(`${path}.data.hotspotType: نوع غير مدعوم`);
  }
  if (link.data.hotspotSize != null && !inRange(link.data.hotspotSize, 20, 90)) {
    errors.push(`${path}.data.hotspotSize: خارج النطاق 20–90`);
  }
  if (link.data.hotspotGround != null && typeof link.data.hotspotGround !== "boolean") {
    errors.push(`${path}.data.hotspotGround: يجب أن يكون منطقيًا`);
  }
  if (link.data.hotspotOrientation != null &&
      !HOTSPOT_ORIENTATIONS.has(link.data.hotspotOrientation)) {
    errors.push(`${path}.data.hotspotOrientation: قيمة غير صالحة`);
  }
  if (link.data.hotspotAngle != null && !inRange(link.data.hotspotAngle, 0, HOTSPOT_ANGLE_MAX)) {
    errors.push(`${path}.data.hotspotAngle: خارج النطاق 0–${HOTSPOT_ANGLE_MAX}`);
  }
  const destination = link.data.destinationView;
  if (destination != null) {
    if (!isObject(destination) || !isAngle(destination.yaw) || !isAngle(destination.pitch) ||
        (destination.zoom != null && !inRange(destination.zoom, 0, 100))) {
      errors.push(`${path}.data.destinationView: قيم غير صالحة`);
    } else {
      rejectUnknown(destination, new Set(["yaw", "pitch", "zoom"]), `${path}.data.destinationView`, errors);
    }
  }
  const targetView = link.data.targetView;
  if (targetView != null) {
    if (!isObject(targetView) || !finite(targetView.yaw) ||
        !inRange(targetView.pitch, -Math.PI / 2, Math.PI / 2) || !inRange(targetView.zoom, 0, 100)) {
      errors.push(`${path}.data.targetView: yaw وpitch وzoom مطلوبة وصالحة`);
    } else {
      rejectUnknown(targetView, new Set(["yaw", "pitch", "zoom"]), `${path}.data.targetView`, errors);
    }
  }
}

export function validateTourConfiguration(config) {
  const errors = [];
  if (!isObject(config)) return { valid: false, errors: ["الإعداد يجب أن يكون كائنًا"] };
  rejectUnknown(config, new Set(["version", "tourSettings", "scenes"]), "config", errors);
  if (config.version !== TOUR_CONFIG_VERSION) errors.push(`config.version: يجب أن يساوي ${TOUR_CONFIG_VERSION}`);
  if (!isObject(config.tourSettings)) {
    errors.push("config.tourSettings: مطلوب");
  } else {
    rejectUnknown(config.tourSettings, new Set(["filmstrip", "nadirCover", "sceneNumbering"]), "config.tourSettings", errors);
  }
  if (!Array.isArray(config.scenes) || config.scenes.length < 1 || config.scenes.length > 200) {
    errors.push("config.scenes: يجب أن تحتوي 1–200 مشهد");
    return { valid: false, errors };
  }

  const sceneIds = new Set();
  config.scenes.forEach((scene, index) => {
    const path = `config.scenes[${index}]`;
    if (!isObject(scene)) {
      errors.push(`${path}: يجب أن يكون كائنًا`);
      return;
    }
    rejectUnknown(
      scene,
      new Set(["id", "name", "panorama", "thumbnail", "panoData", "initialView", "sceneView", "thumbnailView", "viewSettings", "nadirCover", "links", "tiles"]),
      path,
      errors
    );
    if (typeof scene.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(scene.id)) {
      errors.push(`${path}.id: معرّف غير صالح`);
    } else if (sceneIds.has(scene.id)) {
      errors.push(`${path}.id: معرّف مكرر`);
    } else {
      sceneIds.add(scene.id);
    }
    if (typeof scene.name !== "string" || !scene.name.trim() || scene.name.length > 120) {
      errors.push(`${path}.name: اسم غير صالح`);
    }
    for (const key of ["panorama", "thumbnail"]) {
      if (typeof scene[key] !== "string" || !scene[key].startsWith("/images/beit-nhar-8/")) {
        errors.push(`${path}.${key}: يجب أن يشير إلى صور Beit Nhar 8`);
      }
    }
    if (!Array.isArray(scene.links) || scene.links.length > 1000) {
      errors.push(`${path}.links: مصفوفة غير صالحة`);
    }
    if (scene.tiles != null) {
      if (!isObject(scene.tiles)) errors.push(`${path}.tiles: إعداد غير صالح`);
      else {
        rejectUnknown(scene.tiles, new Set(["required", "version", "manifest", "sourceHash"]), `${path}.tiles`, errors);
        if (scene.tiles.required != null && typeof scene.tiles.required !== "boolean") errors.push(`${path}.tiles.required: قيمة غير صالحة`);
        if (!Number.isInteger(scene.tiles.version) || scene.tiles.version < 1) errors.push(`${path}.tiles.version: قيمة غير صالحة`);
        if (typeof scene.tiles.manifest !== "string" || scene.tiles.manifest !== `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`) errors.push(`${path}.tiles.manifest: مسار غير آمن أو غير صالح`);
        if (typeof scene.tiles.sourceHash !== "string" || !/^[a-f0-9]{64}$/.test(scene.tiles.sourceHash)) errors.push(`${path}.tiles.sourceHash: قيمة غير صالحة`);
      }
    }
  });

  const filmstrip = config.tourSettings?.filmstrip;
  if (!isObject(filmstrip) || typeof filmstrip.enabled !== "boolean" || !Array.isArray(filmstrip.order)) {
    errors.push("config.tourSettings.filmstrip: إعداد غير صالح");
  } else {
    rejectUnknown(filmstrip, new Set(["enabled", "order", "hidden"]), "config.tourSettings.filmstrip", errors);
    const uniqueOrder = new Set(filmstrip.order);
    if (uniqueOrder.size !== sceneIds.size || filmstrip.order.length !== sceneIds.size ||
        filmstrip.order.some((id) => !sceneIds.has(id))) {
      errors.push("config.tourSettings.filmstrip.order: يجب أن يحتوي كل المشاهد مرة واحدة");
    }
    if (filmstrip.hidden != null && (!Array.isArray(filmstrip.hidden) || new Set(filmstrip.hidden).size !== filmstrip.hidden.length || filmstrip.hidden.some((id) => !sceneIds.has(id)))) {
      errors.push("config.tourSettings.filmstrip.hidden: يجب أن يحتوي معرّفات مشاهد فريدة");
    }
  }
  const numbering = config.tourSettings?.sceneNumbering;
  if (numbering != null) {
    if (!isObject(numbering)) errors.push("config.tourSettings.sceneNumbering: إعداد غير صالح");
    else {
      rejectUnknown(numbering, new Set(["enabled", "prefixMode", "language"]), "config.tourSettings.sceneNumbering", errors);
      if (typeof numbering.enabled !== "boolean") errors.push("config.tourSettings.sceneNumbering.enabled: مطلوب");
      if (!["none", "scene"].includes(numbering.prefixMode)) errors.push("config.tourSettings.sceneNumbering.prefixMode: قيمة غير صالحة");
      if (!["auto", "ar", "en"].includes(numbering.language)) errors.push("config.tourSettings.sceneNumbering.language: قيمة غير صالحة");
    }
  }
  validateNadir(config.tourSettings?.nadirCover, "config.tourSettings.nadirCover", errors, { global: true });

  config.scenes.forEach((scene, sceneIndex) => {
    if (!isObject(scene)) return;
    if (scene.initialView != null) {
      const view = scene.initialView;
      if (!isObject(view) || !isAngle(view.yaw) || !isAngle(view.pitch) || !inRange(view.zoom, 0, 100)) {
        errors.push(`config.scenes[${sceneIndex}].initialView: قيم غير صالحة`);
      } else {
        rejectUnknown(view, new Set(["yaw", "pitch", "zoom"]), `config.scenes[${sceneIndex}].initialView`, errors);
      }
    }
    for (const key of ["sceneView", "thumbnailView"]) {
      if (scene[key] == null) continue;
      const view = scene[key];
      if (!isObject(view) || !finite(view.yaw) ||
          !inRange(view.pitch, -Math.PI / 2, Math.PI / 2) || !inRange(view.zoom, 0, 100)) {
        errors.push(`config.scenes[${sceneIndex}].${key}: yaw وpitch وzoom رقمية ومطلوبة`);
      } else {
        rejectUnknown(view, new Set(["yaw", "pitch", "zoom"]), `config.scenes[${sceneIndex}].${key}`, errors);
      }
    }
    if (scene.viewSettings != null) {
      validateViewSettings(scene.viewSettings, `config.scenes[${sceneIndex}].viewSettings`, errors);
    }
    if (scene.nadirCover != null) {
      validateNadir(scene.nadirCover, `config.scenes[${sceneIndex}].nadirCover`, errors);
    }
    if (scene.panoData != null && !isObject(scene.panoData)) {
      errors.push(`config.scenes[${sceneIndex}].panoData: يجب أن يكون كائنًا`);
    }
    if (Array.isArray(scene.links)) {
      scene.links.forEach((link, linkIndex) =>
        validateLink(link, `config.scenes[${sceneIndex}].links[${linkIndex}]`, sceneIds, errors)
      );
    }
  });

  return { valid: errors.length === 0, errors };
}

export function cloneTourConfiguration(config) {
  return structuredClone(config);
}

const issue = (code, severity, message, details = {}) => ({ code, severity, message, ...details });

function errorContext(message, scenes) {
  const match = message.match(/config\.scenes\[(\d+)\](?:\.links\[(\d+)\])?/);
  const sceneIndex = match ? Number(match[1]) : -1;
  const linkIndex = match?.[2] != null ? Number(match[2]) : null;
  const scene = scenes[sceneIndex];
  const link = linkIndex != null ? scene?.links?.[linkIndex] : null;
  return {
    ...(scene?.id ? { sceneId: scene.id } : {}),
    ...(linkIndex != null ? { hotspotIndex: linkIndex } : {}),
    ...(link?.data?.hotspotId ? { hotspotId: link.data.hotspotId } : {}),
  };
}

function findUnreachableCycles(unreachableIds, edges) {
  const unreachable = new Set(unreachableIds);
  const graph = new Map([...unreachable].map((id) => [id, []]));
  for (const edge of edges) if (unreachable.has(edge.sourceId) && unreachable.has(edge.targetId)) {
    graph.get(edge.sourceId).push(edge.targetId);
  }
  const cycles = [];
  const visited = new Set();
  const active = new Set();
  const stack = [];
  const walk = (id) => {
    visited.add(id); active.add(id); stack.push(id);
    for (const target of graph.get(id) || []) {
      if (!visited.has(target)) walk(target);
      else if (active.has(target)) {
        const cycle = stack.slice(stack.indexOf(target));
        if (cycle.length > 1 && !cycles.some((item) => item.slice().sort().join("|") === cycle.slice().sort().join("|"))) cycles.push(cycle);
      }
    }
    stack.pop(); active.delete(id);
  };
  for (const id of unreachable) if (!visited.has(id)) walk(id);
  return cycles;
}

export function analyzeTourConfiguration(config, { assets = [], thumbnailUrls = [] } = {}) {
  const base = validateTourConfiguration(config);
  const scenes = Array.isArray(config?.scenes) ? config.scenes.filter(isObject) : [];
  const sceneById = new Map();
  for (const scene of scenes) if (typeof scene.id === "string" && !sceneById.has(scene.id)) sceneById.set(scene.id, scene);
  const startSceneId = scenes[0]?.id ?? null;
  const inbound = new Map([...sceneById.keys()].map((id) => [id, 0]));
  const outbound = new Map([...sceneById.keys()].map((id) => [id, 0]));
  const edges = [];
  const brokenLinks = [];
  const results = {
    errors: base.errors.map((message) => issue("schema", "error", message, errorContext(message, scenes))),
    warnings: [],
    info: [],
  };
  const assetByUrl = new Map(assets.map((asset) => [asset.url, asset]));
  const existingThumbnailUrls = new Set(thumbnailUrls);
  const brokenSceneIds = new Set();

  const numbering = config?.tourSettings?.sceneNumbering;
  const filmstrip = config?.tourSettings?.filmstrip;
  if (numbering?.enabled && Array.isArray(filmstrip?.order)) {
    const hidden = new Set(filmstrip.hidden || []);
    const visible = filmstrip.order.filter((id) => !hidden.has(id));
    if (new Set(visible).size !== visible.length) {
      results.errors.push(issue("duplicate-scene-number", "error", "ترقيم الزائر غير متسلسل بسبب تكرار ترتيب المشاهد."));
    }
  }

  for (const scene of scenes) {
    const extension = typeof scene.panorama === "string" ? scene.panorama.split("?")[0].match(/\.[^.\/]+$/)?.[0]?.toLowerCase() : null;
    if (extension && ![".jpg", ".jpeg", ".png", ".webp"].includes(extension)) {
      brokenSceneIds.add(scene.id);
      results.errors.push(issue("unsupported-panorama-format", "error", "تنسيق صورة البانوراما غير مدعوم.", { sceneId: scene.id }));
    }
    if (!scene.tiles) {
      results.warnings.push(issue("tiles-missing", "warning", "لم تُنشأ بلاطات للمشهد؛ سيُستخدم ملف البانوراما الأصلي.", { sceneId: scene.id }));
    } else {
      results.info.push(issue("tiles-configured", "info", `المشهد معدّ لاستخدام البلاطات (الإصدار ${scene.tiles.version}).`, { sceneId: scene.id }));
    }
    if (assets.length) {
      const asset = assetByUrl.get(scene.panorama);
      if (!asset) {
        brokenSceneIds.add(scene.id);
        results.errors.push(issue("missing-panorama", "error", "ملف البانوراما مفقود.", { sceneId: scene.id }));
      } else if (!asset.valid || !asset.width || !asset.height) {
        brokenSceneIds.add(scene.id);
        results.errors.push(issue("unreadable-panorama", "error", asset.error || "تعذّرت قراءة أبعاد البانوراما.", { sceneId: scene.id }));
      } else if (asset.equirectangular === false) {
        results.warnings.push(issue("panorama-ratio", "warning", "نسبة أبعاد البانوراما ليست 2:1.", { sceneId: scene.id }));
      }
      if (!existingThumbnailUrls.has(scene.thumbnail) && (!asset?.hasThumbnail || asset?.thumbnail !== scene.thumbnail)) {
        brokenSceneIds.add(scene.id);
        results.errors.push(issue("missing-thumbnail", "error", "الصورة المصغرة مفقودة أو لا تطابق المشهد.", { sceneId: scene.id }));
      }
    }

    const ids = new Set();
    (Array.isArray(scene.links) ? scene.links : []).forEach((link, hotspotIndex) => {
      if (!isObject(link) || link.data?.hotspotType === "information") return;
      const hotspotId = link.data?.hotspotId;
      if (!hotspotId) {
        results.warnings.push(issue("missing-hotspot-id", "warning", "نقطة الانتقال لا تملك معرّفًا ثابتًا (رابط قديم متوافق).", { sceneId: scene.id, hotspotIndex }));
      } else if (ids.has(hotspotId)) {
        results.errors.push(issue("duplicate-hotspot-id", "error", "معرّف نقطة الانتقال مكرر داخل المشهد.", { sceneId: scene.id, hotspotIndex, hotspotId }));
      } else ids.add(hotspotId);

      const target = sceneById.get(link.nodeId);
      const self = link.nodeId === scene.id;
      const broken = !target || brokenSceneIds.has(link.nodeId);
      const edge = { sourceId: scene.id, targetId: link.nodeId, hotspotIndex, hotspotId, broken, self };
      edges.push(edge);
      if (self) results.errors.push(issue("self-link", "error", "نقطة الانتقال ترتبط بالمشهد نفسه.", { sceneId: scene.id, hotspotIndex, hotspotId }));
      if (broken) {
        brokenLinks.push(edge);
        results.errors.push(issue("broken-link", "error", "نقطة الانتقال تشير إلى مشهد مفقود أو تالف.", { sceneId: scene.id, hotspotIndex, hotspotId, targetSceneId: link.nodeId }));
      } else if (!self) {
        outbound.set(scene.id, (outbound.get(scene.id) || 0) + 1);
        inbound.set(link.nodeId, (inbound.get(link.nodeId) || 0) + 1);
      }
    });
  }

  for (const id of inbound.keys()) { inbound.set(id, 0); outbound.set(id, 0); }
  const brokenKeys = new Set(brokenLinks.map((edge) => `${edge.sourceId}:${edge.hotspotIndex}`));
  for (const edge of edges) {
    if (brokenSceneIds.has(edge.targetId)) edge.broken = true;
    const key = `${edge.sourceId}:${edge.hotspotIndex}`;
    if (edge.broken && !brokenKeys.has(key)) {
      brokenKeys.add(key);
      brokenLinks.push(edge);
      results.errors.push(issue("broken-link", "error", "نقطة الانتقال تشير إلى مشهد مفقود أو تالف.", {
        sceneId: edge.sourceId, hotspotIndex: edge.hotspotIndex, hotspotId: edge.hotspotId, targetSceneId: edge.targetId,
      }));
    } else if (!edge.broken && !edge.self) {
      outbound.set(edge.sourceId, (outbound.get(edge.sourceId) || 0) + 1);
      inbound.set(edge.targetId, (inbound.get(edge.targetId) || 0) + 1);
    }
  }

  const reachable = new Set(startSceneId && sceneById.has(startSceneId) ? [startSceneId] : []);
  const queue = [...reachable];
  while (queue.length) {
    const sourceId = queue.shift();
    for (const edge of edges) if (!edge.broken && !edge.self && edge.sourceId === sourceId && !reachable.has(edge.targetId)) {
      reachable.add(edge.targetId); queue.push(edge.targetId);
    }
  }
  const unreachable = [...sceneById.keys()].filter((id) => id !== startSceneId && !reachable.has(id));
  const isolated = [...sceneById.keys()].filter((id) => (inbound.get(id) || 0) === 0 && (outbound.get(id) || 0) === 0);
  const deadEnds = [...sceneById.keys()].filter((id) => (inbound.get(id) || 0) > 0 && (outbound.get(id) || 0) === 0);
  for (const sceneId of unreachable) results.warnings.push(issue("unreachable-scene", "warning", "لا يمكن الوصول إلى المشهد من مشهد البداية.", { sceneId }));
  for (const sceneId of isolated) results.warnings.push(issue("isolated-scene", "warning", "المشهد معزول بلا روابط دخول أو خروج.", { sceneId }));
  for (const sceneId of deadEnds) results.info.push(issue("dead-end-scene", "info", "المشهد نهاية مسار: له روابط دخول ولا يملك روابط خروج.", { sceneId }));
  const unreachableCycles = findUnreachableCycles(unreachable, edges);
  for (const cycle of unreachableCycles) results.warnings.push(issue("unreachable-cycle", "warning", `مجموعة دائرية غير متصلة بمشهد البداية: ${cycle.join(" → ")}.`, { sceneId: cycle[0], sceneIds: cycle }));

  return {
    valid: results.errors.length === 0,
    errors: results.errors.map((item) => item.message),
    results,
    connectivity: { startSceneId, unreachable, isolated, deadEnds, brokenLinks, edges, unreachableCycles },
    summary: {
      totalScenes: scenes.length,
      totalNavigationHotspots: edges.length,
      errorCount: results.errors.length,
      warningCount: results.warnings.length,
      infoCount: results.info.length,
      unreachableSceneCount: unreachable.length,
    },
  };
}
