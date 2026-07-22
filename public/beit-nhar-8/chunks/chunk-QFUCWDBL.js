// src/beit-nhar-8/tour-config.js
var TOUR_CONFIG_VERSION = 1;
var HOTSPOT_ANGLE_MAX = 80;
var HOTSPOT_STYLES = /* @__PURE__ */ new Set(["ring", "filled", "pin", "door"]);
var HOTSPOT_ORIENTATIONS = /* @__PURE__ */ new Set(["vertical", "angled", "horizontal"]);
var NADIR_MODES = /* @__PURE__ */ new Set(["solid", "blur"]);
var isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
var finite = (value) => typeof value === "number" && Number.isFinite(value);
var inRange = (value, min, max) => finite(value) && value >= min && value <= max;
var isAngle = (value) => finite(value) || typeof value === "string" && /^-?\d+(?:\.\d+)?deg$/.test(value);
var isHexColor = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
function rejectUnknown(value, allowed, path, errors) {
  if (!isObject(value)) return;
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) errors.push(`${path}.${key}: \u062D\u0642\u0644 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641`);
  }
}
function validateNadir(value, path, errors, { global = false } = {}) {
  if (!isObject(value)) {
    errors.push(`${path}: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627`);
    return;
  }
  rejectUnknown(
    value,
    /* @__PURE__ */ new Set(["enabled", "disabled", "diameter", "mode", "color", "blurStrength", "feather"]),
    path,
    errors
  );
  if (global && typeof value.enabled !== "boolean") errors.push(`${path}.enabled: \u0645\u0637\u0644\u0648\u0628`);
  if (value.disabled != null && typeof value.disabled !== "boolean") {
    errors.push(`${path}.disabled: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0646\u0637\u0642\u064A\u064B\u0627`);
  }
  if (value.diameter != null && !inRange(value.diameter, 2, 90)) {
    errors.push(`${path}.diameter: \u062E\u0627\u0631\u062C \u0627\u0644\u0646\u0637\u0627\u0642 2\u201390`);
  }
  if (value.mode != null && !NADIR_MODES.has(value.mode)) {
    errors.push(`${path}.mode: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  }
  if (value.color != null && !isHexColor(value.color)) {
    errors.push(`${path}.color: \u0644\u0648\u0646 HEX \u063A\u064A\u0631 \u0635\u0627\u0644\u062D`);
  }
  if (value.blurStrength != null && !inRange(value.blurStrength, 0, 40)) {
    errors.push(`${path}.blurStrength: \u062E\u0627\u0631\u062C \u0627\u0644\u0646\u0637\u0627\u0642 0\u201340`);
  }
  if (value.feather != null && !inRange(value.feather, 0, 40)) {
    errors.push(`${path}.feather: \u062E\u0627\u0631\u062C \u0627\u0644\u0646\u0637\u0627\u0642 0\u201340`);
  }
}
function validateViewSettings(value, path, errors) {
  if (!isObject(value)) {
    errors.push(`${path}: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627`);
    return;
  }
  rejectUnknown(value, /* @__PURE__ */ new Set(["zoom", "pitchLimit", "levelCorrection", "verticalAlign"]), path, errors);
  const zoom = value.zoom;
  if (!isObject(zoom) || !inRange(zoom.min, 0, 100) || !inRange(zoom.initial, 0, 100) || !inRange(zoom.max, 0, 100) || zoom.min > zoom.initial || zoom.initial > zoom.max) {
    errors.push(`${path}.zoom: \u064A\u062C\u0628 \u0623\u0646 \u064A\u062D\u0642\u0642 0 \u2264 min \u2264 initial \u2264 max \u2264 100`);
  } else {
    rejectUnknown(zoom, /* @__PURE__ */ new Set(["initial", "min", "max"]), `${path}.zoom`, errors);
  }
  const pitch = value.pitchLimit;
  if (!isObject(pitch) || typeof pitch.enabled !== "boolean" || !inRange(pitch.up, 0, 90) || !inRange(pitch.down, 0, 90)) {
    errors.push(`${path}.pitchLimit: \u0642\u064A\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  } else {
    rejectUnknown(pitch, /* @__PURE__ */ new Set(["enabled", "up", "down"]), `${path}.pitchLimit`, errors);
  }
  const correction = value.levelCorrection;
  if (!isObject(correction) || !inRange(correction.pitch, -90, 90) || !inRange(correction.roll, -90, 90)) {
    errors.push(`${path}.levelCorrection: \u0642\u064A\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  } else {
    rejectUnknown(correction, /* @__PURE__ */ new Set(["pitch", "roll"]), `${path}.levelCorrection`, errors);
  }
  if (!inRange(value.verticalAlign, -90, 90)) {
    errors.push(`${path}.verticalAlign: \u062E\u0627\u0631\u062C \u0627\u0644\u0646\u0637\u0627\u0642 -90\u201390`);
  }
}
function validateLink(link, path, sceneIds, errors) {
  if (!isObject(link)) {
    errors.push(`${path}: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627`);
    return;
  }
  rejectUnknown(link, /* @__PURE__ */ new Set(["nodeId", "position", "data"]), path, errors);
  if (typeof link.nodeId !== "string" || !sceneIds.has(link.nodeId)) {
    errors.push(`${path}.nodeId: \u0645\u0634\u0647\u062F \u0647\u062F\u0641 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641`);
  }
  if (!isObject(link.position) || !isAngle(link.position.yaw) || !isAngle(link.position.pitch)) {
    errors.push(`${path}.position: yaw \u0648pitch \u0645\u0637\u0644\u0648\u0628\u0627\u0646`);
  } else {
    rejectUnknown(link.position, /* @__PURE__ */ new Set(["yaw", "pitch"]), `${path}.position`, errors);
  }
  if (link.data == null) return;
  if (!isObject(link.data)) {
    errors.push(`${path}.data: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627`);
    return;
  }
  rejectUnknown(
    link.data,
    /* @__PURE__ */ new Set([
      "destinationView",
      "targetView",
      "hotspotStyle",
      "hotspotSize",
      "hotspotGround",
      "hotspotOrientation",
      "hotspotAngle",
      "hotspotId",
      "hotspotLabel",
      "hotspotIcon"
    ]),
    `${path}.data`,
    errors
  );
  if (link.data.hotspotStyle != null && !HOTSPOT_STYLES.has(link.data.hotspotStyle)) {
    errors.push(`${path}.data.hotspotStyle: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  }
  if (link.data.hotspotId != null && (typeof link.data.hotspotId !== "string" || !/^[a-z0-9][a-z0-9-]{0,95}$/.test(link.data.hotspotId))) {
    errors.push(`${path}.data.hotspotId: \u0645\u0639\u0631\u0651\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D`);
  }
  if (link.data.hotspotLabel != null && (typeof link.data.hotspotLabel !== "string" || link.data.hotspotLabel.length > 120)) {
    errors.push(`${path}.data.hotspotLabel: \u062A\u0633\u0645\u064A\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  }
  if (link.data.hotspotIcon != null && (typeof link.data.hotspotIcon !== "string" || link.data.hotspotIcon.length > 500)) {
    errors.push(`${path}.data.hotspotIcon: \u0623\u064A\u0642\u0648\u0646\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  }
  if (link.data.hotspotSize != null && !inRange(link.data.hotspotSize, 20, 90)) {
    errors.push(`${path}.data.hotspotSize: \u062E\u0627\u0631\u062C \u0627\u0644\u0646\u0637\u0627\u0642 20\u201390`);
  }
  if (link.data.hotspotGround != null && typeof link.data.hotspotGround !== "boolean") {
    errors.push(`${path}.data.hotspotGround: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0646\u0637\u0642\u064A\u064B\u0627`);
  }
  if (link.data.hotspotOrientation != null && !HOTSPOT_ORIENTATIONS.has(link.data.hotspotOrientation)) {
    errors.push(`${path}.data.hotspotOrientation: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
  }
  if (link.data.hotspotAngle != null && !inRange(link.data.hotspotAngle, 0, HOTSPOT_ANGLE_MAX)) {
    errors.push(`${path}.data.hotspotAngle: \u062E\u0627\u0631\u062C \u0627\u0644\u0646\u0637\u0627\u0642 0\u2013${HOTSPOT_ANGLE_MAX}`);
  }
  const destination = link.data.destinationView;
  if (destination != null) {
    if (!isObject(destination) || !isAngle(destination.yaw) || !isAngle(destination.pitch) || destination.zoom != null && !inRange(destination.zoom, 0, 100)) {
      errors.push(`${path}.data.destinationView: \u0642\u064A\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
    } else {
      rejectUnknown(destination, /* @__PURE__ */ new Set(["yaw", "pitch", "zoom"]), `${path}.data.destinationView`, errors);
    }
  }
  const targetView = link.data.targetView;
  if (targetView != null) {
    if (!isObject(targetView) || !finite(targetView.yaw) || !inRange(targetView.pitch, -Math.PI / 2, Math.PI / 2) || !inRange(targetView.zoom, 0, 100)) {
      errors.push(`${path}.data.targetView: yaw \u0648pitch \u0648zoom \u0645\u0637\u0644\u0648\u0628\u0629 \u0648\u0635\u0627\u0644\u062D\u0629`);
    } else {
      rejectUnknown(targetView, /* @__PURE__ */ new Set(["yaw", "pitch", "zoom"]), `${path}.data.targetView`, errors);
    }
  }
}
function validateTourConfiguration(config) {
  const errors = [];
  if (!isObject(config)) return { valid: false, errors: ["\u0627\u0644\u0625\u0639\u062F\u0627\u062F \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627"] };
  rejectUnknown(config, /* @__PURE__ */ new Set(["version", "tourSettings", "scenes"]), "config", errors);
  if (config.version !== TOUR_CONFIG_VERSION) errors.push(`config.version: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0633\u0627\u0648\u064A ${TOUR_CONFIG_VERSION}`);
  if (!isObject(config.tourSettings)) {
    errors.push("config.tourSettings: \u0645\u0637\u0644\u0648\u0628");
  } else {
    rejectUnknown(config.tourSettings, /* @__PURE__ */ new Set(["filmstrip", "nadirCover"]), "config.tourSettings", errors);
  }
  if (!Array.isArray(config.scenes) || config.scenes.length < 1 || config.scenes.length > 200) {
    errors.push("config.scenes: \u064A\u062C\u0628 \u0623\u0646 \u062A\u062D\u062A\u0648\u064A 1\u2013200 \u0645\u0634\u0647\u062F");
    return { valid: false, errors };
  }
  const sceneIds = /* @__PURE__ */ new Set();
  config.scenes.forEach((scene, index) => {
    const path = `config.scenes[${index}]`;
    if (!isObject(scene)) {
      errors.push(`${path}: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627`);
      return;
    }
    rejectUnknown(
      scene,
      /* @__PURE__ */ new Set(["id", "name", "panorama", "thumbnail", "panoData", "initialView", "viewSettings", "nadirCover", "links"]),
      path,
      errors
    );
    if (typeof scene.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(scene.id)) {
      errors.push(`${path}.id: \u0645\u0639\u0631\u0651\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D`);
    } else if (sceneIds.has(scene.id)) {
      errors.push(`${path}.id: \u0645\u0639\u0631\u0651\u0641 \u0645\u0643\u0631\u0631`);
    } else {
      sceneIds.add(scene.id);
    }
    if (typeof scene.name !== "string" || !scene.name.trim() || scene.name.length > 120) {
      errors.push(`${path}.name: \u0627\u0633\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D`);
    }
    for (const key of ["panorama", "thumbnail"]) {
      if (typeof scene[key] !== "string" || !scene[key].startsWith("/images/beit-nhar-8/")) {
        errors.push(`${path}.${key}: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0634\u064A\u0631 \u0625\u0644\u0649 \u0635\u0648\u0631 Beit Nhar 8`);
      }
    }
    if (!Array.isArray(scene.links) || scene.links.length > 1e3) {
      errors.push(`${path}.links: \u0645\u0635\u0641\u0648\u0641\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
    }
  });
  const filmstrip = config.tourSettings?.filmstrip;
  if (!isObject(filmstrip) || typeof filmstrip.enabled !== "boolean" || !Array.isArray(filmstrip.order)) {
    errors.push("config.tourSettings.filmstrip: \u0625\u0639\u062F\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D");
  } else {
    rejectUnknown(filmstrip, /* @__PURE__ */ new Set(["enabled", "order"]), "config.tourSettings.filmstrip", errors);
    const uniqueOrder = new Set(filmstrip.order);
    if (uniqueOrder.size !== sceneIds.size || filmstrip.order.length !== sceneIds.size || filmstrip.order.some((id) => !sceneIds.has(id))) {
      errors.push("config.tourSettings.filmstrip.order: \u064A\u062C\u0628 \u0623\u0646 \u064A\u062D\u062A\u0648\u064A \u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629");
    }
  }
  validateNadir(config.tourSettings?.nadirCover, "config.tourSettings.nadirCover", errors, { global: true });
  config.scenes.forEach((scene, sceneIndex) => {
    if (!isObject(scene)) return;
    if (scene.initialView != null) {
      const view = scene.initialView;
      if (!isObject(view) || !isAngle(view.yaw) || !isAngle(view.pitch) || !inRange(view.zoom, 0, 100)) {
        errors.push(`config.scenes[${sceneIndex}].initialView: \u0642\u064A\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
      } else {
        rejectUnknown(view, /* @__PURE__ */ new Set(["yaw", "pitch", "zoom"]), `config.scenes[${sceneIndex}].initialView`, errors);
      }
    }
    if (scene.viewSettings != null) {
      validateViewSettings(scene.viewSettings, `config.scenes[${sceneIndex}].viewSettings`, errors);
    }
    if (scene.nadirCover != null) {
      validateNadir(scene.nadirCover, `config.scenes[${sceneIndex}].nadirCover`, errors);
    }
    if (scene.panoData != null && !isObject(scene.panoData)) {
      errors.push(`config.scenes[${sceneIndex}].panoData: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0643\u0627\u0626\u0646\u064B\u0627`);
    }
    if (Array.isArray(scene.links)) {
      scene.links.forEach(
        (link, linkIndex) => validateLink(link, `config.scenes[${sceneIndex}].links[${linkIndex}]`, sceneIds, errors)
      );
    }
  });
  return { valid: errors.length === 0, errors };
}
function cloneTourConfiguration(config) {
  return structuredClone(config);
}

export {
  TOUR_CONFIG_VERSION,
  HOTSPOT_ANGLE_MAX,
  validateTourConfiguration,
  cloneTourConfiguration
};
