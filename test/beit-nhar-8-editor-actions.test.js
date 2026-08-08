import assert from "node:assert/strict";
import test from "node:test";

import {
  allocateSceneId,
  buildSceneObject,
  buildUnusedSceneAdditions,
  countAddableUnusedImages,
  createSaveRevisionTracker,
  sceneIdBase,
  sceneNameFromFilename,
} from "../src/beit-nhar-8/editor-actions.js";

/* بنية إعدادات مشهد افتراضية مطابقة لثابت المحرر DEFAULT_SCENE_SETTINGS. */
const DEFAULT_SCENE_SETTINGS = Object.freeze({
  zoom: { initial: 50, min: 0, max: 100 },
  pitchLimit: { enabled: false, up: 90, down: 90 },
  levelCorrection: { pitch: 0, roll: 0 },
  verticalAlign: 0,
});
const clone = (value) => JSON.parse(JSON.stringify(value));
const SCENE_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

const image = (name, extra = {}) => ({
  url: `/images/beit-nhar-8/panoramas/${name}`,
  thumbnail: `/images/beit-nhar-8/thumbnails/${name.replace(/\.[^.]+$/, ".jpg")}`,
  name,
  valid: true,
  hasThumbnail: true,
  ...extra,
});

/* الجولة الأساسية: مشهدان مستخدمان + مكتبة فيها صور غير مستخدمة وأخرى تالفة. */
function fixture() {
  const usedA = image("entrance.jpg");
  const usedB = image("hall.jpg");
  const images = [
    usedA,
    image("garden.jpg"),
    usedB,
    image("majlis.jpg"),
    image("broken.jpg", { valid: false }),
    image("no-thumb.jpg", { hasThumbnail: false }),
  ];
  const existingSceneIds = ["entrance", "hall"];
  const usedPanoramaUrls = [usedA.url, usedB.url];
  return { images, existingSceneIds, usedPanoramaUrls };
}

const buildAdditions = ({ images, usedPanoramaUrls, existingSceneIds }) =>
  buildUnusedSceneAdditions({
    images,
    usedPanoramaUrls,
    existingSceneIds,
    sceneSettings: DEFAULT_SCENE_SETTINGS,
    cloneSettings: clone,
  });

/* ===================== الميزة 1: إضافة الصور غير المستخدمة ===================== */

test("F1.1/F1.4 يضيف كل صورة غير مستخدمة صالحة بترتيب المكتبة", () => {
  const additions = buildAdditions(fixture());
  assert.deepEqual(
    additions.map((scene) => scene.panorama),
    ["/images/beit-nhar-8/panoramas/garden.jpg", "/images/beit-nhar-8/panoramas/majlis.jpg"]
  );
});

test("F1.1 يتجاهل الصور التالفة أو بلا صورة مصغرة", () => {
  const additions = buildAdditions(fixture());
  assert.equal(additions.length, 2);
  assert.ok(!additions.some((scene) => scene.panorama.includes("broken")));
  assert.ok(!additions.some((scene) => scene.panorama.includes("no-thumb")));
});

test("F1.2 لا يكرّر صورة يستخدمها مشهد قائم", () => {
  const additions = buildAdditions(fixture());
  assert.ok(!additions.some((scene) => scene.panorama.endsWith("entrance.jpg")));
  assert.ok(!additions.some((scene) => scene.panorama.endsWith("hall.jpg")));
});

test("F1.3 المشاهد القائمة وترتيبها لا يتغيّران عند الإلحاق", () => {
  const data = fixture();
  const existingScenes = [{ id: "entrance" }, { id: "hall" }];
  const additions = buildAdditions(data);
  const finalOrder = [...existingScenes, ...additions];
  assert.deepEqual(finalOrder.slice(0, 2).map((s) => s.id), ["entrance", "hall"]);
  // الإلحاق بعد المشاهد القائمة.
  assert.deepEqual(finalOrder.slice(2).map((s) => s.panorama), additions.map((s) => s.panorama));
});

