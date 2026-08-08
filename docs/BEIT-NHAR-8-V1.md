# Beit Nhar 8 — Version 1 Reference

## 1. Document status

| Item | Value |
|---|---|
| Last updated | 2026-07-27 |
| Repository branch | `feat/beit-nhar-7-psv` |
| Git commit | `d15a61387413d6bf9f9a8d53ac13286a900b4444` |
| Described state | The committed base plus the uncommitted working tree present on 2026-07-23 |
| Authority | Repository source and current project data, not previous chat history |

The working tree was dirty when this document was written. It contained modified Beit Nhar 8 source, generated public files, tour configuration, and untracked panoramas, thumbnails, tiles, and hashed chunks. Therefore this document describes both committed code and material uncommitted work.

**Data-safety warning:** `public/images/beit-nhar-8/`, `public/beit-nhar-8/tour-config.json`, `.local-data/beit-nhar-8-draft.json`, and generated tile manifests may contain current user project data. Never delete, clean, reset, restore, or replace them automatically. A normal bundle rebuild creates a new hashed editor chunk when source changes and prunes hashed chunks the current build did not produce from `public/beit-nhar-8/chunks/`; that generated chunks directory is the only thing pruned. User assets — panoramas, thumbnails, tiles, manifests, `tour-config.json`, and local drafts — must never be removed unless the user explicitly authorizes exact targets.

Working-tree summary at documentation time:

- Modified: `dev.js`, source editor/viewer/CSS, generated viewer/CSS, and published tour configuration.
- Untracked: several generated editor chunks, test panoramas, one full-resolution panorama and thumbnail, and the tile tree.
- No changes were staged, committed, or pushed as part of creating this document.

## 2. Product purpose

Beit Nhar 8 is a Photo Sphere Viewer virtual-tour implementation inside the SAFFHA repository. It has two modes:

- **Visitor mode:** a static, read-only tour at `/beit-nhar-8/`.
- **Editor mode:** the same tour with a local Arabic editing interface at `/beit-nhar-8/?edit=1`.

Version 1 is intended for a tour administrator using a laptop or desktop browser. The editor manages scenes, images, navigation hotspots, camera views, validation, tiles, drafts, and local publishing. The visitor output is intended to remain static and deployable without local editor APIs or local draft state.

Beit Nhar 8 is a project-specific tour and a proving ground for future customer tours within SAFFHA. Its current editor is not a generic multi-customer backend.

## 3. Version 1 scope

### Implemented

| Area | Status | Evidence/qualification |
|---|---|---|
| Arabic RTL editor | Implemented | Arabic labels, RTL editor CSS, keyboard-accessible controls |
| Scene management | Implemented | Create scene from managed image, select, rename, start-order handling, remove with confirmation |
| Image library | Implemented | Scan, upload, search/filter, process thumbnail, delete unused assets |
| Hotspot creation/editing | Implemented | Button creation, scene drag/drop, destination, position, appearance, duplicate/delete |
| Stable hotspot selection | Implemented | `data.hotspotId` with index fallback for legacy links |
| Hotspot pointer dragging | Implemented | Six-pixel movement threshold, pointer capture, Escape/pointer-cancel restoration |
| Center placement | Implemented | Stores viewer center as hotspot yaw/pitch |
| Undo/Redo | Implemented | Whole-configuration history, maximum 50 entries |
| `sceneView` | Implemented | Numeric-radian capture/clear and scene-entry use |
| `thumbnailView` | Implemented | Numeric-radian capture and 320×160 projected JPEG generation |
| `targetView` | Implemented | Destination camera capture/clear; legacy `destinationView` accepted |
| Validation | Implemented | Schema, assets, connectivity, links, IDs, and tile configuration checks |
| Relationship map | Implemented | On-demand SVG workspace, nodes, edges, states, navigation, zoom/fit/reset |
| Tiles | Implemented with limitations | Sharp generation, manifests, hashes, status, versioning, viewer fallback |
| Local draft persistence | Implemented | Canonical local-storage draft plus 15 snapshots |
| Server draft persistence | Implemented | Local GET/POST endpoint and repository-local draft file |
| JSON backup download | Implemented | Raw configuration JSON download |
| JSON backup import | Implemented | Editor-only file picker, safe preview modal, atomic confirmed restore (raw + wrapped detection) |
| Publish validation | Implemented | Invalid configurations are rejected before and by the publish endpoint |
| Static visitor isolation | Implemented | Editor is dynamically imported only for `?edit=1` |
| Sidebar tabs/accordions/resize/collapse | Implemented | Persistent tab, accordion, width, and collapsed state |

### Additional planned work before v1

The following are current project requirements for v1. They are **planned requirements, not implemented-feature claims**, except where an item explicitly identifies an existing partial implementation. Agents must not silently implement them while performing documentation or unrelated stabilization work.

#### 1. JSON backup import

**Status: Implemented.** Both raw draft JSON download and JSON import/restore are implemented. The editor-only `استيراد نسخة احتياطية` action (next to `تنزيل نسخة احتياطية`) opens a hidden `application/json,.json` file input, previews the backup in a modal workspace, and restores only after explicit confirmation.

The import flow:

- Reads a `.json` draft backup locally in the browser under a 5 MiB size cap.
- Parses JSON safely and detects the format: raw draft (`version`/`tourSettings`/`scenes`) or a wrapped object (draft nested under `config`/`draft`/`tour`/`data`).
- Validates structure via `isRecoverableDraft` + `analyzeTourConfiguration`, and normalizes supported legacy values (degree/radian angles, `destinationView`, missing `hotspotId`) through the existing schema tolerance.
- Shows a preview: filename, backup format, schema/version value, scene count, hotspot count, starting scene, referenced panorama count, missing panorama count, missing thumbnail count, missing/outdated tile-manifest count (via `/__beit-nhar-8/tiles/status`), and validation error/warning counts.
- Offers `استعادة النسخة` and `إلغاء`. Restore is disabled unless the file is a structurally recoverable draft, the schema version is supported (`1`), and no unsafe asset paths are present.
- On confirm: writes a pre-import recovery snapshot of the current draft, replaces the configuration atomically as one undoable history entry, then saves locally and to the development server. The current server and browser-local drafts are untouched until confirmation.
- Keeps invalid-but-recoverable drafts saveable while publish stays blocked.
- Treats JSON as configuration references only (no panorama/thumbnail/tile bytes) and rejects unsafe paths, absolute filesystem paths, and `..` traversal before restore.
- Escapes every imported label/value as text before rendering the preview.
- Keeps import controls entirely out of visitor mode (the editor chunk loads only under `?edit=1`).

Not yet done: importing older *wrapped* backup schemas beyond the current unwrap keys, and a backup-timestamp field (the current raw backup carries no metadata).

#### 2. Local-network access and QR

**Status: Implemented (development-only, opt-in).** The editor-only `فتح على جهاز آخر` panel shows the localhost URL, the reachable LAN URL, the detected private IPv4 address, the port, a locally generated QR code (via the bundled `qrcode-generator` dependency — no external service), a copy-link action, a refresh/rescan action, and the Arabic notice `يعمل هذا الرابط فقط للأجهزة المتصلة بالشبكة المحلية نفسها.`. When no reachable private LAN address exists it shows `لم يتم العثور على عنوان شبكة محلية يمكن الوصول إليه.`.

The v1 behavior:

- Preserves localhost access unchanged and adds trusted-LAN access only when the server is started with `BN8_LAN_EDITOR=1`.
- Displays the reachable LAN editor URL, private IPv4 address, and port from `GET /__beit-nhar-8/network-info` (private IPv4 only; never MAC, SSID, Wi-Fi password, or public IP).
- Generates the QR code locally (no external QR API) encoding only the LAN editor URL, with an accessible label and a textual link.
- Keeps all network/QR controls out of visitor mode (the editor chunk loads only under `?edit=1`) and out of static production output (no Node API is deployed).
- States clearly that access is local-network only.
- Detect and explain when no reachable LAN address exists.

#### 3. Complete stabilization audit

**Status: Requires verification before v1.** The current code implements most of these paths, but the complete real-browser matrix has not been signed off.

The remaining audit must cover:

