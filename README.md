# Relief Studio

Relief Studio is a JavaScript-only, local browser application for designing parametric tiled relief panels and preparing per-tile fabrication exports. Geometry and project data are generated in your browser; the app has no upload service or backend.

## Features

- Start from one of four field presets; edit tile layout, shape, height field, palette, and print-bed settings.
- Preview and inspect the panel in a WebGL 3D viewport; select tiles and see printer-fit/feature advisories.
- Undo/redo edits, save/open project JSON, and export individual parts or a fabrication ZIP.
- Browser-local autosave keeps one active project. If a saved record is invalid, the app reports recovery rather than silently treating it as valid. Save a JSON backup for portability.

## Requirements

- Node.js 22.12 or newer (compatible with Vite 7; recent Node 26 is also suitable).
- A modern browser with WebGL2 for the 3D preview and Web Workers for background generation/export. If WebGL2 is unavailable, preview capture/rendering may be unavailable.
- Local storage is used for autosave; when unavailable, use downloaded JSON backups.

## Run locally

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>.

Build and serve the production build locally:

```sh
npm run build
npm run preview
```

Preview is served at <http://127.0.0.1:4173> by default.

## Tests

```sh
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
```

To run browser tests against an already-running frozen preview instead of the test server, set `PLAYWRIGHT_BASE_URL`:

```sh
npm run build
npm run preview
# In another terminal:
PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npm run test:e2e
```

The browser tests cover Chromium, Firefox, and WebKit. See [docs/VALIDATION.md](docs/VALIDATION.md) for recorded validation evidence; commands above describe how to run checks and do not imply they have been run.

## Projects and exports

Project files are versioned JSON containing editable parameters, not meshes. Save them to preserve and continue editing a design; open accepts project JSON.

Fabrication dimensions use millimetres. The parts ZIP contains individually named STL files, project JSON, a manifest, front-view assembly SVG, and a README. The manifest identifies parts and their dimensions, colors, and assembly transforms; the SVG documents the front-view arrangement. PNG is a viewport image capture, not fabrication geometry. Color assignments and palette colors are visual/organizational metadata: STL geometry does not encode color.

Keep part IDs (for example `R01-C01`) with the printed parts so they can be identified during assembly. Follow the manifest and front-view SVG for placement; do not assume a mirrored or back view. The flat-back geometry is intended to sit on a print surface. Printer-bed fit and minimum-feature messages are advisories based on entered settings, not guarantees for a particular printer, material, slicer, orientation, or process. Inspect each STL in your slicer and validate the physical result before use. The app does not provide backing, mounting hardware, paper templates, or STEP/CAD exports.

## Architecture and performance

- `src/engine/`: versioned parameter validation, deterministic fields and canonical closed tile solids.
- `src/workers/`: revision-tagged generation and cancellable snapshot exports off the UI thread.
- `src/Viewport.jsx`: merged low-poly chunks, demand rendering, picking and camera controls.
- `src/studio.jsx`: bounded history, IndexedDB autosave/recovery and worker lifecycle.
- `src/export/`: validated binary STL, ZIP, manifest and front-view assembly map.

With a production preview running, `npm run benchmark` records local results in `docs/performance.json`. The software-renderer UI p95 does not certify the original 150 ms target or hardware-GPU 60 fps; see the validation report for exact limits. No physical print or mounting test has been performed.

Screenshots: [desktop](docs/screenshots/studio-desktop.png) · [mobile](docs/screenshots/studio-mobile.png).

## Limits and privacy

The project schema permits at most 10,000 tiles; 2,500 or fewer are recommended for a more manageable interactive project. These are application limits/guidance, not measured performance guarantees. Work, autosave, and exports are handled locally in the browser; the app does not upload designs, use a backend, or fetch fonts from a service.
