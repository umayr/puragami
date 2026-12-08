# Puragami

Puragami (plastic + origami) is a JavaScript-only browser app for designing parametric wall art and exporting printable tiles. Geometry and project data are generated in your browser; the app has no upload service or backend. Puragami is an independent project, not affiliated with Paragami.

## Features

- Combine square, staggered hexagon, alternating triangle, spaced pentagon, staggered circle, or seeded irregular footprints with 17 relief shapes and straight, bevelled or stepped bases. Edit shape-specific settings such as twist, cup depth, vein sharpness and detail.
- Explore 30 original studies grouped into Polygons, Peaks, Folds, Radial, Organic and Modular. Patterns include angular folds, spirals, craters, ripples, repeating mosaic, and a local image height map. Height bands add stepped contours to any pattern. Randomize a category or the whole design, and undo any result.
- Use **Continuous surface** to sample one pattern across the panel, or vary individual tile angles and lean with **Tile pose**. See the [per-design Paragami comparison](docs/catalog/README.md).
- **Parameter variation** adds repeatable per-tile differences in height, rotation and the active shape dimensions. Its independent seed leaves the grid, colours, print profile and assembly IDs unchanged. The **Coral sponge** shape clusters three or four irregular mouths per tile, with closed cups or through-pores.
- Shape the panel with an oval, diamond, archipelago or local image stencil. Hidden cells never become print parts, and remaining tile IDs do not change.
- Tile colours stay assigned during geometry and pattern edits. Use **Reassign from current design** to update the mapping deliberately. **Colour randomness** and **Colour seed** vary only the palette assignment; choose scatter or clusters.
- **Match filament colours** suggests named nominal swatches from a bundled source, filtered by make, material and finish, or from **My spools** stored in this browser. Suggestions do not verify stock, constrain slicer profiles or predict the printed colour.
- Click a tile to inspect its dimensions, print warnings and STL export in a canvas overlay. The camera toolbar also has an **Inspect first tile** shortcut. Maximize the canvas, switch to the numbered rear guide, or turn on triangle wires.
- **Flared coral cup** adds tilt and rim thickness. Pair it with **Irregular cells** for independently printable variable-size cups; the packer compares a variable-size layout against the original shelf packing. Use **Coral Shoal** to try it. Its **0.25 mm** assembly gap and lower cell rounding bring the parts closer on the wall; print-bed spacing is independent.
- On desktop, drag the divider to resize the independently scrolling design controls. When the divider has focus, use the arrow keys; double-click resets it. Rename the design in **Project settings** at the bottom of the sidebar.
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

Preview is served at <http://127.0.0.1:4173> by default. Open [Showcase](http://127.0.0.1:4173/showcase.html) for sixteen original designs rendered in the editor. The gallery is plain HTML/CSS and local WebP files. Each image opens the settings used for its render. To regenerate it after changing `scripts/showcase-designs.mjs`, build the editor and run the preview first, then run `node scripts/build-showcase.mjs` with Playwright Chromium installed. Build again to copy the generated gallery to `dist/`.

## Publication and license

Puragami source is [MIT licensed](LICENSE). `npm run build` includes the app license, runtime third-party notices, and the [filament catalog’s separate notices](docs/FILAMENT_CATALOG.md). See the [GitHub Pages release checklist](docs/RELEASE.md), including a local static-subpath smoke check. The workflow validates PRs and pushes but only deploys when manually run on `main`.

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

Project files are editable `.puragami.json` documents, not meshes. The editor saves V6 and opens V1–V5. Older designs open with per-parameter variation off, preserving their existing pose and geometry; V1 keeps its original colour assignment and unengraved backs.

**Share → Copy link** encodes a validated snapshot of the project’s parameter names and values as UTF-8 JSON in a versioned base64url fragment (`#design=v1.…`). The recipient opens a separate editable copy without using or overwriting their normal autosave. Use **Save** to keep edits or **Share** again to make a new snapshot. The fragment is not sent to the web host, but it is not encrypted: anyone with the link can read the project title, settings and binary stencil mask. It carries no source image, slicer template, personal spool name, or account information. Assigned filament references are opaque IDs; the palette HEX values remain usable without a matching catalog or local spool. Some messaging tools truncate long links; a project file is the alternative.

Use **Layout → Silhouette → Image stencil** to define a map or outline from your own PNG, JPEG or WebP. Light pixels keep tiles; dark or transparent pixels hide them. The mask is sampled locally at 48 × 48 and stretched to the selected grid. The project stores the mask, not the source image; only kept cells are included in print packages and assembly maps.