- First- and later-scene hotspot drag persistence, Escape cancellation, click-versus-drag threshold, and selection retention during panorama rotation/zoom.
- Scene-thumbnail drag/drop, edge auto-pan, outside drop, and Escape cancellation.
- Temporary scene addition/removal with exact restoration.
- Destination, size, angle, duplicate, delete, `targetView`, `sceneView`, and `thumbnailView` matrices.
- Server-save failure/retry, local-only saving, snapshot fallback, invalid-draft saving versus publish rejection, and `beforeunload`.
- Backup download content verification.
- Relationship-map stress and repeated-handler checks.
- Sidebar resize and overflow checks.
- Listener, requestAnimationFrame, and POST-frequency profiling.
- Safe tile regeneration with an actual high-resolution source.
- Visitor-mode isolation.
- Generated hashed-chunk build/reference checks.

#### 4. Final publish workflow

**Status: Partially implemented / Pending before v1.** Local validated publish and static build exist; the final isolated visitor-package and non-localhost release verification are incomplete.

The final workflow must:

- Produce a static visitor package containing only required visitor assets.
- Exclude editor scripts/CSS, draft data, local APIs, absolute paths, and local-only metadata.
- Validate all referenced panoramas, thumbnails, tiles, and manifests.
- Use relative or deployment-safe paths.
- Block publication on validation errors while always permitting draft saves.
- Verify output outside localhost with no missing assets or HTTP 404 responses.
- Preserve the previous valid published version until the new version succeeds.
- Support and document rollback where it remains part of the project design.

#### 5. Cloudflare R2 export/deployment

**Status: Pending before v1 under the current project decision.** No reliable R2 delivery workflow is implemented. If the user later explicitly defers R2, mark it deferred and do not call v1 cloud-ready.

The first reliable workflow must:

- Define the exact export directory structure.
- Upload versioned visitor assets only.
- Exclude editor source, local drafts, test files, and private development metadata.
- Use immutable cache-safe names for versioned assets while keeping entry/config files refreshable.
- Retain the previous release until the new release is verified.
- Verify the tour from its real public path.
- Document rollback.
- Document required Cloudflare credentials/environment variables without storing secrets in the repository.

#### 6. Final v1 documentation and release

**Status: Pending before v1.**

Before release:

- Update this reference to match final code.
- Add/update README instructions and a v1 changelog.
- Document backup/recovery, publication, and rollback.
- Complete the pre-v1 checklist.
- Review `git status` and classify generated files, source, user assets, and local-only data.
- Prevent test-only/private files from entering the release.
- Create the v1 commit and tag only after explicit user approval.
- Never push without explicit user approval.

Additional known pre-v1 work remains:

- Source-bundle package script is formalized: `npm run build` compiles `src/beit-nhar-8/` via `build-beit-nhar-8.js` before copying `public/`.
- Verify full-resolution tile regeneration on a safe source under the corrected processing version.

No currently reproduced unresolved data-loss bug is known after the server-authoritative startup fix, but that rule must be regression-tested before release.

### Explicitly deferred until after v1

These are project decisions supplied for this reference, not implemented-code claims:

| Deferred item | Current code state |
|---|---|
| Tablet editor support | Intentionally outside v1 scope |
| Mobile editor support | Intentionally outside v1 scope |
| Touch-first editing workflow | Not implemented; intentionally outside v1 scope |
| Smart autorotation | Not implemented as an editor feature |
| Interactive compass | Not implemented |
| Advanced informational hotspots | Schema accepts `hotspotType: "information"` for compatibility; full authoring experience is not implemented |
| Miniature floor map | Not implemented |
| Gyroscope controls | Not implemented as a product feature |
| VR split-screen mode | Not implemented |
| Desktop wrapper or Tauri packaging | Not implemented |
| Full ZIP project import/export | Not implemented; JSON backup import is implemented separately |
| Multi-user collaboration | Not implemented |
| Remote internet-exposed editor | Prohibited by current local-editor security boundary |

Agents must not silently implement deferred features while fixing v1 issues. If a requested change would expand v1 scope, report that expansion before implementation and wait for explicit direction where authority is required.

## 4. Repository and file architecture

| Path | Role | Classification |
|---|---|---|
| `src/beit-nhar-8/viewer.js` | Visitor/editor bootstrap, PSV setup, tiles, scene views | Source-controlled source |
| `src/beit-nhar-8/arrow-editor.js` | Editor model, UI, history, drafts, images, tiles, validation/map | Source-controlled source |
| `src/beit-nhar-8/arrow-editor.css` | Editor UI and workspace styles | Source-controlled source |
| `src/beit-nhar-8/nav-hotspot.css` | Visitor hotspot styles | Source-controlled source |
| `src/beit-nhar-8/tour-config.js` | Schema validation, cloning, connectivity analysis | Source-controlled source |
| `public/beit-nhar-8/index.html` | Static page shell | Public project file |
| `public/beit-nhar-8/viewer.js` | Generated browser entry | Generated; safe to replace by a correct bundle build |
| `public/beit-nhar-8/viewer.css` | Generated viewer CSS | Generated; safe to replace by a correct bundle build |
| `public/beit-nhar-8/arrow-editor.css` | Public editor stylesheet | Generated by the bundle as a standalone esbuild CSS entry from `src/beit-nhar-8/arrow-editor.css`; do not hand-edit as source |
| `public/beit-nhar-8/chunks/*.js` | Generated shared/editor chunks | Generated; hashed names are not architecture and change after bundling |
| `public/beit-nhar-8/tour-config.json` | Published tour configuration | User project data; unsafe to delete or overwrite casually |
| `public/images/beit-nhar-8/panoramas/` | Managed original panoramas | User project data; preserve originals |
| `public/images/beit-nhar-8/thumbnails/` | Managed/generated thumbnails | User/generated project data |
| `public/images/beit-nhar-8/test/` | Current test/project panoramas | User project data despite the name |
| `public/images/beit-nhar-8/tiles/<scene-id>/manifest.json` | Tile metadata and current version pointer | Generated project data; preserve unless explicitly regenerating |
| `public/images/beit-nhar-8/tiles/<scene-id>/v-<n>/` | Preview and level tile files | Generated project data |
| `.local-data/beit-nhar-8-draft.json` | Local development server draft | Local-only user data; never publish |
| `dist/` | Static build output | Generated and rebuilt by `npm run build` |
| `build-beit-nhar-8.js` | Compiles `src/beit-nhar-8/` into generated `public/beit-nhar-8/` assets and prunes obsolete chunks | Build source |
| `build.js` | Compiles Beit Nhar 8, generates SAFFHA pages, rebuilds `dist/`, copies all `public/` | Build source |
| `dev.js` | Local server, watcher, editor APIs, Sharp tile processing, publish | Development source |

The current generated viewer entry imports a hashed editor chunk only in editor mode. At documentation time the reference was `arrow-editor-PXLVMOJ5.js`; this filename is ephemeral.

## 5. Running the project

```bash
npm install
npm run dev
npm run build
```

- Default port: `4173`, overridable with `PORT`.
- Visitor: `http://localhost:4173/beit-nhar-8/`
- Desktop editor: `http://localhost:4173/beit-nhar-8/?edit=1`
- The server listens on `0.0.0.0`, not only localhost.
- Editor filesystem APIs still reject non-loopback socket addresses, so a LAN browser cannot currently use the complete editor.

Useful syntax checks:

```bash
node --check dev.js
node --check src/beit-nhar-8/viewer.js
node --check src/beit-nhar-8/arrow-editor.js
find public/beit-nhar-8 -name '*.js' -type f -print0 | xargs -0 -n1 node --check
git diff --check
```

**Build pipeline:** `npm run build` runs `build.js`, which first compiles the Beit Nhar 8 source and then runs the static build. Compilation is codified in `build-beit-nhar-8.js` (also runnable directly as `npm run build:beit-nhar-8`). It bundles `src/beit-nhar-8/viewer.js` and the standalone `src/beit-nhar-8/arrow-editor.css` entry with esbuild — unminified ESM, code splitting, hashed chunk names under `public/beit-nhar-8/chunks/` — producing `public/beit-nhar-8/viewer.js`, `viewer.css`, `arrow-editor.css`, and the shared/editor chunks. The static build then copies `public/` into `dist/`, so both trees stay in sync. Chunk names are content-hashed, so they change when source changes; the entry file is rewritten to reference the current chunk, and hashed chunks the build did not produce are removed from `public/beit-nhar-8/chunks/`. Only that generated chunks directory is pruned — panoramas, thumbnails, tiles, manifests, `tour-config.json`, and local drafts are never touched. Compilation is intentionally kept out of the exported `build()` that `dev.js` calls from its `public/` watcher, since writing bundle output there would retrigger the watcher in a loop; run `npm run build` (or `build:beit-nhar-8`) to refresh generated assets during development.

