/* ---------------------------------------------------------------------------
 * دوال منطقية خالصة لمحرر Beit Nhar 8 — قابلة للاختبار خارج المتصفح.
 *
 * تضم:
 *   - توليد معرّفات وأسماء المشاهد من أسماء الملفات (نفس قواعد المحرر الحالية).
 *   - بناء كائن مشهد بالبنية الافتراضية نفسها التي تُنشأ بها المشاهد يدويًا.
 *   - تجميع الصور غير المستخدمة القابلة للتحويل إلى مشاهد (ميزة الإضافة الجماعية).
 *   - متتبّع مراجعة الحفظ: مصدر الحقيقة الوحيد لحالة "تغييرات غير محفوظة"
 *     مقابل آخر نسخة أكّدها الخادم، مع حماية من الاستجابات المتأخرة.
 *
 * لا يعتمد هذا الملف على DOM أو window أو fetch، فيمكن استيراده في node --test.
 * ------------------------------------------------------------------------- */

/** الجذر الآمن لمعرّف المشهد المشتق من اسم الملف (نفس منطق uniqueSceneId القديم). */
export function sceneIdBase(filename) {
  return String(filename || "scene")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "scene";
}

/**
 * يخصّص معرّف مشهد فريدًا صالحًا انطلاقًا من اسم الملف، ويضيفه إلى مجموعة
 * المعرّفات المستعملة `takenIds` حتى تبقى الدُفعة كلها فريدة داخليًا.
 */
export function allocateSceneId(filename, takenIds) {
  const base = sceneIdBase(filename);
  let id = base;
  let suffix = 2;
  while (takenIds.has(id)) id = `${base}-${suffix++}`;
  takenIds.add(id);
  return id;
}

/** اسم مشهد مقروء مشتق من اسم الملف (نفس منطق pathName القديم). */
export function sceneNameFromFilename(filename) {
  return String(filename || "مشهد جديد")
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim() || "مشهد جديد";
}

/**
 * يبني كائن مشهد جديد بالبنية والإعدادات الافتراضية نفسها المستعملة عند
 * الإضافة اليدوية عبر الواجهة الحالية. لا يعدّل اسم الملف ولا مسار الصورة.
 */
export function buildSceneObject({
  id,
  name,
  panorama,
  thumbnail,
  sceneSettings,
  cloneSettings = (value) => value,
}) {
  return {
    id,
    name,
    panorama,
    thumbnail,
    initialView: { yaw: "0deg", pitch: "0deg", zoom: 50 },
    viewSettings: cloneSettings(sceneSettings),
    links: [],
  };
}

/**
 * صورة قابلة للتحويل إلى مشهد: غير مستخدمة (مسارها ليس بانوراما أي مشهد)،
 * وصالحة، ولها صورة مصغرة — أي نفس شرط تفعيل خانة الإضافة اليدوية.
 */
function isAddableUnusedImage(image, usedPanoramaUrls) {
  return (
    !!image &&
    !!image.valid &&
    !!image.hasThumbnail &&
    !usedPanoramaUrls.has(image.url)
  );
}

/** يعدّ الصور غير المستخدمة القابلة للإضافة الآن (لتفعيل/تعطيل الزر وعرض العدد). */
export function countAddableUnusedImages(images, usedPanoramaUrls) {
  const used = usedPanoramaUrls instanceof Set ? usedPanoramaUrls : new Set(usedPanoramaUrls);
  let count = 0;
  for (const image of images || []) {
    if (isAddableUnusedImage(image, used)) count += 1;
  }
  return count;
}

/**
 * يبني قائمة المشاهد الجديدة لكل الصور غير المستخدمة القابلة للإضافة، محافظًا
 * على ترتيب مكتبة الصور نفسه، ومتجاهلًا الصور المستخدمة أصلًا لمنع التكرار،
 * ومولّدًا معرّفات فريدة صالحة لا تتعارض مع المشاهد القائمة ولا فيما بينها.
 *
 * دالة خالصة: لا تعدّل مدخلاتها ولا تنشئ نقاط انتقال، فمكرّر النداء الآمن
 * (بعد أن أصبحت بعض الصور مستخدمة) يعيد فقط ما تبقّى غير مستخدم.
 */
export function buildUnusedSceneAdditions({
  images,
  usedPanoramaUrls,
  existingSceneIds,
  sceneSettings,
  cloneSettings = (value) => value,
}) {
  const used = new Set(usedPanoramaUrls);
  const taken = new Set(existingSceneIds);
  const additions = [];
  for (const image of images || []) {
    if (!isAddableUnusedImage(image, used)) continue;
    additions.push(
      buildSceneObject({
        id: allocateSceneId(image.name, taken),
        name: sceneNameFromFilename(image.name),
        panorama: image.url,
        thumbnail: image.thumbnail,
        sceneSettings,
        cloneSettings,
      })
    );
    // منع تكرار المسار نفسه لو ظهر مرتين في نتائج الفحص.
    used.add(image.url);
  }
  return additions;
}

/**
 * متتبّع مراجعة الحفظ على الخادم.
 *
 * `savedRevision` هو التسلسل النصّي لآخر مسودة أكّد الخادم حفظها ولا تزال هي
 * الأحدث وقت وصول التأكيد. يُحدَّث حصريًا عبر `confirmSave` بمعرّف تسلسل مطابق
 * للأحدث، فأي استجابة متأخرة (سبقتها تغييرات أحدث) تُرفض ولا تمسح حالة "غير
 * محفوظ". الحالة "قيد الحفظ" و"فشل الحفظ" تبقيان النسخة الحالية مختلفة عن
 * `savedRevision`، أي غير محفوظة.
 */
export function createSaveRevisionTracker(initialSavedRevision = null) {
  let sequence = 0;
  let queued = null;
  let saved = initialSavedRevision;

  return {
    get savedRevision() {
      return saved;
    },
    get queuedRevision() {
      return queued;
    },
    /** يثبّت خط الأساس المحفوظ (عند الإقلاع من مسودة الخادم أو بعد النشر). */
    seedSaved(serialized) {
      saved = serialized;
    },
    isSaved(serialized) {
      return saved !== null && serialized === saved;
    },
    isQueued(serialized) {
      return queued !== null && serialized === queued;
    },
    /** يبدأ محاولة حفظ جديدة: يسجّل أحدث نسخة مُدرجة ويعيد معرّف تسلسلها. */
    beginSave(serialized) {
      queued = serialized;
      sequence += 1;
      return sequence;
    },
    /** هل هذا المعرّف التسلسلي لا يزال الأحدث؟ (لتجاهل الاستجابات المتأخرة) */
    isCurrent(seq) {
      return seq === sequence;
    },
    /**
     * يؤكّد نجاح حفظ نسخة. يمسح حالة "غير محفوظ" فقط إذا كان هذا التأكيد
     * للأحدث؛ وإلا يتجاهله ويعيد false. يعيد true عند التطبيق الفعلي.
     */
    confirmSave(seq, serialized) {
      if (seq !== sequence) return false;
      saved = serialized;
      return true;
    },
    /** النسخة الحالية غير محفوظة إن اختلفت عن آخر نسخة أكّدها الخادم. */
    isDirty(currentSerialized) {
      return currentSerialized !== saved;
    },
  };
}
