# Saffha — صفحة

One professional page for all important business links.
صفحة واحدة تجمع كل روابط عملك.

Static, dependency-free page generator for premium local business
link pages (chalets, cafés, clinics, salons…) in Oman & the Gulf.

## Run locally

```bash
npm run dev     # builds + serves http://localhost:4173 with live rebuild
npm run build   # writes static site to dist/
```

No `npm install` needed — plain Node (v18+), zero dependencies.

- Directory page: `http://localhost:4173/`
- Demo client:    `http://localhost:4173/al-reem-chalet/`

## Add a new client

1. Copy `data/al-reem-chalet.json` to `data/<new-slug>.json`.
2. Edit the fields — name, WhatsApp number, links, theme colors, features.
3. `npm run build`. The page appears at `/<new-slug>/` and is listed on the
   directory page automatically.

All content lives in the JSON; the design lives in `src/template.js`.
Per-client colors come from the `theme` object (`bg`, `ink`, `accent`).

## Deploy

The site is fully static (`dist/`).

- **Cloudflare Pages**: build command `npm run build`, output directory `dist`.
- **Vercel**: build command `npm run build`, output directory `dist`.

## OG / WhatsApp share image

Each page ships Open Graph tags. The image URL points to
`/<slug>/og.jpg` — drop a real 1200×630 JPG at `public/<slug>/og.jpg`
(created folders in `public/` are copied into `dist/` as-is) and WhatsApp
link previews will show it.