**Concurrent build/dev safety:** `npm run build` is safe to run while `npm run dev` is active. The `dev.js` `public/` watcher excludes the generated Beit Nhar 8 bundle outputs — `beit-nhar-8/viewer.js`, `beit-nhar-8/viewer.css`, `beit-nhar-8/arrow-editor.css`, and everything under `beit-nhar-8/chunks/` — in addition to the existing `images/beit-nhar-8/tiles/` exclusion. Without that, the esbuild step's writes and chunk pruning under `public/` would wake the watcher, launching a second `dist` rebuild that races the explicit build's own `rm`/`cp` (ENOENT, partially copied chunk tree). With the exclusion, the explicit build is the single sync path for those files, so a full build removes `dist/` and re-copies a consistent `public/` without interference. Only the four bundle outputs are excluded, not the whole `beit-nhar-8` directory: `index.html`, `tour-config.json`, panoramas, thumbnails, tiles, and manifests still update the development output as before (tile changes continue to flow through the tile endpoints' explicit `queueBuild()`).

## 6. Editor and visitor isolation

`src/beit-nhar-8/viewer.js` checks:

```js
new URLSearchParams(location.search).get("edit") === "1"
```

Only then does it dynamically import `./arrow-editor.js` (which becomes a hashed public chunk) and load `./arrow-editor.css`. Visitor mode does not read editor local-storage keys, render editor controls, or request the editor chunk/CSS.

The static visitor must never contain local draft contents, `.local-data` paths, filesystem controls, publish controls, editor-only API assumptions, or absolute local filesystem paths. Isolation reduces public bundle/runtime cost and prevents local authoring state from leaking into production.

Browser verification on 2026-07-23 confirmed visitor mode loaded the viewer/shared chunk without the editor chunk, editor CSS, or editor controls. Reverify after every bundle change.

## 7. Tour configuration schema

Configuration version is currently `1`:

```json
{
  "version": 1,
  "tourSettings": {
    "filmstrip": {
      "enabled": true,
      "order": ["entrance", "hall"],
      "hidden": []
    },
    "nadirCover": {
      "enabled": true,
      "diameter": 24,
      "mode": "blur",
      "color": "#665544",
      "blurStrength": 20,
      "feather": 9
    },
    "sceneNumbering": {
      "enabled": true,
      "prefixMode": "none",
      "language": "auto"
    }
  },
  "scenes": []
}
```

The first item in `scenes` is the starting scene. Filmstrip order is separate and must contain every scene exactly once; `hidden` contains unique scene IDs. Numbering modes are `none` or `scene`; languages are `auto`, `ar`, or `en`.

A sanitized scene:

```json
{
  "id": "entrance",
  "name": "المدخل",
  "panorama": "/images/beit-nhar-8/panoramas/entrance.jpg",
  "thumbnail": "/images/beit-nhar-8/thumbnails/entrance.jpg",
  "panoData": {},
  "initialView": { "yaw": "30deg", "pitch": "-5deg", "zoom": 45 },
  "sceneView": { "yaw": 0.52, "pitch": -0.08, "zoom": 45 },
  "thumbnailView": { "yaw": 0.4, "pitch": -0.05, "zoom": 35 },
  "viewSettings": {
    "zoom": { "initial": 45, "min": 0, "max": 100 },
    "pitchLimit": { "enabled": true, "up": 35, "down": 60 },
    "levelCorrection": { "pitch": 0, "roll": 0 },
    "verticalAlign": 0
  },
  "nadirCover": { "disabled": false },
  "tiles": {
    "required": false,
    "version": 3,
    "manifest": "/images/beit-nhar-8/tiles/entrance/manifest.json",
    "sourceHash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
  },
  "links": []
}
```

Scene IDs match `[a-z0-9][a-z0-9-]{0,63}`. Names are non-empty and at most 120 characters. Panorama and thumbnail URLs must start with `/images/beit-nhar-8/`. The schema allows 1–200 scenes and up to 1000 links per scene.

A navigation link:

```json
{
  "nodeId": "hall",
  "position": { "yaw": "285.5deg", "pitch": "-12deg" },
  "data": {
    "hotspotId": "hotspot-example-1",
    "hotspotLabel": "إلى المجلس",
    "hotspotType": "navigation",
    "hotspotStyle": "filled",
    "hotspotSize": 42,
    "hotspotGround": true,
    "hotspotOrientation": "angled",
    "hotspotAngle": 55,
    "targetView": { "yaw": 1.2, "pitch": -0.1, "zoom": 40 }
  }
}
```

Appearance styles: `ring`, `filled`, `pin`, `door`. Orientations: `vertical`, `angled`, `horizontal`. Size range: 20–90. Angle range: 0–80. `hotspotIcon` and `hotspotType` are schema-compatible fields; advanced informational-hotspot authoring is not a completed v1 feature.

Legacy compatibility:

- `destinationView` accepts numeric or `deg` yaw/pitch and optional zoom.
- `targetView` is the current numeric-radian destination-camera field.
- Missing `hotspotId` is accepted but reported as a warning; stable IDs are used for new hotspots.
- `initialView` and link positions accept numeric angles or degree strings.

## 8. Coordinate conventions

| Field | Storage | UI |
|---|---|---|
| Hotspot `position.yaw/pitch` | Normally degree strings; numeric radians remain schema-compatible | Degrees |
| `initialView` | Numeric angle or `"<n>deg"`; current project commonly uses degree strings | Degrees/zoom percent |
| `sceneView` | Numeric radians and zoom 0–100 | Degrees/zoom percent |
| `thumbnailView` | Numeric radians and zoom 0–100 | Degrees/zoom percent |
| `targetView` | Numeric radians and zoom 0–100 | Degrees/zoom percent |
| Legacy `destinationView` | Numeric angle or degree string | Compatibility only |

Hotspot editing normalizes yaw to `[0, 2π)` and clamps pitch to `[-π/2, π/2]`, rounded to six decimal places. The Arabic summary converts radians/degree strings to degrees, normalizes displayed yaw to `[0, 360)`, and shows signed pitch.

Example:

```json
{
  "position": { "yaw": "300deg", "pitch": "-5deg" },
  "targetView": { "yaw": 1.047198, "pitch": -0.087266, "zoom": 50 }
}
```

## 9. Scene management

- The image API scans supported files under `public/images/beit-nhar-8/`, excluding thumbnail/tile subtrees as source images.
- Upload accepts 1–20 base64-encoded image files. Each decoded file is limited to 80 MiB; the request body limit is 120 MiB.
- Duplicate filenames receive numeric suffixes instead of overwriting an existing original.
- Creating a scene from an image derives a safe scene ID, assigns the image and thumbnail, inserts it into scene and filmstrip data, and saves the draft.
- The first `scenes` element is the start scene. Filmstrip order and visitor numbering may differ from raw scene order.
- Scene selection changes the editor/viewer current node. Visitor navigation remains enabled only outside editor interception/preview rules.
- Scene deletion uses a warning/confirmation and updates links/order. It must never silently remove the underlying panorama.
- Image-library states include used, unused, broken, and missing.
- Scene changes persist through the canonical draft and history where applicable.

### Bulk scene creation from unused images

The «الصور والملفات» section provides an «إضافة كل الصور غير المستخدمة كمشاهد» action that converts every currently unused library image into a new scene in one operation. "Addable unused" means an image whose path is not the panorama of any existing scene and that is valid with a generated thumbnail — the same condition that enables a single image's manual add checkbox. The button label shows the live count, e.g. `إضافة كل الصور غير المستخدمة كمشاهد (6)`.

Behavior:

- The set of unused images is recalculated immediately before the confirmation dialog and again immediately before applying, so images that became used in between are skipped and never duplicated.
- Existing scenes and their order are unchanged; the new scenes are appended after them, preserving the image-library order of the unused images, and are appended to filmstrip order.
- Each new scene uses the same default structure as a manual add: a derived unique scene ID (`allocateSceneId`, unique across existing scenes and within the batch), `initialView { yaw: "0deg", pitch: "0deg", zoom: 50 }`, a fresh copy of the default `viewSettings`, and no links. Original image filenames and paths are never renamed or modified, and no hotspots are created.
- A confirmation dialog `سيتم تحويل {count} صور غير مستخدمة إلى مشاهد جديدة. هل تريد المتابعة؟` offers «إلغاء» (changes nothing) and «إضافة المشاهد». On success it reports `تمت إضافة {count} مشاهد بنجاح.`.
- With no addable unused images the button is disabled and titled `لا توجد صور غير مستخدمة.`.
- The action is guarded against double-activation while running, and is atomic: on any failure the previous configuration is restored, leaving no partial state.
- After applying, all image counts (إجمالي/مستخدمة/غير مستخدمة/تالفة/مفقودة), destination lists, scene ordering, numbering, and validation refresh, and the batch is saved through the existing draft pipeline (`updateDraftState`) — it does not claim success before the state is persisted.

The same shared apply path is used by the existing «إضافة المحدد كمشاهد» (add selected) action, so both now record a single Undo entry and save the draft (previously the selected-add path did neither).

Known restrictions:

- Scene IDs and image paths are confined to Beit Nhar 8-safe formats.
- Removing the last scene is disabled.
- Full add/remove/restore browser testing remains part of the stabilization audit.

## 10. Hotspot system

New navigation hotspots can be created with the Add control or by dragging a scene from the scene browser into the panorama. Drag/drop behavior includes:

- A ghost/drop preview.
- Viewer-coordinate conversion at the drop point.
- Edge auto-pan in a 60–90px adaptive edge zone.
- A single requestAnimationFrame auto-pan loop, stopped when centered/cancelled.
- Drop-outside cancellation.
- Escape cancellation.
- Prevention of self-links and missing destinations.
- Exactly one hotspot creation per accepted drop.

New hotspots receive a stable generated `hotspotId`. Selection resolves by ID first and index only for legacy links. Index `0` is valid and must never be treated as false/no selection.

Pointer drag begins only after movement reaches six pixels. Pointer moves update the model visually but commit persistence/history only on release. Escape and `pointercancel` restore the original position. A click without movement does not commit a position change. After a completed drag, viewer clicks are suppressed for 500ms.

Implemented actions include center placement, destination change, style, size, ground flag, orientation, angle, duplication, deletion, and target-view capture/clear. Size is 20–90px; angle is 0–80°. The selected-hotspot summary is updated through targeted appearance/position renderers. Panorama movement does not intentionally clear selection.

Browser evidence from the latest audit:

- First- and later-scene hotspot selection and center placement were exercised.
- Center placement Undo/Redo and reload persistence were observed.
- The complete real-pointer drag/Escape/click/history matrix still requires verification.
- HTML drag edge-hold behavior still needs a manual browser pass.

## 11. Undo and Redo

- History stores cloned whole-tour configurations plus scene, selected index/ID, and viewer position/zoom.
- Maximum history length: 50.
- New changes are classified as scene structure, filmstrip order, hotspot structure, hotspot position, target view, or generic property change.
- Generic property changes with the same key can coalesce within 450ms.
- Forced action keys prevent inappropriate coalescing for discrete operations.
- Pointer movement does not call the commit path; a completed position action should create one history entry.
- Restoration resolves selection by stable hotspot ID when possible and falls back to index.
- Bulk scene additions (both «إضافة المحدد كمشاهد» and «إضافة كل الصور غير المستخدمة كمشاهد») commit as one non-groupable scene-structure entry: a single Undo removes the whole batch, and a single Redo restores it with the same order, IDs, and data. They do not create one entry per image.
- Undo/Redo restores scene/view/selection and persists the restored draft.
- Reload starts a fresh in-memory history; history itself is not persisted.
- Whole-draft recovery/import/restore flows should replace configuration deliberately rather than replaying hundreds of hotspot history entries.

Requires verification: exact one-entry behavior for every action type, history-limit stress, and all scene-structure cases.

## 12. Draft durability and recovery

Canonical browser keys:

```text
saffha:beit-nhar-8:draft-config-v1
saffha:beit-nhar-8:draft-snapshots-v1
```

The snapshot list retains the last 15 valid, distinct draft configurations. Older split keys (`initial-views`, `hotspots`, `scene-settings`, `nadir-cover`, `filmstrip`) exist only for migration when no canonical draft is recoverable.

Local server draft:

```text
.local-data/beit-nhar-8-draft.json
```

Endpoints:

- `GET /__beit-nhar-8/draft`: returns `{ ok, config }` on the local development server.
- `POST /__beit-nhar-8/draft`: accepts a structurally valid draft container even when publish validation fails; returns `validForPublish` and `publishErrors`.

Startup authority rule:

1. On loopback editor hosts, fetch and use the server draft when it is recoverable.
2. If unavailable, fall back to the canonical browser draft.
3. If corrupt/missing, scan browser snapshots newest-first.
4. If none is recoverable, migrate old split keys/published configuration.

This rule fixed a release-blocking bug where stale browser-local data could overwrite a newer server draft immediately on editor startup. **Never regress to browser-local-first startup when a valid server draft exists.**

Save behavior:

- Draft-state debounce: 180ms.
- Server POST delay after queued draft: 300ms.
- Server responses are sequence-checked so stale completions cannot claim the newest draft.
- Retry is available after a failed server save; returning online also retries.
- Validation never blocks draft saving.

### Unsaved-changes protection

A single save-revision tracker is the authority for unsaved state. It holds the serialized string of the latest draft the server confirmed while that revision was still the newest, and exposes the editor's dirty signal as `isEditorDirty() = current in-memory configuration ≠ latest server-confirmed revision`.

- The tracker's saved baseline is seeded at startup from the loaded configuration only when it came from the server (or when no editor server is available), so an unedited editor is clean and does not warn. A browser-local-only fallback while a server is reachable stays dirty until the server confirms.
- The saved revision is updated only by a save whose sequence is still the newest when its success arrives. An older (stale) success for a superseded revision is ignored, so newer unsaved changes are not cleared. A failed save never updates it. Saving-in-progress therefore counts as dirty because the newest revision is not yet confirmed.
- Undo/Redo change the in-memory configuration, so returning through Undo to exactly the last server-confirmed state clears dirty, and Redo away from it makes it dirty again.
- **`beforeunload`** shows the browser's standard warning whenever `isEditorDirty()` is true — i.e. whenever there are unsaved changes, a save is in progress, or the last save failed — and stays silent once the latest revision is confirmed saved. The native warning text is intentionally not customized because modern browsers ignore custom text. A native refresh, tab close, or external navigation therefore cannot present custom Arabic buttons; only editor-controlled reloads can (below).

### Editor-controlled refresh

The «تحديث الصفحة» action reloads immediately when the editor is clean. When dirty it opens a custom Arabic dialog instead of reloading:

```text
Title:   توجد تغييرات غير محفوظة
Message: لديك تغييرات لم يكتمل حفظها. تحديث الصفحة الآن قد يؤدي إلى فقدانها.
Actions: البقاء وعدم التحديث · حفظ التغييرات ثم التحديث
```

- «البقاء وعدم التحديث» closes the dialog and does not reload.
- «حفظ التغييرات ثم التحديث» flushes any pending debounced change, saves the latest revision, and reloads only after that exact revision is confirmed saved. Its buttons disable while saving. If saving fails — or an older request succeeded while a newer revision is still unsaved — it does not reload and shows `تعذّر حفظ التغييرات. لم يتم تحديث الصفحة لحماية عملك.`.

Current Arabic states include:

```text
تم حفظ المسودة
تم حفظ المسودة — توجد أخطاء تمنع النشر فقط
تم حفظ المسودة محليًا — تعذر الحفظ على الخادم
تعذر حفظ المسودة — لا تغلق الصفحة
غير صالحة للنشر (…) — الحفظ مستمر
```

JSON download and JSON import/restore both exist. Import previews a `.json` backup and restores it as one undoable action, saving locally and to the server.

## 13. JSON backup format

The backup is the raw `model.toConfiguration()` result, pretty-printed with a trailing newline. It is not wrapped and contains no backup metadata.

Filename:

```text
beit-nhar-8-draft-YYYY-MM-DD-HHMM.json
```

Compact example:

```json
{
  "version": 1,
  "tourSettings": {
    "filmstrip": { "enabled": true, "order": ["entrance"], "hidden": [] },
    "nadirCover": { "enabled": false },
    "sceneNumbering": { "enabled": true, "prefixMode": "none", "language": "auto" }
  },
  "scenes": [
    {
      "id": "entrance",
      "name": "المدخل",
      "panorama": "/images/beit-nhar-8/panoramas/entrance.jpg",
      "thumbnail": "/images/beit-nhar-8/thumbnails/entrance.jpg",
      "links": []
    }
  ]
}
```

Included: all configuration fields, scene/link/view settings, tile references, hashes, and ordering.

Not included:

- Panorama bytes.
- Thumbnail bytes.
- Tile/preview files.
- Tile manifests themselves.
- Local snapshot history.
- Server timestamps or repository metadata.

Import must therefore validate schema and asset references, preserve unknown user files, distinguish missing assets from corrupt JSON, and never claim a complete recovery when referenced files are absent.

## 14. Validation model

| Category | Severity |
|---|---|
| Schema/unknown fields/ranges/IDs | Error |
| Missing or unreadable panorama | Error |
| Missing/mismatched thumbnail | Error |
| Unsupported panorama format | Error |
| Duplicate hotspot ID | Error |
| Self-link | Error |
| Broken/missing destination | Error |
| Duplicate visitor numbering/order inconsistency | Error |
| Missing stable hotspot ID (legacy) | Warning |
| Non-2:1 panorama | Warning |
| Missing tile configuration | Warning |
| Unreachable scene | Warning |
| Isolated scene | Warning |
| Unreachable cycle | Warning |
| Dead end | Information |
| Tile configuration present | Information |

The starting scene is `scenes[0]`. Reachability ignores broken and self-links. Cycles are specifically reported when an unreachable group contains a cycle.

**Invariant: Draft saving is always allowed. Publishing may be blocked.**

The editor disables/halts publish on validation errors. The server publish endpoint repeats validation and validates required assets. Warnings alone do not block publish.

## 15. Relationship map

The map is a modal wide workspace rendered only while open. Opening it triggers current analysis and map rendering; closing restores focus to the opener unless navigation intentionally transfers focus.

Implemented:

- SVG scene cards with the visitor label above the thumbnail and internal scene name/ID.
- Start, current, unreachable, and dead-end badges.
- Curved connection paths plus wider invisible keyboard/click hit paths.
- Selected and broken edge states.
- Thumbnail primary/fallback handling; image failure hides the image after one fallback attempt.
- Zoom from 50% to 200% in 15% steps.
- Fit between 50% and 150%, reset to 100%.
- Scene and connection navigation by click, Enter, or Space.
- Escape close, focus trap, and focus restoration.
- Arabic labels and CSS-driven status colors.

Performance behavior:

- No map render while the workspace is closed.
- A connectivity signature covers scene IDs/names, edges, unreachable scenes, and dead ends.
- When connectivity is unchanged, the existing SVG is updated for current/selection/labels/thumbnails instead of rebuilt.
- Appearance-only edits do not schedule tour analysis.

Requires verification: repeated open/close listener stress, resize/sidebar stress, focus restoration in every navigation path, and appearance-only invalidation counters.

## 16. Image and thumbnail pipeline

Supported formats: JPEG/JPG, PNG, and WebP.

Upload:

- Local editor API only.
- Original decoded bytes are written to `public/images/beit-nhar-8/panoramas/`.
- Existing filenames are not overwritten; numeric suffixes are allocated.
- Metadata is checked before accepting.
- A 2:1 mismatch produces a warning rather than silently resizing the original.
- No arbitrary remote fetch is performed.

Scanning uses `/usr/bin/sips` for image dimensions and filesystem metadata. It identifies thumbnails and reports valid, broken, missing, used, and unused records.

Thumbnail paths:

- Normal sources: `public/images/beit-nhar-8/thumbnails/<stem>.jpg`.
- Test sources: `public/images/beit-nhar-8/test/thumbnails/<stem>.jpg`.

Basic processing uses `sips` with maximum dimension 320; a valid 2:1 panorama produces 320×160. `thumbnailView` generation renders the chosen camera projection in the browser and the server requires the uploaded JPEG to be exactly 320×160.

Reprocessing regenerates a thumbnail; it does not replace or downscale the original panorama. Local paths are resolved under `public/images/beit-nhar-8/`, and traversal outside that root is rejected.

### Production image naming

The editor now provides an Arabic `اعتماد صور الإنتاج` workflow for promoting
draft-referenced camera/test images without renaming, overwriting,
recompressing, or deleting their originals.

New production panorama names use:

```text
<scene-id>__<NNN>.<source-ext>
```

`NNN` is three digits. Selection begins at `001`, scans existing production
panorama names for the same scene ID, reserves names already selected by the
current approval plan, and advances until both the number and complete
filename are unused. The source extension is retained, with `.jpeg`
canonicalized to `.jpg`. The matching production thumbnail uses the same
basename and `.webp`, and is encoded at exactly 320×160.

Existing production files are SHA-256 indexed before names are allocated. A
byte-identical production panorama is reused rather than copied. A filename
occupied by different bytes is a conflict and the next free number is used;
no file is overwritten. A scene already referencing the selected production
panorama and matching WebP thumbnail is a no-op. `scene-1` additionally
recognizes the approved
`IMG_20260621_184946_00_033.jpg` file by its fixed SHA-256 and reuses it.

### Image approval flow

Opening the workflow performs a read-only preview. Its table shows every
scene's name/ID, current source path, full SHA-256, pixel dimensions, byte
size, proposed production filename/path, production thumbnail path, and
decision (`copy`, duplicate reuse, or already approved). No copy or
configuration write occurs during preview.

Apply remains disabled until the user selects the Arabic confirmation:

```text
أوافق على اعتماد الصور ونسخها إلى مجلد الإنتاج
```

The local server recomputes the complete plan at apply time and rejects a
stale preview. It copies new panoramas with exclusive-create semantics,
rehashes every production target, creates missing 320×160 WebP thumbnails,
verifies `scene-1` against the active v4/42-tile manifest, then atomically
writes the draft. Only `panorama`, `thumbnail`, and the matching `scene-1`
tile reference fields change. Scene order, names, starting scene,
`sceneView`, `initialView`, `thumbnailView`, `viewSettings`, zoom limits,
hotspot positions/destinations/appearance, and `targetView` remain unchanged.

### Asset-promotion recovery

Immediately before an approved apply, the server writes timestamped copies of
both the current draft and authoritative published configuration under:

```text
.local-data/beit-nhar-8-approvals/<ISO timestamp>/
```

The published configuration is not changed by approval; it changes only
through the editor's normal validated publish action. If promotion fails, the
draft remains unchanged. Successfully copied production assets are retained
for safe recovery, while original camera/test files remain untouched.

## 17. Tile generation

Current processor: Sharp `0.34.x`.

Constants:

```text
Tile size for grid calculation: 1024
Processing version: 3
Preview: up to 1024×512 WebP, quality 72
Tiles: WebP, quality 86
```

The deterministic v1 visitor policy prefers:

1. 2048×1024.
2. 4096×2048.
3. 8192×4096.

Only levels whose width and height fit within the source are generated. The original resolution is not added unless it is one of those safe preferred levels. Every level is 2:1, uses power-of-two columns and rows with `columns = rows × 2`, and is exactly divisible into fixed 1024×1024 files. No level is upscaled, padded, cropped, or divided into variable edge cells.

```js
columns = level.width / 1024
rows = level.height / 1024
tileCount = columns * rows
```

The full panorama is resized once per level, then fixed rectangles are extracted with `left = col * 1024`, `top = row * 1024`, `width = 1024`, and `height = 1024`. Generation validates the complete coordinate set and decodes every tile to confirm 1024×1024 before the atomic directory swap.

**Previous incompatible behavior:** processing version 2 included the exact 11904×5952 source as a 12×6 level and evenly divided it into 72 physical 992×992 files. Photo Sphere Viewer's installed equirectangular tiles adapter 5.14.3 rejects 12×6 because both dimensions must be powers of two. Literal smaller edge files were also rejected as a design because the adapter assigns equal angular spans and would stretch them.

**Mobile v1 basis:** versions 5 and 6 used a roughly 460px maximum page width and `clamp(520px, 72vh, 720px)` tall panorama layout, producing common phone panorama widths around 400–440px. The 2K/4K/8K policy therefore favors a quick preview, 4K normal viewing, controlled 8K inspection, lower memory/data use, and fewer object requests rather than exposing the archival 11904×5952 source.

Manifest fields include:

```json
{
  "sceneId": "entrance",
  "sourcePath": "/images/beit-nhar-8/panoramas/entrance.jpg",
  "sourceWidth": 11904,
  "sourceHeight": 5952,
  "sourceSha256": "<sha256>",
  "preferredTileSize": 1024,
  "levels": [],
  "totalTileCount": 42,
  "preview": "/images/beit-nhar-8/tiles/entrance/v-4/preview.webp",
  "tileBasePath": "/images/beit-nhar-8/tiles/entrance/v-4",
  "generatedAt": "<iso-date>",
  "generationVersion": 4,
  "processingVersion": 3
}
```

Each level additionally records `tileCount`, `physicalTileWidth`, and `physicalTileHeight`. Outdated detection compares processing version, exact source SHA-256, current source dimensions, total count, and the full expected level array. Inspection checks every declared tile file. Generation uses a temporary directory, validates it completely, then renames the previous and new scene directories so a failed replacement can restore the previous set. Original panoramas are never modified or deleted.

Visitor loading verifies scene/version/path, fixed-size grid math, power-of-two rows and columns, 2:1 grid shape, per-level counts and physical dimensions, and the total count. Manifest mismatches fall back to the original panorama before adapter setup.

### 4096×2048 source

| Level | Grid | Tiles |
|---|---:|---:|
| 2048×1024 | 2×1 | 2 |
| 4096×2048 | 4×2 | 8 |
| **Total** | | **10** |

### 11904×5952 archival source

| Level | Grid | Tiles |
|---|---:|---:|
| 2048×1024 | 2×1 | 2 |
| 4096×2048 | 4×2 | 8 |
| 8192×4096 | 8×4 | 32 |
| **Total** | | **42** |

Real generation and browser verification on 2026-07-25:

- All 42 tile files decoded as exactly 1024×1024, with every expected coordinate present once.
- Stored tile bytes were 297,692 (2K), 901,216 (4K), and 2,288,100 (8K), totaling 3,487,008 bytes excluding the preview.
- The previous 82 tile files totaled 4,841,464 bytes excluding the preview. The new pyramid reduces tile count by 48.78% and stored tile bytes by 27.98%; actual visitor transfer still depends on which visible tiles PSV requests.
- A temporary diagnostic at `zoom=0` showed that 390×844, 430×932, and desktop viewports loaded the preview followed by visible 4K tiles. This diagnostic did not establish a new initial-view policy and the temporary value was restored. At the scene's saved zoom, PSV selects the level required by the actual rendered resolution; useful inward zoom progressively requested visible 8K tiles and provided meaningful additional wall/door detail.
- No 12×6 paths, missing tile requests, adapter errors, seams, black lines, duplicated strips, or distortion were observed. Visitor mode remained editor-free. Three existing warnings about unlinked scenes remained unrelated to tiles.
- Tile generation and loading do not modify viewing distance. Scene entry continues to prefer a hotspot's saved `targetView`, otherwise the destination scene's saved `sceneView`, otherwise its legacy `initialView`, including the exact saved yaw, pitch, and zoom. A manually configured value near zoom 0.5 therefore remains near 0.5; scenes are not forced to minimum or maximum zoom and no viewport-based initial zoom is calculated. Scene-specific zoom controls and limits remain unchanged. The tested project range remained 0–100; although 8K was useful at inward zoom, any future decision to limit magnification beyond available detail requires explicit approval.
- The original 11904×5952 file remains archival input for regeneration and is not a visitor tile level.

Mutable project-data fact verified on 2026-07-23:

- Active `scene-1` referenced `public/images/beit-nhar-8/test/scene-1.jpg`, confirmed as 4096×2048.
- `public/images/beit-nhar-8/panoramas/IMG_20260621_184946_00_033.jpg` existed at 11904×5952 but was not assigned to `scene-1`.

This is project data, not architectural behavior.

## 18. Publishing and static output

Draft and publish are separate:

- Draft writes `.local-data/beit-nhar-8-draft.json` and browser storage.
- Publish writes `public/beit-nhar-8/tour-config.json` only after validation and required-asset checks.
- Publish then queues the normal static build.
- If writing/building fails, the server attempts to restore the previous published configuration and rebuild.
- An unchanged configuration returns success without rewriting.

The static visitor uses public-relative asset paths and must not depend on localhost, `.local-data`, editor keys, or absolute filesystem paths. Tile manifests and immutable version directories are copied into `dist/`; non-manifest tile files receive long immutable cache headers in development.

The isolated visitor-package command is:

```bash
npm run publish:beit-nhar-8
```

Its atomic target is `dist/beit-nhar-8-publish/`. The command reads only
`public/beit-nhar-8/tour-config.json`, validates the published scene graph and
asset paths, builds `src/beit-nhar-8/viewer.js` with
`__BN8_VISITOR_ONLY__=true`, and copies only referenced visitor assets. The
visitor build has no editor entry point: its verified compiler output contains
only `viewer.js` and `viewer.css`, with no editor chunk, editor stylesheet,
draft keys, local APIs, LAN/QR code, localhost references, or filesystem paths.

The package keeps the published configuration byte-for-byte unchanged. It
preserves scene order, starting scene, `sceneView`, `targetView`,
`initialView`, yaw, pitch, zoom, and hotspot destinations. It fails closed
before replacing a previous package when any published scene references
`/test/`, an asset is missing, a destination is broken, or a declared tile
version/hash/source does not match the active v4 2K/4K/8K manifest. A tiled
scene's original panorama is currently included because visitor fallback can
request it when its manifest is unavailable.

Visitor asset URLs are resolved relative to `import.meta.url`: the unchanged
published `/images/beit-nhar-8/...` identifiers map to sibling
`images/beit-nhar-8/...` files inside the package. Consequently the same
package can be hosted at `/beit-nhar-8/`, `/nahar/`, or another directory
without rebuilding application logic, provided the host serves
`index.html` for that directory and preserves the packaged subtree. A refresh
at `/nahar/` therefore requires the hosting platform to route `/nahar/` to
`/nahar/index.html`; no asset-path rewrite is required.

### Verified production package (2026-07-25)

The user confirmed the production-image preview from localhost. Nine
production panoramas and nine 320×160 WebP thumbnails were verified; seven
panoramas were copied under numbered scene names, two existing production
panoramas were reused by SHA-256, and no original camera/test file was
modified. The normal editor publish action then produced a test-free
authoritative configuration with SHA-256:

```text
cdfce3a3adfb9fd4b55f3682b3ec3488996f29ec77a1cfddd85beb59fc0033ef
```

`scene-1` points to the approved 11904×5952 source (SHA-256
`2dc675e8d7e91fc6426558abcda0d4f86420800dbfb013fbd201973e413bb2ad`)
and generation version 4 with 42 tiles. Configuration comparison against the
pre-approval recovery copy confirmed that all non-asset fields were
unchanged.

Two consecutive `npm run publish:beit-nhar-8` executions produced the same
66-file list, 195,367,649 bytes, content hash
`000b9f5bd6e20794db933f3b443ce844bb8b9d7443e40bf0fe7d499aa66514dd`,
and aggregate per-file hash
`0a2c8d44d1ae84933c6b4aaf644f176962d28f615e45cd8b607fd59d5639dccc`.
The packaged `tour-config.json` is byte-for-byte equal to the authoritative
published file.

A static-only server (not `dev.js`) verified desktop, 390×844, 430×932,
`/beit-nhar-8/`, and `/nahar/` including refresh. All nine scene controls and
panoramas loaded, `scene-1` rendered the preview and visible v4 8K tiles at
its unchanged configured inward view, maximum zoom produced no error or seam,
and every recorded asset request returned 200. No editor/API/LAN UI loaded.
Six existing Photo Sphere Viewer warnings about unlinked scenes remain
visible and were not auto-fixed. The package contained no forbidden-string
matches.

Remaining R2 work is intentionally deferred: choose the public asset origin,
upload only a successfully validated visitor package, configure cache policy
for immutable tiles versus refreshable HTML/config/manifest files, verify the
real `/nahar/` URL, retain the previous release, and document promotion and
rollback. No R2 upload or public deployment occurred during this work.

## 19. User interface architecture

- Arabic RTL desktop editor.
- Tabs: edit, scenes, assets, inspection.
- Accordion state key: `saffha:beit-nhar-8:editor-accordion-v1`.
- Active tab key: `saffha:beit-nhar-8:editor-tab-v1`.
- Width key: `saffha:beit-nhar-8:editor-width-v1`.
- Collapse key: `saffha:beit-nhar-8:editor-collapsed-v1`.
- Sidebar default/min/max: 380/320/560px.
- Dynamic maximum also preserves at least 640px for the viewer and limits the sidebar to 42% of the window.
- Dock breakpoint: 1040px.
- Collapsed rail: 52px.
- Resize supports pointer, double-click reset, arrows (10px), Shift+arrows (40px), Home, and End.
- Collapse shortcut: Ctrl/Cmd+Shift+E.
- Undo/Redo: Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z.
- Duplicate: Ctrl/Cmd+D. Delete/Backspace removes the selected hotspot through the guarded path.
- Wide workspaces: relationship map and image manager, with Escape/focus trapping.
- The selected-hotspot summary tracks ID, source, target, position, and appearance.
- Image and destination browsers provide search/filter/list/card controls.
- The «الصور والملفات» section includes an «إضافة كل الصور غير المستخدمة كمشاهد» action (see §9), and the publish box includes a «تحديث الصفحة» editor-controlled refresh (see §12).
- A compact, reusable RTL confirmation dialog (focus-trapped, Escape cancels) backs the bulk-add confirmation and the save-before-refresh dialog; it is used instead of native `confirm()` where custom Arabic button labels or a saving state are required.
- Danger buttons use dedicated danger styling; generic buttons retain generic styling.

Desktop/laptop editor behavior is v1 scope. Tablet/mobile editor layouts are deferred.

## 20. Performance architecture

The current targeted-render strategy exposes optional diagnostics with `?debugRender=1`:

```js
{ full, appearance, position, analysis, relationshipMap, imageLibrary, tiles }
```

Key behavior:

- `renderHotspotAppearance()` updates appearance controls/summary and rendered hotspot classes only.
- `renderHotspotPosition()` updates position summary and hotspot synchronization only.
- `renderTileSummary()` updates the tile card without a full editor render.
- `renderTourAnalysis()` caches an analysis signature.
- `renderRelationshipMap()` is on-demand and uses a connectivity signature.
- `renderImageManager()` returns immediately unless its workspace is open.
- Appearance/position commits schedule persistence, technical output, and draft saving; connectivity analysis is scheduled only when requested.

Timings:

| Work | Delay |
|---|---:|
| Draft-state debounce | 180ms |
| Server save after queue | 300ms |
| Tour analysis | 240ms |
| Technical output | 120ms |
| Legacy hotspot persistence | 180ms |
| Generic history coalescing | 450ms |
| Note dismissal | 2600ms |
| Completed-drag click suppression | 500ms |

Edge auto-pan uses one requestAnimationFrame identifier and cancels it on center/cancel/drop. Sidebar resize and viewer autosize are also frame-coalesced. Server draft responses use monotonically increasing sequence IDs to ignore stale completions. Thumbnail previews use tokens/observers to avoid applying stale work.

Requires verification: listener duplication, viewer recreation, animation-loop count, POST frequency during real pointer movement, and all targeted-render counters.

## 21. Local-network access

**Implemented as a development-only, opt-in LAN editor.**

Default behavior (no flag) — unchanged, safe baseline:

- `dev.js` listens on `0.0.0.0:<PORT>`, so static routes (the editor UI/assets) are reachable from the LAN when the firewall permits, but every sensitive editor API (`draft`, `images`, `tiles`, `publish`, `network-info`) rejects non-loopback sockets with `403`. Over LAN the editor loads in a degraded browser-local-only mode with no filesystem exposure.

Opt-in LAN editor (`BN8_LAN_EDITOR=1`):

- Non-destructive editor APIs — `network-info`, draft `GET`/`POST`, image `scan`/`upload`/`process`/`thumbnail`, tile `status`/`generate`/`generate-all` — accept requests from private IPv4 addresses (RFC1918: `10/8`, `172.16–31/12`, `192.168/16`) only, with `Host`-header validation (must be localhost or one of this host's own private IPs — anti-DNS-rebinding) and an origin check.
- Destructive and publish routes stay loopback-only always: image `delete`, tile `delete`, and `publish`. The client also disables the publish and `استعادة النسخة المنشورة` buttons and hides the image-delete button over LAN; the server enforces it regardless of the client.
- `GET /__beit-nhar-8/network-info` returns `{ port, bindHost, localhostUrl, addresses[], lanEditorEnabled, lanCommand }`. Each address contains only an interface name, private IPv4 address, and complete visitor URL. It never returns MAC, SSID, Wi-Fi password, public IP, or filesystem information; it ignores loopback, link-local, and common virtual/bridge/VPN interfaces, prefers physical interfaces, and handles an empty candidate list safely.
- The compact Arabic `فتح على الهاتف · رمز QR` dialog displays the current editor URL, bind host, port, selectable LAN candidates, an entirely local SVG QR code, copy/refresh/close controls, same-network guidance, and the exact LAN startup command when opt-in access is inactive. Every QR/copied phone URL is normalized to `/beit-nhar-8/` with no editor query parameters or fragment, so the phone always opens visitor mode.
- The console prints the LAN editor URL(s) and the loopback-only caveat when the flag is set.

Routes available over LAN (flag on): `network-info`, `draft` (load/save), `images/scan`, `images/upload`, `images/process`, `images/thumbnail`, `tiles/status`, `tiles/generate`, `tiles/generate-all`, plus static assets, JSON backup download/import, validation, and the relationship map (all client-side). Intentionally blocked over LAN: `images/delete`, `tiles/delete`, `publish` (always loopback-only).

## 22. Security boundaries

- Editor publish, draft, image, and tile endpoints exist only in `dev.js`; static production output has no Node API.
- Editor API requests require a loopback socket by default. The opt-in `BN8_LAN_EDITOR=1` development flag additionally allows non-destructive editor APIs from validated private-LAN clients (private IPv4 + trusted `Host` header + private/loopback origin); destructive (`delete`) and `publish` routes remain loopback-only regardless of the flag.
- Publishing is local-only and repeats origin validation.
- Image URLs must begin with `/images/beit-nhar-8/` and resolve within the managed root.
- Scene IDs restrict tile directory names.
- Static serving rejects paths outside `dist/`.
- Supported extensions and request sizes are bounded.
- There is no arbitrary remote image fetch.
- User/imported labels are escaped before HTML/SVG interpolation; continue treating all imported labels as untrusted text.
- Visitor mode does not load editor code or local draft keys.
- Local drafts and asset filenames may be private and must not be logged/uploaded unnecessarily.

Current gaps:

- LAN editor is disabled by default (loopback-only) and enabled only via the `BN8_LAN_EDITOR=1` development flag with private-address + Host-header validation; firewall expectations for the trusted local network still need a site decision.
- JSON import validates structure, rejects unsafe/absolute/traversal asset paths and unsupported schema versions, and escapes imported text before display.
- CSP and production hosting headers are outside the current Beit Nhar 8 code.

## 23. Known issues and verification gaps

- Complete pointer-drag persistence/Escape/click-without-movement/history audit.
- Manual scene drag-and-drop edge auto-pan testing.
- Temporary scene add/remove and exact restoration test.
- Full destination/appearance/duplicate/delete/targetView history matrix.
- Simulated server failure, local-only save, retry, and invalid-draft POST matrix.
- Snapshot fallback and corrupt-local recovery browser verification.
- Unsaved-changes protection is implemented (see §12): `beforeunload` warns whenever the in-memory configuration differs from the latest server-confirmed revision — including while saving and after a failed save — and the editor-controlled «تحديث الصفحة» uses the custom save-before-refresh dialog. Native refresh/close/navigation falls back to the browser's standard warning and cannot show custom Arabic buttons. The pure save-revision tracker (`createSaveRevisionTracker`) and the bulk-add helpers are unit-tested (`test/beit-nhar-8-editor-actions.test.js`); the save-and-refresh `location.reload()` reload-once and failure paths still warrant a real-browser pass.
- Downloaded JSON backup content verification.
- JSON backup import is implemented (raw and wrapped detection, safe preview, atomic restore).
- Relationship-map repeated open/close, focus, resize, and invalidation stress.
- Publish the corrected scene tile generation version through the normal validated workflow when approved; the active project draft was deliberately not changed by the tile audit.
- Sidebar pointer resize/overflow stress.
- Listener, requestAnimationFrame, viewer recreation, unhandled-promise, and POST-frequency profiling.
- Formal bundle command/package script is in place (`build-beit-nhar-8.js`, invoked by `npm run build` and available as `npm run build:beit-nhar-8`).
- LAN IP/QR editor workflow is implemented (development-only, opt-in via `BN8_LAN_EDITOR=1`).
- R2/export/release workflow is pending.
- Published scene tile version and manifest version must be checked together before release; mismatches force viewer fallback.
- The adaptive panorama loader (`src/beit-nhar-8/adaptive-panorama.js` + `viewer.js`) uses only supported Photo Sphere Viewer integration points — the stock `EquirectangularTilesAdapter`, the multi-level `{ levels, tileUrl }` config, and the documented `tileUrl → null` cap. It does not override PSV private methods (`__loadTiles`/`__loadTile`/`__swapMaterial`/`__cleanup`) or touch its internal queue. Quality is capped by `adaptivePolicy.maximumLevel`; other scenes stay thumbnail-only; a manifest failure uses a controlled preview/thumbnail fallback and never the camera original.
- **Embedded/automated browser WebGL limitation (not an application regression).** The embedded Claude preview browser has a constrained WebGL environment: it may display "The panorama cannot be loaded", or report `viewer.state.size` as `0×0`. Because PSV's `getTileConfig` selects a level via `level.width/360*hFov >= viewerSize.width`, a `0×0` size makes level 0 always match, pinning tiles to the lowest level and understating max-zoom sharpness. The same build renders correctly in Firefox/Chrome. Do **not** change panorama code, weaken WebGL requirements, or add a heavy fallback to accommodate the embedded browser. Final rendering, tile-level selection, and max-zoom sharpness must be verified in a real desktop browser (Firefox or Chrome) and on Safari for iPhone/iPad. Automated unit (`node --test`), build (`npm run build`), and isolated-package (`npm run publish:beit-nhar-8`) checks remain the CI-safe gate.

## 24. Pre-v1 checklist

### Data safety

- [ ] Back up published and server draft configuration.
- [ ] Confirm stale browser data cannot overwrite the server draft.
- [ ] Confirm no test operation leaves permanent data changes.

### Scenes

- [ ] Switch through every scene and verify the start scene.
- [ ] Add/remove one temporary scene and restore the draft.
- [ ] Verify labels, order, numbering, and deletion warnings.

### Hotspots

- [ ] Verify first- and later-scene drag, center, Escape, click, reload, Undo/Redo.
- [ ] Verify stable ID selection, including index `0`.
- [ ] Verify destination, appearance, duplicate, delete, and targetView.
- [ ] Manually verify drag/drop ghost, edges, outside drop, Escape, and self-link blocking.

### Images

- [ ] Verify upload, duplicate naming, scan, filters, and broken/missing states.
- [ ] Verify original bytes are preserved.
- [ ] Verify `thumbnailView` and 320×160 output.

### Tiles

- [x] Regenerate the real 11904×5952 source under processing version 3 without modifying the original.
- [ ] Verify level dimensions, SHA-256, version, files, and derived count.
- [x] Implement and verify the viewer-compatible 2K/4K/8K fixed-tile contract.
- [ ] Publish the corrected generation-version reference after final project approval.

### Map

- [ ] Verify open/close/Escape/focus, navigation, zoom/fit/reset.
- [ ] Stress repeated opens and browser/sidebar resize.
- [ ] Verify missing-thumbnail fallback and targeted invalidation.

### Validation

- [ ] Exercise each error/warning/info category.
- [ ] Confirm errors block publish only.
- [ ] Confirm invalid drafts continue saving.

### Draft recovery

- [ ] Test local-only, server failure, retry, reload, corrupt local, snapshots, and `beforeunload`.
- [ ] Confirm 15-snapshot retention.

### JSON import

- [ ] Implement and test safe backup import.
- [ ] Validate referenced assets and report missing files.

### Network access

- [ ] Implement the required trusted-LAN editor boundary while preserving localhost.
- [ ] Display the reachable LAN URL/IP/port and generate a local QR.
- [ ] Confirm no external QR service or production exposure.

### Visitor mode

- [ ] Confirm no editor chunk, CSS, controls, keys, or local paths.
- [ ] Verify every scene, panorama, thumbnail, and tile request.

### Publish

- [ ] Test valid publish and invalid rejection.
- [ ] Verify public config, build, and asset references.
- [ ] Do not perform an unintended production publish.

### R2/export

- [ ] Define and verify the required v1 R2/static export workflow, unless the user explicitly defers it.
- [ ] Define rollback/version promotion behavior.

### Desktop UI

- [ ] Verify sidebar min/max/collapse/rail/shortcut and persistence.
- [ ] Verify RTL, focus visibility, danger states, and no horizontal overflow.

### Performance

- [ ] Profile listeners, frames, viewer lifecycle, POST count, and promises.
- [ ] Verify `debugRender=1` counters for targeted edits.

### Git/build

- [ ] Add or document an official bundle script.
- [ ] Run source/generated syntax checks, bundle, `npm run build`, and `git diff --check`.
- [ ] Confirm public/dist entries reference the newest existing chunk.
- [ ] Review full `git status --short`; do not delete user files.

### Documentation

- [ ] Update this document for any behavior/schema/release change.
- [ ] Add/update README, v1 changelog, backup/recovery, publication, and rollback instructions.
- [ ] Create the v1 commit/tag only after explicit user approval; never push without explicit approval.
- [ ] Record exact browser, route, chunk, failures, and unverified tests.

## 25. Git and agent working rules

1. Read this document before changing Beit Nhar 8.
2. Inspect source before trusting generated files.
3. Do not edit hashed generated chunks directly.
4. Rebuild through the official build workflow: `npm run build` compiles Beit Nhar 8 source (via `build-beit-nhar-8.js`) before the static copy. `npm run build:beit-nhar-8` runs the compile step alone.
5. Hashed chunk creation/replacement is normal after a bundle build.
6. Verify entry files reference the newly generated chunk and that it exists in both `public/` and `dist/`.
7. Do not delete user panoramas, thumbnails, tiles, manifests, or tour-config changes.
8. Do not run `git clean`, `git reset`, or `git restore` without explicit user approval.
9. Do not commit or push unless explicitly requested.
10. Keep unrelated working-tree changes untouched.
11. Do not weaken draft durability.
12. Do not let validation block draft saving.
13. Do not let stale browser-local data overwrite a newer server draft.
14. Do not expose editor APIs, code, controls, or local state in visitor mode.
15. Reproduce bugs in the real browser before claiming a fix.
16. Report incomplete tests honestly.
17. Keep all UI text in clear Modern Standard Arabic and RTL.
18. Desktop editor is v1 scope; mobile/tablet support is deferred.
19. Do not manually edit calculated tile counts.
20. Preserve original panorama files.

## 26. Standard prompt preamble

```text
Before working:

1. Read docs/BEIT-NHAR-8-V1.md completely.
2. Treat the repository and current code as source of truth.
3. Preserve unrelated working-tree changes and user assets.
4. Do not edit generated hashed chunks directly.
5. Do not commit or push.
6. Report any conflict between this document and current code before changing behavior.
```
