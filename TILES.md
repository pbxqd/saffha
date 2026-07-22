# Beit Nhar 8 panorama tiles

The local editor generates WebP equirectangular tiles under
`public/images/beit-nhar-8/tiles/<scene-id>/`. Each successful run writes a
versioned `v-N` directory plus `manifest.json`; the complete scene directory is
swapped into place only after generation succeeds.

Tiles target 1024 pixels. Levels begin at the smaller of 2048 pixels and the
source width, then double until the exact source width is reached. Column and
row counts are powers of two as required by Photo Sphere Viewer 5.14.3. The
last level is never larger than the original, so generation never upscales.
A 1024×512-or-smaller WebP preview supplies the initial texture while visible
tiles load progressively.

The published site reads static manifests and tile files only. Generation,
inspection, and deletion endpoints exist exclusively in the local development
server and accept paths confined to `public/images/beit-nhar-8`.
