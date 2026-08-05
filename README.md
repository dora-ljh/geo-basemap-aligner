# geo-basemap-aligner

**English** | [简体中文](./README.zh-CN.md)

A browser tool for **aligning an [ECharts](https://echarts.apache.org/) geo map onto a basemap
image**. Drop a basemap underneath, overlay a semi‑transparent ECharts `geo` layer driven by a
[d3-geo](https://github.com/d3/d3-geo) projection, then drag / tune
`projection · center · zoom · rotate · stretchX · stretchY` until the rendered map lines up with the basemap —
and copy the resulting params straight into your production config.

🔗 Live tool: <https://tools.lijihui.top/tool/geo-basemap-aligner>

> Typical use: you have an ECharts world/China map and need it to sit exactly on top of a satellite
> image (e.g. NASA Blue Marble) or an artistically distorted hand‑drawn basemap. Eyeballing the
> projection params is painful; this tool makes it a few drags.

---

## Features

- **No projection + 14 d3-geo projections** — use ECharts' default longitude/latitude mapping, or Mercator, Equirectangular, Transverse Mercator, Conic (Equal‑Area /
  Conformal / Equidistant), Albers, Natural Earth, Equal Earth, Azimuthal (Equal‑Area / Equidistant),
  Stereographic, Gnomonic, Orthographic. Switch live and use whichever hugs the basemap best.
- **Basemap loading** — built‑in default (Blue Marble), or load your own at runtime via **file
  picker / drag‑and‑drop / URL**.
- **GeoJSON loading** — swap the overlay features at runtime via file / URL; the view auto‑centers
  on the new data so you can see it immediately.
- **Precise tuning** — every parameter has a slider, a number field **and** `−`/`＋` step buttons;
  mouse‑drag to pan and wheel to zoom on the map; dragged values flow back into the inputs.
- **Fill α** — overlay area fill opacity, so you can see the basemap through the overlay while
  aligning.
- **Basemap size & fit** — set the basemap box width/height (fill one side → the other follows the
  image's aspect ratio); choose the `object-fit` (`fill` / `contain` / `cover` / …). Empty size =
  the image's natural pixel size.
- **Global fit** — scale the whole stage down to fit the viewport no matter how large the basemap
  is, **without scaling the debug panel** (stays crisp). Off → the stage keeps its real size and
  **scrolls** when larger than the viewport.
- **Draggable panel** — drag the panel by its title bar so it never covers the area you're aligning.
- **Bilingual UI** — Chinese (default) / English, toggle in‑panel or via the `lang` prop.
- **Copy params** — one click copies `{ projection, center, zoom, rotate, stretchX, stretchY }` to the
  clipboard.
- **Reset config** — restore the initial alignment params and fill opacity without replacing the loaded basemap or GeoJSON; newly loaded GeoJSON keeps its auto-centered view as the reset baseline.
- **Two ways to embed** — a React component **and** a framework‑free `new` class (see *Embed*).

---

## Quick start

```bash
git clone https://github.com/dora-ljh/geo-basemap-aligner.git
cd geo-basemap-aligner
npm install
npm run dev        # local dev server (default Blue Marble basemap)
npm run build      # build the static site to dist/
npm run preview    # preview the production build
```

It's a Vite app — `npm run build` emits a self‑contained static site in `dist/` (`base: './'`, so it
works under any path, including a sub‑path like `/tool/geo-basemap-aligner/`). This repo is **not
published to npm**; it's an open‑source tool you run / deploy yourself.

---

## Using the tool

Open the page; the panel docks top‑right (drag its title bar to move it).

| Control | What it does |
| --- | --- |
| **Basemap → File / URL** | load a basemap image (or drag an image onto the page) |
| **Size (W / H)** | basemap box size in px; fill one side and the other auto‑keeps the image ratio; empty = image's natural size |
| **Fit** | `object-fit` of the basemap (`fill` keeps the overlay exactly co‑located; `contain`/`cover` keep image ratio) |
| **Global fit** | scale the whole stage to fit the screen (panel excluded); off + large size ⇒ scrollbars |
| **GeoJSON → File / URL** | swap the overlay features; view auto‑centers on the new data |
| **Projection** | use no custom projection, or pick one of 14 d3-geo projections |
| **Lon / Lat** | map center longitude / latitude |
| **Zoom** | ECharts geo zoom level |
| **Rotate** | central meridian (0 = standard; Pacific‑centered world ≈ 150) |
| **Stretch X / Y** | independently stretch the overlay horizontally or vertically after projection; also available with no projection |
| **Fill α** | overlay area fill opacity |
| **Copy params** | copy the current alignment params to the clipboard |
| **Reset config** | restore the initial alignment params and fill opacity; for newly loaded GeoJSON, keep its auto-centered view |
| **中 / EN** | switch panel language |

Workflow: load basemap → pick the projection that fits → drag/scroll for a rough match → fine‑tune
`center / zoom / rotate / stretchX / stretchY` with sliders & step buttons → **Copy params** → paste into your
production config.

---

## Embed in your own project

The alignment engine is reusable. The framework‑free class `GeoBasemapAligner` (plain DOM + ECharts,
**no React**) is the core; the React component `<GeoAligner>` is a thin wrapper around it. Import
from `src/` (this is a tool repo, not an npm package — copy the `src/` files or reference them via a
path/submodule).

**React**

```tsx
import { GeoAligner } from './geo-basemap-aligner/src';

<div style={{ width: '100vw', height: '100vh' }}>
  <GeoAligner
    baseImage="/world.jpg"
    geojson={worldGeoJson}
    globalFit
    lang="zh"
    onChange={(p) => console.log(p)}
  />
</div>
```

**Vanilla (`new` instance)**

```ts
import { GeoBasemapAligner } from './geo-basemap-aligner/src';

const aligner = new GeoBasemapAligner('#app', {
  baseImage: '/world.jpg',
  geojson: worldGeoJson,
  onChange: (p) => console.log(p),
});
aligner.update({ overlayColor: '#39f' }); // basemap / geojson / lang / color / globalFit …
aligner.getParams();                       // latest align params
aligner.destroy();
```

### Props / options

| name | type | default | description |
| --- | --- | --- | --- |
| `geojson` | `GeoJSON` | — | overlay map features (FeatureCollection) |
| `baseImage?` | `string` | — | basemap URL/dataURL (also loadable at runtime) |
| `baseImageFit?` | `'fill' \| 'contain' \| 'cover' \| 'none' \| 'scale-down'` | `'fill'` | basemap `object-fit` |
| `baseImageStyle?` | `CSSProperties` | — | extra styles merged onto the basemap `<img>` |
| `width?` / `height?` | `number` | fill parent | viewport size in px |
| `initial?` | `Partial<AlignParams>` | see below | initial alignment params |
| `overlayOpacity?` | `number` | `0.3` | overlay area fill opacity |
| `overlayColor?` | `string` | `'#ff2d55'` | overlay border + fill color |
| `globalFit?` | `boolean` | `false` | scale the stage to fit the viewport |
| `lang?` | `'zh' \| 'en'` | `'zh'` | panel language (toggle in‑panel) |
| `mapName?` | `string` | `'aligner-map'` | ECharts `registerMap` name (unique per instance) |
| `onChange?` | `(p: AlignParams) => void` | — | fires on drag / input / projection change |

`AlignParams = { projection, center: [lon, lat], zoom, rotate, stretchX, stretchY }` ·
default `{ projection: 'equirectangular', center: [-0.5, -0.34], zoom: 1.24, rotate: 0, stretchX: 1, stretchY: 1 }`.

> Peer libs when embedding: `echarts` + `d3-geo` always; `react` + `react-dom` only for the React
> component.

---

## Tech stack

React 18 · TypeScript · Vite · ECharts 5 (`geo`) · d3-geo · Tailwind CSS (page shell only — the
panel is fully inline‑styled and dependency‑free).

## Project structure

```
geo-basemap-aligner/
├── index.html              # app entry
├── src/
│   ├── main.tsx            # tool page (loads default basemap + world geojson)
│   ├── GeoBasemapAligner.ts# framework-free core (DOM + ECharts + panel)
│   ├── GeoAligner.tsx      # thin React wrapper around the core
│   ├── geoLayer.ts         # ECharts geo overlay helper
│   ├── projections.ts      # d3-geo projection registry + makeProjection
│   ├── types.ts            # public types
│   ├── index.ts            # re-exports (embed entry)
│   └── index.css           # Tailwind page shell
├── public/                 # default basemap + world geojson (served as static assets)
├── vite.config.ts          # base:'./', react + tailwind
└── tsconfig*.json          # project references (tsc -b)
```

## Deployment

`npm run build` → upload `dist/` to any static host. `base: './'` means it works at the domain root
or under a sub‑path (e.g. `https://tools.lijihui.top/tool/geo-basemap-aligner/`) with no extra config.

## License

MIT © dora-ljh