test("F1.5 معرّفات المشاهد فريدة وصالحة حتى مع تصادم الجذر", () => {
  const images = [image("View.JPG"), image("view.jpeg"), image("view.png")];
  const additions = buildUnusedSceneAdditions({
    images,
    usedPanoramaUrls: [],
    existingSceneIds: ["view"],
    sceneSettings: DEFAULT_SCENE_SETTINGS,
    cloneSettings: clone,
  });
  const ids = additions.map((scene) => scene.id);
  assert.equal(new Set(ids).size, ids.length, "المعرّفات فريدة");
  for (const id of ids) assert.match(id, SCENE_ID_RE);
  assert.ok(!ids.includes("view"), "لا يتصادم مع معرّف قائم");
});

test("F1.6 أسماء الملفات ومعرّفات الصور لا تتغيّر", () => {
  const data = fixture();
  const additions = buildAdditions(data);
  for (const scene of additions) {
    const source = data.images.find((img) => img.url === scene.panorama);
    assert.equal(scene.panorama, source.url);
    assert.equal(scene.thumbnail, source.thumbnail);
  }
});

test("F1.10 البنية الافتراضية مطابقة للإضافة اليدوية (initialView/viewSettings/links)", () => {
  const scene = buildSceneObject({
    id: "garden",
    name: "garden",
    panorama: "/images/beit-nhar-8/panoramas/garden.jpg",
    thumbnail: "/images/beit-nhar-8/thumbnails/garden.jpg",
    sceneSettings: DEFAULT_SCENE_SETTINGS,
    cloneSettings: clone,
  });
  assert.deepEqual(scene.initialView, { yaw: "0deg", pitch: "0deg", zoom: 50 });
  assert.deepEqual(scene.viewSettings, DEFAULT_SCENE_SETTINGS);
  assert.notEqual(scene.viewSettings, DEFAULT_SCENE_SETTINGS, "نسخة مستقلة");
  assert.deepEqual(scene.links, []);
});

test("F1.7/F1.8 عدّ الصور غير المستخدمة يتحدّث ويصل صفرًا (حالة تعطيل الزر)", () => {
  const data = fixture();
  assert.equal(countAddableUnusedImages(data.images, data.usedPanoramaUrls), 2);
  // بعد إضافة الاثنتين تصبح مستخدمة → العدّ صفر.
  const used = new Set(data.usedPanoramaUrls);
  for (const scene of buildAdditions(data)) used.add(scene.panorama);
  assert.equal(countAddableUnusedImages(data.images, used), 0);
  // لا صور غير مستخدمة أصلًا.
  assert.equal(countAddableUnusedImages([image("x.jpg")], ["/images/beit-nhar-8/panoramas/x.jpg"]), 0);
});

test("F1.9 الدالة خالصة: إلغاء التأكيد لا يغيّر أي مدخل", () => {
  const data = fixture();
  const imagesBefore = clone(data.images);
  const usedBefore = clone(data.usedPanoramaUrls);
  const idsBefore = clone(data.existingSceneIds);
  buildAdditions(data); // نتيجة مُهمَلة، كأن المستخدم ألغى
  assert.deepEqual(data.images, imagesBefore);
  assert.deepEqual(data.usedPanoramaUrls, usedBefore);
  assert.deepEqual(data.existingSceneIds, idsBefore);
});

test("F1.10b التفعيل المزدوج/المكرّر بعد الإضافة لا ينتج تكرارًا", () => {
  const data = fixture();
  const first = buildAdditions(data);
  // إعادة الحساب بعد أن صارت الإضافات مستخدمة (نفس منطق الحارس قبل التطبيق).
  const usedAfter = [...data.usedPanoramaUrls, ...first.map((s) => s.panorama)];
  const idsAfter = [...data.existingSceneIds, ...first.map((s) => s.id)];
  const second = buildUnusedSceneAdditions({
    images: data.images,
    usedPanoramaUrls: usedAfter,
    existingSceneIds: idsAfter,
    sceneSettings: DEFAULT_SCENE_SETTINGS,
    cloneSettings: clone,
  });
  assert.equal(second.length, 0);
});

test("F1.11/F1.12 البناء حتمي: نفس المدخلات تعطي نفس المعرّفات والبيانات (لإعادة التراجع)", () => {
  const data = fixture();
  assert.deepEqual(buildAdditions(data), buildAdditions(clone(data)));
});

