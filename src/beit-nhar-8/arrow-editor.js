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

/* ---------------------------------------------------------------------------
 * 1) طبقة البيانات — NODES هي المصدر الوحيد للحقيقة.
 *    كل مشهد يدعم صفر أو رابطًا واحدًا أو عدة روابط.
 * ------------------------------------------------------------------------- */
function createTourModel(nodes, tourSettings) {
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

    /** يغيّر الوجهة فقط؛ يبقي position وdata.destinationView كما هما. */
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
      return model.listLinks(nodeId)[index]?.data?.destinationView ?? null;
    },

    setDestinationView(nodeId, index, view) {
      const link = model.listLinks(nodeId)[index];
      if (!link) return null;
      if (!link.data) link.data = {};
      link.data.destinationView = view;
      return link;
    },

    clearDestinationView(nodeId, index) {
      const link = model.listLinks(nodeId)[index];
      if (!link?.data) return false;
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
        angle:
          link?.data?.hotspotAngle ?? (style === "ring" && ground ? 45 : 0),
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
        link.data.hotspotAngle = appearance.angle;
      }
      return link;
    },

    getInitialView(nodeId) {
      return model.getNode(nodeId)?.initialView ?? null;
    },

    setInitialView(nodeId, view) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      node.initialView = view;
      return view;
    },

    clearInitialView(nodeId) {
      const node = model.getNode(nodeId);
      if (!node?.initialView) return false;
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
          hotspotStyle: appearance.style || "filled",
          hotspotSize: appearance.size || 34,
          hotspotGround: appearance.ground ?? true,
          hotspotOrientation: appearance.orientation || "vertical",
          hotspotAngle: appearance.angle ?? 0,
        },
      });
      return links.length - 1;
    },

    removeLink(nodeId, index) {
      const links = model.listLinks(nodeId);
      if (index < 0 || index >= links.length) return false;
      links.splice(index, 1);
      return true;
    },

    /** صيغة جاهزة للّصق داخل NODES في viewer.js */
    serializeNode(nodeId) {
      const node = model.getNode(nodeId);
      const links = model.listLinks(nodeId);
      const initial = node?.initialView;
      const initialLine = initial
        ? `initialView: { yaw: "${initial.yaw}", pitch: "${initial.pitch}", zoom: ${initial.zoom} },\n    `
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
          const view = l.data?.destinationView;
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
            view
              ? `destinationView: { yaw: "${view.yaw}", pitch: "${view.pitch}" }`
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
      const global = tourSettings.nadirCover;
      const header = `const TOUR_SETTINGS = { nadirCover: { enabled: ${global.enabled}, diameter: ${global.diameter}, mode: "${global.mode || "solid"}", color: "${global.color || "#000000"}", blurStrength: ${global.blurStrength ?? 12}, feather: ${global.feather ?? 8} } };`;
      return `${header}\n\n${nodes.map((n) => `// ${n.id}\n${model.serializeNode(n.id)}`).join("\n\n")}`;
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

function createPanel({ viewer, tour, model, nav, nadirCover }) {
  let selectedIndex = 0;
  let hotspotVariant = "filled";
  let hotspotSize = 34;
  let ringOnGround = true;
  let hotspotOrientation = "vertical";
  let hotspotAngle = 0;
  let previewing = false;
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
        <button type="button" data-ae="preview">معاينة كزائر</button>
        <button type="button" class="ae-min" title="طيّ">–</button>
      </div>
    </div>
    <div class="ae-body">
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
        <button type="button" data-ae="delete-hotspot">حذف المحددة</button>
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
          <input type="range" data-ae="angle" min="0" max="90" step="1" value="0" aria-label="زاوية الاتجاه">
          <span>90° أرضي</span>
          <output data-ae="angle-out">0°</output>
        </label>
      </div>

      <div class="ae-sep">اتجاه الوصول للمشهد الهدف</div>
      <div class="ae-row"><span>محفوظ</span><b data-ae="dest">— (سلوك PSV الافتراضي)</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="dest-set">اضبط اتجاه الوصول</button>
        <button type="button" data-ae="dest-clear">مسح</button>
      </div>
      <div class="ae-capture" data-ae="capture" hidden>
        <p>وجّه الكاميرا كما تريد أن يراها الزائر عند وصوله، ثم احفظ.</p>
        <div class="ae-actions">
          <button type="button" data-ae="dest-save">احفظ اتجاه الوصول</button>
          <button type="button" data-ae="dest-cancel">إلغاء</button>
        </div>
      </div>

      <div class="ae-sep">العرض الابتدائي للمشهد</div>
      <div class="ae-row"><span>المحفوظ</span><b data-ae="initial-view">—</b></div>
      <p class="ae-hint">دوّر المشهد واضبط التقريب، ثم استخدم العرض الحالي.</p>
      <div class="ae-actions">
        <button type="button" data-ae="initial-use">استخدم العرض الحالي</button>
        <button type="button" data-ae="initial-preview">معاينة</button>
        <button type="button" data-ae="initial-reset">إعادة ضبط</button>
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
        <button type="button" data-ae="copy-all">نسخ الجولة كاملة</button>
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

  const crosshair = document.createElement("div");
  crosshair.id = "ae-crosshair";
  viewer.container.appendChild(crosshair);

  const $ = (name) => panel.querySelector(`[data-ae="${name}"]`);
  const els = {
    node: $("node"),
    cursor: $("cursor"),
    center: $("center"),
    link: $("link"),
    hotspots: $("hotspots"),
    out: $("out"),
    note: $("note"),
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
    ringControls: $("ring-controls"),
    ringGround: $("ring-ground"),
    preview: $("preview"),
    source: $("source"),
    target: $("target"),
    scenes: $("scenes"),
    initialView: $("initial-view"),
    initialPreview: $("initial-preview"),
    initialReset: $("initial-reset"),
    deleteHotspot: $("delete-hotspot"),
    orientationControls: $("orientation-controls"),
    orientation: $("orientation"),
    angle: $("angle"),
    angleOut: $("angle-out"),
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

  /* حالة التقاط اتجاه الوصول:
   * { sourceNodeId, linkIndex, targetNodeId } أثناء وجود المستخدم في المشهد الهدف. */
  let capturing = null;
  let deletePending = null;
  let colorPicking = null;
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
    els.deleteHotspot.textContent =
      deletePending === `${nodeId}:${selectedIndex}` ? "تأكيد الحذف" : "حذف المحددة";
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
            data-scene-id="${scene.id}" aria-pressed="${active}"${hasSelection ? "" : " disabled"}>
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
    els.size.value = String(hotspotSize);
    els.sizeOut.value = `${hotspotSize}px`;
    els.sizeMinus.disabled = !hasSelection || hotspotSize <= 20;
    els.sizePlus.disabled = !hasSelection || hotspotSize >= 90;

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
        ? `yaw ${v.yaw} · pitch ${v.pitch}`
        : "— (سلوك PSV الافتراضي)";
      els.destSet.disabled = !hasSelection;
      els.destClear.disabled = !v;
    }

    syncRenderedHotspots();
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

  /* ---- الأحداث ---- */

  function setPreviewMode(value) {
    previewing = value;
    nav.setPreviewing(value);
    document.body.classList.toggle("ae-preview", value);
    previewExit.hidden = !value;
    if (!value) render();
  }

  els.preview.addEventListener("click", () => setPreviewMode(true));
  previewExit.addEventListener("click", () => setPreviewMode(false));
  document.addEventListener("keydown", (event) => {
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
      hotspot.style.setProperty(
        "--bn8-hotspot-tilt",
        `${+((appearance.angle * 0.72).toFixed(2))}deg`
      );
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
  }

  /* PSV يعيد إنشاء عناصر الروابط عند تغيير المشهد أو تحديث عقدة. */
  const hotspotObserver = new MutationObserver(() => {
    syncRenderedHotspots();
  });
  hotspotObserver.observe(viewer.container, { childList: true, subtree: true });

  syncRenderedHotspots();

  viewer.container.addEventListener(
    "click",
    (event) => {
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

  els.ringGround.addEventListener("change", () => {
    ringOnGround = els.ringGround.checked;
    applySelectedAppearance();
  });

  els.orientation.addEventListener("change", () => {
    hotspotOrientation = els.orientation.value;
    hotspotAngle =
      hotspotOrientation === "vertical" ? 0 : hotspotOrientation === "horizontal" ? 90 : 45;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}°`;
    applySelectedAppearance();
  });

  els.angle.addEventListener("input", () => {
    hotspotAngle = Number(els.angle.value);
    hotspotOrientation =
      hotspotAngle === 0 ? "vertical" : hotspotAngle === 90 ? "horizontal" : "angled";
    els.orientation.value = hotspotOrientation;
    els.angleOut.value = `${hotspotAngle}°`;
    applySelectedAppearance();
  });

  function applyInitialView(nodeId) {
    const view = model.getInitialView(nodeId);
    if (!view) return false;
    viewer.rotate({ yaw: view.yaw, pitch: view.pitch });
    viewer.zoom(view.zoom);
    return true;
  }

  $("initial-use").addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    const position = viewer.getPosition();
    model.setInitialView(nodeId, {
      yaw: `${norm360(toDeg(position.yaw))}deg`,
      pitch: `${toDeg(position.pitch)}deg`,
      zoom: +viewer.getZoomLevel().toFixed(1),
    });
    const settings = model.getSceneSettings(nodeId);
    settings.zoom.initial = +viewer.getZoomLevel().toFixed(1);
    model.setSceneSettings(nodeId, settings);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    render();
    note("حُفظ العرض الابتدائي لهذا المشهد.");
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
    selectedIndex = Number(els.link.value) || 0;
    render();
  });

  els.hotspots.addEventListener("click", (event) => {
    const button = event.target.closest("[data-hotspot-index]");
    if (!button) return;
    deletePending = null;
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
    selectedIndex = model.addLink(
      nodeId,
      targetNodeId,
      {
        yaw: `${norm360(toDeg(position.yaw))}deg`,
        pitch: `${toDeg(position.pitch)}deg`,
      },
      { style: "filled", size: 34, ground: true }
    );
    persistHotspots(model.nodes);
    tour.updateNode({ id: nodeId, links: model.listLinks(nodeId) });
    render();
    note("أُضيفت نقطة انتقال جديدة في مركز العرض الحالي.");
  });

  els.deleteHotspot.addEventListener("click", () => {
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    const deleteKey = `${nodeId}:${selectedIndex}`;
    if (deletePending !== deleteKey) {
      deletePending = deleteKey;
      els.deleteHotspot.textContent = "تأكيد الحذف";
      note(`اضغط «تأكيد الحذف» لحذف نقطة ${selectedIndex + 1}.`);
      return;
    }
    deletePending = null;
    model.removeLink(nodeId, selectedIndex);
    selectedIndex = Math.max(0, selectedIndex - 1);
    persistHotspots(model.nodes);
    tour.updateNode({ id: nodeId, links: model.listLinks(nodeId) });
    render();
    note("حُذفت نقطة الانتقال.");
  });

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
    model.setDestinationView(capturing.sourceNodeId, capturing.linkIndex, {
      yaw: `${norm360(toDeg(p.yaw))}deg`,
      pitch: `${toDeg(p.pitch)}deg`,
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
    selectedIndex = 0;
    applySceneSettings(currentNodeId());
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

  return { note, render, setPreviewMode };
}

/* ---------------------------------------------------------------------------
 * نقطة الدخول
 * ------------------------------------------------------------------------- */
export function initArrowEditor({ viewer, tour, nodes, tourSettings, nadirCover }) {
  loadStyles();
  loadInitialViews(nodes);
  loadHotspots(nodes);
  loadSceneSettings(nodes);
  loadNadirSettings(nodes, tourSettings);

  const model = createTourModel(nodes, tourSettings);

  // مرجع مؤجّل حتى تُنشأ اللوحة، لأن الحارس يحتاج note() منها.
  let panel = null;
  const nav = createNavigationGuard(viewer, tour, () =>
    panel?.note('التنقل معطّل هنا — استخدم زر "انتقل لهذا المشهد".')
  );

  panel = createPanel({ viewer, tour, model, nav, nadirCover });
  nadirCover.update();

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
