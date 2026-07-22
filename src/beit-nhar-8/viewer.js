import { Viewer } from "@photo-sphere-viewer/core";
import { VirtualTourPlugin } from "@photo-sphere-viewer/virtual-tour-plugin";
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

const imageBase = "/images/beit-nhar-8/test";

/* إعداد مشترك مع المحرر ويُضمّن في التصدير. يبقى الغطاء معطّلًا حتى يختار
 * المستخدم تفعيله ثم يلصق الإعداد المصدّر في هذا المصدر. */
const TOUR_SETTINGS = {
  nadirCover: {
    enabled: false,
    diameter: 24,
    mode: "solid",
    color: "#000000",
    blurStrength: 12,
    feather: 8,
  },
};

/* ---------------------------------------------------------------------------
 * تعريف الجولة — المصدر الوحيد لبيانات المشاهد والروابط.
 * كل مشهد يدعم صفر أو رابطًا واحدًا أو عدة روابط في مصفوفة links.
 * استخدم وضع التحرير (‎?edit=1‎) لاستخراج قيم yaw/pitch بدل تخمينها.
 * ------------------------------------------------------------------------- */
const NODES = [
  {
    id: "scene-1",
    name: "المشهد الأول",
    panorama: `${imageBase}/scene-1.jpg`,
    links: [
      {
        nodeId: "scene-2",
        position: {
          yaw: "300deg",
          pitch: "-5deg",
        },
      },
    ],
  },
  {
    id: "scene-2",
    name: "المشهد الثاني",
    panorama: `${imageBase}/scene-2.jpg`,
    links: [
      {
        nodeId: "scene-1",
        position: {
          yaw: "180.78deg",
          pitch: "-21.82deg",
        },
      },
    ],
  },
];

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

const viewer = new Viewer({
  container: document.querySelector("#viewer"),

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
            el.style.setProperty("--bn8-hotspot-tilt", `${angle * 0.72}deg`);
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
        const destinationView = fromLink?.data?.destinationView;
        const resolvedView = destinationView || toNode.initialView;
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
if (new URLSearchParams(location.search).get("edit") === "1") {
  import("./arrow-editor.js").then(({ initArrowEditor }) => {
    initArrowEditor({
      viewer,
      tour,
      nodes: NODES,
      tourSettings: TOUR_SETTINGS,
      nadirCover,
    });
  });
}
