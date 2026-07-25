import assert from "node:assert/strict";
import test from "node:test";

import {
  canUpgradeFromMeasurements,
  createAdaptivePolicy,
  selectSufficientLevel,
} from "../src/beit-nhar-8/adaptive-panorama.js";

const levels = [
  { width: 2048, height: 1024 },
  { width: 4096, height: 2048 },
  { width: 8192, height: 4096 },
];

test("normal DPR 1 desktop selects the smallest sufficient level", () => {
  const selected = selectSufficientLevel(levels, {
    viewportWidth: 1280,
    viewportHeight: 720,
    hFov: 121.3,
    vFov: 90,
    selectionScale: 0.9,
    maximumLevel: 2,
  });
  assert.equal(selected.index, 1);
});

test("strong zoom selects 8K without changing camera zoom", () => {
  const selected = selectSufficientLevel(levels, {
    viewportWidth: 1280,
    viewportHeight: 720,
    hFov: 51.4,
    vFov: 30,
    selectionScale: 0.9,
    maximumLevel: 2,
  });
  assert.equal(selected.index, 2);
});

test("Save-Data caps initial quality and request concurrency", () => {
  const policy = createAdaptivePolicy({
    dpr: 2,
    effectiveType: "4g",
    downlink: 10,
    rtt: 40,
    saveData: true,
    deviceMemory: 8,
    hardwareConcurrency: 8,
  }, 3);
  assert.equal(policy.maximumLevel, 1);
  assert.equal(policy.concurrency, 4);
  assert.equal(policy.preloadPolicy, "thumbnail-only");
});

test("measured throughput can release a slow-hint cap", () => {
  assert.equal(canUpgradeFromMeasurements([
    { bytes: 120_000, durationMs: 90, decodeMs: 24 },
    { bytes: 130_000, durationMs: 100, decodeMs: 28 },
  ]), true);
  assert.equal(canUpgradeFromMeasurements([
    { bytes: 120_000, durationMs: 900, decodeMs: 24 },
    { bytes: 130_000, durationMs: 1000, decodeMs: 28 },
  ]), false);
});