Use **Pattern → Image height map** to sample your own raster into a 24 × 24 luminance grid. Light values produce taller relief and can be inverted. The grid is separate from the visibility stencil and may be included in a project or share link; the source image is not included.

Both export ZIPs include project JSON, a manifest, and **front and rear** SVG assembly maps. Coordinates are in millimetres. The individual-parts option exports STL; STL contains no colour information.

With **Engrave rear IDs** on, printable backs get a recessed six-digit row/column ID (`001002` = `R01-C02`) and an orientation arrow, where the foot size, thickness, and nozzle allow. The rear SVG is mirrored left–right and flags any unmarked parts; label those manually using the manifest and filenames or plate positions. The live Back view is a guide, not a simulation of the engraving. Through-pore sponge tiles deliberately skip rear engraving; label them manually using the rear map and manifest. Inspect the pore diameters, thin rims and overhangs in your slicer. Engraving legibility and physical pore fidelity have not been tested.

### Packed plates and native slicer projects

1. Under **Print profile → Printer**, choose a Bambu A1 mini, A1, P1S, Prusa MINI+, MK4S, CORE One, or Custom. Set part spacing and plate margin.
2. Open **Export parts**. Portable 3MF (geometry only) remains the default. You can preview the pack by **colour**, **mixed colours**, **assembly row**, or **height band**. Download a single active plate or the full ZIP (one 3MF per plate, plus assembly maps and manifest).
3. Optionally choose **Bambu Studio project** or **PrusaSlicer project**. In that slicer, select the actual printer, print process and filament profiles, then use **Save Project As** to make a small trusted native `.3mf` (with a simple placeholder model if needed). Load it into the export dialog. Puragami takes its bed size, nozzle and print settings, and replaces the model and plate data. No template is uploaded, retained after closing, or copied into your editable project file. Source toolpaths, old hardware mappings and Prusa post-process commands are not carried over.
4. For AMS, MMU or a tool changer, choose **Mixed colours** (or row/height groups) and assign each used palette colour to a distinct slot **configured in the template**. If the template has fewer slots than your design’s used colours, reduce the palette or use **By colour** and swap spools between plates. Portable 3MF records colour/part group information in the ZIP manifest; assign filaments in the slicer yourself.

Plate preview shows footprint bounds, not brims, supports, the print head, or the actual purge/wipe tower. **Reserve right edge** can leave packing room, but does not tell the slicer where to put its tower. Verify the tool-to-spool mapping and actual printer clearance in the slicer before slicing. Native export currently supports rectangular FFF beds (including supported rectangular Bambu keep-outs). Puragami never connects to a printer or generates toolpaths. No backing or mounting hardware is generated.

## Architecture and performance

- `src/engine/`: versioned validation, footprints and masks, study recipes, deterministic fields and closed tile solids.
- `src/workers/`: revision-tagged generation and cancellable snapshot exports off the UI thread.
- `src/Viewport.jsx`: merged low-poly chunks, demand rendering, picking and camera controls.
- `src/studio.jsx`: bounded history, IndexedDB autosave/recovery and worker lifecycle.
- `public/filaments/`: on-demand offline swatch snapshot; see [catalog source and reproducibility](docs/FILAMENT_CATALOG.md).
- `src/share.js` and `public/showcase.html`: validated project URLs and a static gallery generated from canonical design snapshots.
- `src/export/`: recessed IDs, binary STL, packed generic 3MF, manifests and mirrored assembly maps.

With a production preview running, `npm run benchmark` records local results in `docs/performance.json`. The software-renderer UI p95 does not certify the original 150 ms target or hardware-GPU 60 fps; see the validation report for exact limits. No physical print or mounting test has been performed.

Screenshots: [workspace and part inspector](docs/screenshots/workspace-inspector.png) · [study library](docs/screenshots/catalog-pentagons.png).

## Limits and privacy

The schema permits up to 10,000 grid cells. Start smaller, especially for detailed organic forms. The worker can simplify dense previews; exports always use the requested detail. Large fabrication packages may require lower detail, fewer parts, or engraving disabled. Regular pentagons are spaced rather than claimed to tessellate; mushroom caps may require print supports. These are application limits/guidance, not measured performance guarantees. Work, autosave, and exports are handled locally in the browser; the app does not upload designs, use a backend, or fetch fonts from a service.
