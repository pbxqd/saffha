var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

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
      "hotspotIcon",
      "hotspotType"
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
  if (link.data.hotspotType != null && !["navigation", "information"].includes(link.data.hotspotType)) {
    errors.push(`${path}.data.hotspotType: \u0646\u0648\u0639 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645`);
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
    rejectUnknown(config.tourSettings, /* @__PURE__ */ new Set(["filmstrip", "nadirCover", "sceneNumbering"]), "config.tourSettings", errors);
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
      /* @__PURE__ */ new Set(["id", "name", "panorama", "thumbnail", "panoData", "initialView", "sceneView", "thumbnailView", "viewSettings", "nadirCover", "links", "tiles"]),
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
    if (scene.tiles != null) {
      if (!isObject(scene.tiles)) errors.push(`${path}.tiles: \u0625\u0639\u062F\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D`);
      else {
        rejectUnknown(scene.tiles, /* @__PURE__ */ new Set(["required", "version", "manifest", "sourceHash"]), `${path}.tiles`, errors);
        if (scene.tiles.required != null && typeof scene.tiles.required !== "boolean") errors.push(`${path}.tiles.required: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
        if (!Number.isInteger(scene.tiles.version) || scene.tiles.version < 1) errors.push(`${path}.tiles.version: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
        if (typeof scene.tiles.manifest !== "string" || scene.tiles.manifest !== `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`) errors.push(`${path}.tiles.manifest: \u0645\u0633\u0627\u0631 \u063A\u064A\u0631 \u0622\u0645\u0646 \u0623\u0648 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D`);
        if (typeof scene.tiles.sourceHash !== "string" || !/^[a-f0-9]{64}$/.test(scene.tiles.sourceHash)) errors.push(`${path}.tiles.sourceHash: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629`);
      }
    }
  });
  const filmstrip = config.tourSettings?.filmstrip;
  if (!isObject(filmstrip) || typeof filmstrip.enabled !== "boolean" || !Array.isArray(filmstrip.order)) {
    errors.push("config.tourSettings.filmstrip: \u0625\u0639\u062F\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D");
  } else {
    rejectUnknown(filmstrip, /* @__PURE__ */ new Set(["enabled", "order", "hidden"]), "config.tourSettings.filmstrip", errors);
    const uniqueOrder = new Set(filmstrip.order);
    if (uniqueOrder.size !== sceneIds.size || filmstrip.order.length !== sceneIds.size || filmstrip.order.some((id) => !sceneIds.has(id))) {
      errors.push("config.tourSettings.filmstrip.order: \u064A\u062C\u0628 \u0623\u0646 \u064A\u062D\u062A\u0648\u064A \u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629");
    }
    if (filmstrip.hidden != null && (!Array.isArray(filmstrip.hidden) || new Set(filmstrip.hidden).size !== filmstrip.hidden.length || filmstrip.hidden.some((id) => !sceneIds.has(id)))) {
      errors.push("config.tourSettings.filmstrip.hidden: \u064A\u062C\u0628 \u0623\u0646 \u064A\u062D\u062A\u0648\u064A \u0645\u0639\u0631\u0651\u0641\u0627\u062A \u0645\u0634\u0627\u0647\u062F \u0641\u0631\u064A\u062F\u0629");
    }
  }
  const numbering = config.tourSettings?.sceneNumbering;
  if (numbering != null) {
    if (!isObject(numbering)) errors.push("config.tourSettings.sceneNumbering: \u0625\u0639\u062F\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D");
    else {
      rejectUnknown(numbering, /* @__PURE__ */ new Set(["enabled", "prefixMode", "language"]), "config.tourSettings.sceneNumbering", errors);
      if (typeof numbering.enabled !== "boolean") errors.push("config.tourSettings.sceneNumbering.enabled: \u0645\u0637\u0644\u0648\u0628");
      if (!["none", "scene"].includes(numbering.prefixMode)) errors.push("config.tourSettings.sceneNumbering.prefixMode: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
      if (!["auto", "ar", "en"].includes(numbering.language)) errors.push("config.tourSettings.sceneNumbering.language: \u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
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
    for (const key of ["sceneView", "thumbnailView"]) {
      if (scene[key] == null) continue;
      const view = scene[key];
      if (!isObject(view) || !finite(view.yaw) || !inRange(view.pitch, -Math.PI / 2, Math.PI / 2) || !inRange(view.zoom, 0, 100)) {
        errors.push(`config.scenes[${sceneIndex}].${key}: yaw \u0648pitch \u0648zoom \u0631\u0642\u0645\u064A\u0629 \u0648\u0645\u0637\u0644\u0648\u0628\u0629`);
      } else {
        rejectUnknown(view, /* @__PURE__ */ new Set(["yaw", "pitch", "zoom"]), `config.scenes[${sceneIndex}].${key}`, errors);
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
var issue = (code, severity, message, details = {}) => ({ code, severity, message, ...details });
function errorContext(message, scenes) {
  const match = message.match(/config\.scenes\[(\d+)\](?:\.links\[(\d+)\])?/);
  const sceneIndex = match ? Number(match[1]) : -1;
  const linkIndex = match?.[2] != null ? Number(match[2]) : null;
  const scene = scenes[sceneIndex];
  const link = linkIndex != null ? scene?.links?.[linkIndex] : null;
  return {
    ...scene?.id ? { sceneId: scene.id } : {},
    ...linkIndex != null ? { hotspotIndex: linkIndex } : {},
    ...link?.data?.hotspotId ? { hotspotId: link.data.hotspotId } : {}
  };
}
function findUnreachableCycles(unreachableIds, edges) {
  const unreachable = new Set(unreachableIds);
  const graph = new Map([...unreachable].map((id) => [id, []]));
  for (const edge of edges) if (unreachable.has(edge.sourceId) && unreachable.has(edge.targetId)) {
    graph.get(edge.sourceId).push(edge.targetId);
  }
  const cycles = [];
  const visited = /* @__PURE__ */ new Set();
  const active = /* @__PURE__ */ new Set();
  const stack = [];
  const walk = (id) => {
    visited.add(id);
    active.add(id);
    stack.push(id);
    for (const target of graph.get(id) || []) {
      if (!visited.has(target)) walk(target);
      else if (active.has(target)) {
        const cycle = stack.slice(stack.indexOf(target));
        if (cycle.length > 1 && !cycles.some((item) => item.slice().sort().join("|") === cycle.slice().sort().join("|"))) cycles.push(cycle);
      }
    }
    stack.pop();
    active.delete(id);
  };
  for (const id of unreachable) if (!visited.has(id)) walk(id);
  return cycles;
}
function analyzeTourConfiguration(config, { assets = [], thumbnailUrls = [] } = {}) {
  const base = validateTourConfiguration(config);
  const scenes = Array.isArray(config?.scenes) ? config.scenes.filter(isObject) : [];
  const sceneById = /* @__PURE__ */ new Map();
  for (const scene of scenes) if (typeof scene.id === "string" && !sceneById.has(scene.id)) sceneById.set(scene.id, scene);
  const startSceneId = scenes[0]?.id ?? null;
  const inbound = new Map([...sceneById.keys()].map((id) => [id, 0]));
  const outbound = new Map([...sceneById.keys()].map((id) => [id, 0]));
  const edges = [];
  const brokenLinks = [];
  const results = {
    errors: base.errors.map((message) => issue("schema", "error", message, errorContext(message, scenes))),
    warnings: [],
    info: []
  };
  const assetByUrl = new Map(assets.map((asset) => [asset.url, asset]));
  const existingThumbnailUrls = new Set(thumbnailUrls);
  const brokenSceneIds = /* @__PURE__ */ new Set();
  const numbering = config?.tourSettings?.sceneNumbering;
  const filmstrip = config?.tourSettings?.filmstrip;
  if (numbering?.enabled && Array.isArray(filmstrip?.order)) {
    const hidden = new Set(filmstrip.hidden || []);
    const visible = filmstrip.order.filter((id) => !hidden.has(id));
    if (new Set(visible).size !== visible.length) {
      results.errors.push(issue("duplicate-scene-number", "error", "\u062A\u0631\u0642\u064A\u0645 \u0627\u0644\u0632\u0627\u0626\u0631 \u063A\u064A\u0631 \u0645\u062A\u0633\u0644\u0633\u0644 \u0628\u0633\u0628\u0628 \u062A\u0643\u0631\u0627\u0631 \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0645\u0634\u0627\u0647\u062F."));
    }
  }
  for (const scene of scenes) {
    const extension = typeof scene.panorama === "string" ? scene.panorama.split("?")[0].match(/\.[^.\/]+$/)?.[0]?.toLowerCase() : null;
    if (extension && ![".jpg", ".jpeg", ".png", ".webp"].includes(extension)) {
      brokenSceneIds.add(scene.id);
      results.errors.push(issue("unsupported-panorama-format", "error", "\u062A\u0646\u0633\u064A\u0642 \u0635\u0648\u0631\u0629 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645.", { sceneId: scene.id }));
    }
    if (!scene.tiles) {
      results.warnings.push(issue("tiles-missing", "warning", "\u0644\u0645 \u062A\u064F\u0646\u0634\u0623 \u0628\u0644\u0627\u0637\u0627\u062A \u0644\u0644\u0645\u0634\u0647\u062F\u061B \u0633\u064A\u064F\u0633\u062A\u062E\u062F\u0645 \u0645\u0644\u0641 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0627\u0644\u0623\u0635\u0644\u064A.", { sceneId: scene.id }));
    } else {
      results.info.push(issue("tiles-configured", "info", `\u0627\u0644\u0645\u0634\u0647\u062F \u0645\u0639\u062F\u0651 \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0628\u0644\u0627\u0637\u0627\u062A (\u0627\u0644\u0625\u0635\u062F\u0627\u0631 ${scene.tiles.version}).`, { sceneId: scene.id }));
    }
    if (assets.length) {
      const asset = assetByUrl.get(scene.panorama);
      if (!asset) {
        brokenSceneIds.add(scene.id);
        results.errors.push(issue("missing-panorama", "error", "\u0645\u0644\u0641 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0645\u0641\u0642\u0648\u062F.", { sceneId: scene.id }));
      } else if (!asset.valid || !asset.width || !asset.height) {
        brokenSceneIds.add(scene.id);
        results.errors.push(issue("unreadable-panorama", "error", asset.error || "\u062A\u0639\u0630\u0651\u0631\u062A \u0642\u0631\u0627\u0621\u0629 \u0623\u0628\u0639\u0627\u062F \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627.", { sceneId: scene.id }));
      } else if (asset.equirectangular === false) {
        results.warnings.push(issue("panorama-ratio", "warning", "\u0646\u0633\u0628\u0629 \u0623\u0628\u0639\u0627\u062F \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0644\u064A\u0633\u062A 2:1.", { sceneId: scene.id }));
      }
      if (!existingThumbnailUrls.has(scene.thumbnail) && (!asset?.hasThumbnail || asset?.thumbnail !== scene.thumbnail)) {
        brokenSceneIds.add(scene.id);
        results.errors.push(issue("missing-thumbnail", "error", "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0645\u0641\u0642\u0648\u062F\u0629 \u0623\u0648 \u0644\u0627 \u062A\u0637\u0627\u0628\u0642 \u0627\u0644\u0645\u0634\u0647\u062F.", { sceneId: scene.id }));
      }
    }
    const ids = /* @__PURE__ */ new Set();
    (Array.isArray(scene.links) ? scene.links : []).forEach((link, hotspotIndex) => {
      if (!isObject(link) || link.data?.hotspotType === "information") return;
      const hotspotId = link.data?.hotspotId;
      if (!hotspotId) {
        results.warnings.push(issue("missing-hotspot-id", "warning", "\u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0644\u0627 \u062A\u0645\u0644\u0643 \u0645\u0639\u0631\u0651\u0641\u064B\u0627 \u062B\u0627\u0628\u062A\u064B\u0627 (\u0631\u0627\u0628\u0637 \u0642\u062F\u064A\u0645 \u0645\u062A\u0648\u0627\u0641\u0642).", { sceneId: scene.id, hotspotIndex }));
      } else if (ids.has(hotspotId)) {
        results.errors.push(issue("duplicate-hotspot-id", "error", "\u0645\u0639\u0631\u0651\u0641 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0645\u0643\u0631\u0631 \u062F\u0627\u062E\u0644 \u0627\u0644\u0645\u0634\u0647\u062F.", { sceneId: scene.id, hotspotIndex, hotspotId }));
      } else ids.add(hotspotId);
      const target = sceneById.get(link.nodeId);
      const self = link.nodeId === scene.id;
      const broken = !target || brokenSceneIds.has(link.nodeId);
      const edge = { sourceId: scene.id, targetId: link.nodeId, hotspotIndex, hotspotId, broken, self };
      edges.push(edge);
      if (self) results.errors.push(issue("self-link", "error", "\u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u062A\u0631\u062A\u0628\u0637 \u0628\u0627\u0644\u0645\u0634\u0647\u062F \u0646\u0641\u0633\u0647.", { sceneId: scene.id, hotspotIndex, hotspotId }));
      if (broken) {
        brokenLinks.push(edge);
        results.errors.push(issue("broken-link", "error", "\u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u062A\u0634\u064A\u0631 \u0625\u0644\u0649 \u0645\u0634\u0647\u062F \u0645\u0641\u0642\u0648\u062F \u0623\u0648 \u062A\u0627\u0644\u0641.", { sceneId: scene.id, hotspotIndex, hotspotId, targetSceneId: link.nodeId }));
      } else if (!self) {
        outbound.set(scene.id, (outbound.get(scene.id) || 0) + 1);
        inbound.set(link.nodeId, (inbound.get(link.nodeId) || 0) + 1);
      }
    });
  }
  for (const id of inbound.keys()) {
    inbound.set(id, 0);
    outbound.set(id, 0);
  }
  const brokenKeys = new Set(brokenLinks.map((edge) => `${edge.sourceId}:${edge.hotspotIndex}`));
  for (const edge of edges) {
    if (brokenSceneIds.has(edge.targetId)) edge.broken = true;
    const key = `${edge.sourceId}:${edge.hotspotIndex}`;
    if (edge.broken && !brokenKeys.has(key)) {
      brokenKeys.add(key);
      brokenLinks.push(edge);
      results.errors.push(issue("broken-link", "error", "\u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u062A\u0634\u064A\u0631 \u0625\u0644\u0649 \u0645\u0634\u0647\u062F \u0645\u0641\u0642\u0648\u062F \u0623\u0648 \u062A\u0627\u0644\u0641.", {
        sceneId: edge.sourceId,
        hotspotIndex: edge.hotspotIndex,
        hotspotId: edge.hotspotId,
        targetSceneId: edge.targetId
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
      reachable.add(edge.targetId);
      queue.push(edge.targetId);
    }
  }
  const unreachable = [...sceneById.keys()].filter((id) => id !== startSceneId && !reachable.has(id));
  const isolated = [...sceneById.keys()].filter((id) => (inbound.get(id) || 0) === 0 && (outbound.get(id) || 0) === 0);
  const deadEnds = [...sceneById.keys()].filter((id) => (inbound.get(id) || 0) > 0 && (outbound.get(id) || 0) === 0);
  for (const sceneId of unreachable) results.warnings.push(issue("unreachable-scene", "warning", "\u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0627\u0644\u0645\u0634\u0647\u062F \u0645\u0646 \u0645\u0634\u0647\u062F \u0627\u0644\u0628\u062F\u0627\u064A\u0629.", { sceneId }));
  for (const sceneId of isolated) results.warnings.push(issue("isolated-scene", "warning", "\u0627\u0644\u0645\u0634\u0647\u062F \u0645\u0639\u0632\u0648\u0644 \u0628\u0644\u0627 \u0631\u0648\u0627\u0628\u0637 \u062F\u062E\u0648\u0644 \u0623\u0648 \u062E\u0631\u0648\u062C.", { sceneId }));
  for (const sceneId of deadEnds) results.info.push(issue("dead-end-scene", "info", "\u0627\u0644\u0645\u0634\u0647\u062F \u0646\u0647\u0627\u064A\u0629 \u0645\u0633\u0627\u0631: \u0644\u0647 \u0631\u0648\u0627\u0628\u0637 \u062F\u062E\u0648\u0644 \u0648\u0644\u0627 \u064A\u0645\u0644\u0643 \u0631\u0648\u0627\u0628\u0637 \u062E\u0631\u0648\u062C.", { sceneId }));
  const unreachableCycles = findUnreachableCycles(unreachable, edges);
  for (const cycle of unreachableCycles) results.warnings.push(issue("unreachable-cycle", "warning", `\u0645\u062C\u0645\u0648\u0639\u0629 \u062F\u0627\u0626\u0631\u064A\u0629 \u063A\u064A\u0631 \u0645\u062A\u0635\u0644\u0629 \u0628\u0645\u0634\u0647\u062F \u0627\u0644\u0628\u062F\u0627\u064A\u0629: ${cycle.join(" \u2192 ")}.`, { sceneId: cycle[0], sceneIds: cycle }));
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
      unreachableSceneCount: unreachable.length
    }
  };
}

export {
  __commonJS,
  __toESM,
  TOUR_CONFIG_VERSION,
  HOTSPOT_ANGLE_MAX,
  validateTourConfiguration,
  cloneTourConfiguration,
  analyzeTourConfiguration
};