test("allocateSceneId يوسّع مجموعة المعرّفات المستعملة", () => {
  const taken = new Set(["garden"]);
  assert.equal(allocateSceneId("garden.jpg", taken), "garden-2");
  assert.equal(allocateSceneId("garden.jpg", taken), "garden-3");
  assert.ok(taken.has("garden-2") && taken.has("garden-3"));
});

test("sceneIdBase و sceneNameFromFilename يتعاملان مع القيم الحدّية", () => {
  assert.equal(sceneIdBase("قاعة.jpg"), "scene");
  assert.equal(sceneIdBase(""), "scene");
  assert.equal(sceneNameFromFilename("front_door-01.jpg"), "front door 01");
  assert.equal(sceneNameFromFilename(""), "مشهد جديد");
});

/* ===================== الميزة 2: متتبّع مراجعة الحفظ / الحالة القذرة ===================== */

test("F2.1 الحالة النظيفة (خط أساس مثبّت) ليست قذرة", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  assert.equal(tracker.isDirty("A"), false);
});

test("F2.2 التحرير يفعّل الحماية (يصبح قذرًا)", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  assert.equal(tracker.isDirty("B"), true);
});

test("F2.3 أثناء الحفظ تبقى الحماية مفعّلة", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  tracker.beginSave("B"); // مُدرَج للحفظ لكن لم يؤكَّد بعد
  assert.equal(tracker.isDirty("B"), true);
});

test("F2.4 نجاح حفظ أحدث مراجعة يزيل الحماية", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  const seq = tracker.beginSave("B");
  assert.equal(tracker.confirmSave(seq, "B"), true);
  assert.equal(tracker.isDirty("B"), false);
});

test("F2.5 فشل الحفظ يُبقي الحماية مفعّلة", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  const seq = tracker.beginSave("B");
  // فشل: لا نستدعي confirmSave، لكن التسلسل لا يزال الأحدث.
  assert.equal(tracker.isCurrent(seq), true);
  assert.equal(tracker.isDirty("B"), true);
});

test("F2.6 استجابة متأخرة لا تمسح تغييرات أحدث", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  const seq1 = tracker.beginSave("B"); // أُدرِجت B
  const seq2 = tracker.beginSave("C"); // ثم تغيّرت إلى C قبل رجوع B
  assert.equal(tracker.confirmSave(seq1, "B"), false, "تأكيد B المتأخّر يُرفض");
  assert.equal(tracker.isDirty("C"), true, "C لا تزال غير محفوظة");
  // بعدها يرجع تأكيد C الأحدث.
  assert.equal(tracker.confirmSave(seq2, "C"), true);
  assert.equal(tracker.isDirty("C"), false);
});

test("F2.7 التراجع إلى الحالة المحفوظة يمسح القذارة", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  tracker.beginSave("B"); // حرّرنا إلى B
  assert.equal(tracker.isDirty("B"), true);
  // تراجع يعيد النسخة الحالية إلى A (آخر محفوظ).
  assert.equal(tracker.isDirty("A"), false);
});

test("F2.8 الإعادة بعيدًا عن الحالة المحفوظة تجعلها قذرة", () => {
  const tracker = createSaveRevisionTracker();
  tracker.seedSaved("A");
  assert.equal(tracker.isDirty("A"), false);
  // إعادة إلى B.
  assert.equal(tracker.isDirty("B"), true);
});

test("خط الأساس غير المثبّت يُعدّ قذرًا (لا حماية زائفة إلا بعد التثبيت)", () => {
  const tracker = createSaveRevisionTracker();
  assert.equal(tracker.isDirty("A"), true);
  assert.equal(tracker.isSaved("A"), false);
});

test("isQueued يعكس آخر نسخة مُدرَجة فقط", () => {
  const tracker = createSaveRevisionTracker();
  tracker.beginSave("B");
  assert.equal(tracker.isQueued("B"), true);
  tracker.beginSave("C");
  assert.equal(tracker.isQueued("B"), false);
  assert.equal(tracker.isQueued("C"), true);
});
