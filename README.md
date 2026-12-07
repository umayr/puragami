# Puragami

Puragami (plastic + origami) is a JavaScript-only browser app for designing parametric wall art and exporting printable tiles. Geometry and project data are generated in your browser; the app has no upload service or backend.

## Features

- Choose square or staggered hexagon tiles, taper/peak/ridge/coral shapes, and straight, bevelled or stepped bases. Adjust rotation continuously without rotating the footprint off the grid.
- Explore four height patterns and six design presets. Randomize the whole geometry or one category at a time; each randomization is undoable.
- Tile colours stay assigned during geometry and pattern edits. Use **Reassign from current design** to update the mapping deliberately, or randomize the palette separately.
- Inspect your tiles in a full-height desktop viewport, maximize it, switch to the numbered rear guide, or turn on triangle wires. Print-fit advisories appear in the inspector.
- Undo/redo, save/open project JSON, and download PNGs, STL parts, or packed 3MF plates.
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

Project files are editable `.puragami.json` documents, not meshes. Existing Relief Studio V1 saves and `.relief.json` files open with their original colour assignment and without adding engraving by default.

Both export ZIPs include project JSON, a manifest, and **front and rear** SVG assembly maps. Coordinates are in millimetres. The individual-parts option exports STL; STL contains no colour information.

With **Engrave rear IDs** on, printable backs get a recessed six-digit row/column ID (`001002` = `R01-C02`) and an orientation arrow, where the foot size, thickness, and nozzle allow. The rear SVG is mirrored left–right and flags any unmarked parts; label those manually using the manifest and filenames or plate positions. The live Back view is a guide, not a simulation of the engraving. Engraving legibility has not been physically tested.

To pack plates, choose **Print profile → Printer** (Bambu A1 mini, A1, P1S, or Custom), set a margin/spacing, then choose **Export parts → Download 3MF plates**. The archive contains one generic 3MF per build plate, grouped by colour, without machine settings or G-code. Open each in your slicer, select your actual printer and filament, and check the plate origin, printer keep-outs, clearances, supports and brims before slicing. Bed presets use nominal rectangular volumes, not a guarantee every point on the plate is usable. No backing or mounting hardware is generated.

## Architecture and performance

- `src/engine/`: versioned parameter validation, deterministic fields and canonical closed tile solids.
- `src/workers/`: revision-tagged generation and cancellable snapshot exports off the UI thread.
- `src/Viewport.jsx`: merged low-poly chunks, demand rendering, picking and camera controls.
- `src/studio.jsx`: bounded history, IndexedDB autosave/recovery and worker lifecycle.
- `src/export/`: recessed IDs, binary STL, packed generic 3MF, manifests and mirrored assembly maps.

With a production preview running, `npm run benchmark` records local results in `docs/performance.json`. The software-renderer UI p95 does not certify the original 150 ms target or hardware-GPU 60 fps; see the validation report for exact limits. No physical print or mounting test has been performed.

Screenshots: [desktop](docs/screenshots/studio-desktop.png) · [mobile](docs/screenshots/studio-mobile.png).

## Limits and privacy

The project schema permits at most 10,000 tiles; 2,500 or fewer are recommended for a more manageable interactive project. These are application limits/guidance, not measured performance guarantees. Work, autosave, and exports are handled locally in the browser; the app does not upload designs, use a backend, or fetch fonts from a service.
