const SLOW_TYPES = new Set(["slow-2g", "2g"]);

function finite(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function readAdaptiveHints(scope = globalThis) {
  const navigator = scope.navigator || {};
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
  return {
    dpr: clamp(finite(scope.devicePixelRatio, 1), 1, 3),
    effectiveType: typeof connection.effectiveType === "string" ? connection.effectiveType : "unknown",
    downlink: finite(connection.downlink, null),
    rtt: finite(connection.rtt, null),
    saveData: connection.saveData === true,
    deviceMemory: finite(navigator.deviceMemory, null),
    hardwareConcurrency: finite(navigator.hardwareConcurrency, null),
  };
}

export function createAdaptivePolicy(hints, levelCount) {
  const weakDevice =
    (hints.deviceMemory != null && hints.deviceMemory <= 2) ||
    (hints.hardwareConcurrency != null && hints.hardwareConcurrency <= 4);
  const constrainedNetwork =
    SLOW_TYPES.has(hints.effectiveType) ||
    (hints.downlink != null && hints.downlink < 2);
  const moderateNetwork =
    hints.effectiveType === "3g" ||
    (hints.downlink != null && hints.downlink < 5);

  let concurrency = 8;
  if (hints.saveData || constrainedNetwork || weakDevice) concurrency = 4;
  else if (moderateNetwork || hints.dpr > 1.5) concurrency = 6;

  let selectionScale = clamp(hints.dpr, 1, 2) * 0.9;
  let maximumLevel = Math.max(0, levelCount - 1);
  let reason = `display target ${selectionScale.toFixed(2)}× CSS pixels`;

  if (hints.saveData) {
    selectionScale = 0.75;
    maximumLevel = Math.min(1, maximumLevel);
    reason = "Save-Data: conservative initial quality";
  } else if (constrainedNetwork) {
    selectionScale = 0.8;
    maximumLevel = Math.min(1, maximumLevel);
    reason = "slow connection hint: measured upgrade permitted";
  } else if (moderateNetwork || weakDevice) {
    selectionScale = Math.min(1, selectionScale);
    reason = moderateNetwork
      ? "moderate connection hint: one-device-pixel target"
      : "limited device hint: one-device-pixel target";
  }

  return {
    concurrency,
    maximumLevel,
    preloadPolicy: "thumbnail-only",
    reason,
    selectionScale,
    speculativeMargin: 0,
  };
}

export function selectSufficientLevel(levels, requirements) {
  const scale = finite(requirements.selectionScale, 1);
  const maximumLevel = clamp(
    finite(requirements.maximumLevel, levels.length - 1),
    0,
    Math.max(0, levels.length - 1)
  );
  const requiredWidth = Math.max(1, requirements.viewportWidth * scale);
  const requiredHeight = Math.max(1, requirements.viewportHeight * scale);

  let selected = maximumLevel;
  for (let index = 0; index <= maximumLevel; index += 1) {
    const level = levels[index];
    const horizontalPixels = (level.width / 360) * requirements.hFov;
    const verticalPixels = (level.height / 180) * requirements.vFov;
    if (horizontalPixels >= requiredWidth && verticalPixels >= requiredHeight) {
      selected = index;
      break;
    }
  }

  const level = levels[selected];
  return {
    index: selected,
    width: level.width,
    height: level.height,
    horizontalPixels: (level.width / 360) * requirements.hFov,
    verticalPixels: (level.height / 180) * requirements.vFov,
    requiredWidth,
    requiredHeight,
  };
}

export function canUpgradeFromMeasurements(samples) {
  const successful = samples.filter((sample) =>
    sample.bytes > 0 && sample.durationMs > 0 && sample.decodeMs >= 0
  );
  if (successful.length < 2) return false;
  const recent = successful.slice(-4);
  const throughputMbps = recent.reduce(
    (sum, sample) => sum + (sample.bytes * 8) / sample.durationMs / 1000,
    0
  ) / recent.length;
  const decodeMs = recent.reduce((sum, sample) => sum + sample.decodeMs, 0) / recent.length;
  return throughputMbps >= 8 && decodeMs <= 80;
}

export function cachePolicyRecommendations() {
  return {
    html: "public, max-age=0, must-revalidate",
    javascript: "public, max-age=31536000, immutable (hashed files); revalidate stable entry names",
    css: "public, max-age=31536000, immutable (hashed files); revalidate stable entry names",
    tourConfig: "public, max-age=0, must-revalidate",
    thumbnails: "public, max-age=31536000, immutable when content-addressed/versioned",
    preview: "public, max-age=31536000, immutable",
    manifest: "public, max-age=300, must-revalidate",
    tiles: "public, max-age=31536000, immutable",
    fallbackPanorama: "public, max-age=31536000, immutable; controlled derivative only",
  };
}
