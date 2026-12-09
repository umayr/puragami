# Puragami

Puragami is an MIT-licensed, browser-only editor for parametric, 3D-printable wall reliefs. Design with editable shapes, patterns, palettes and tile layouts; inspect, share and export individual parts or packed printer plates.

## Get started

Requires Node.js 22.18+ (22.x), 24.11+ (24.x), or 26+. CI uses Node 24. The 3D preview needs a WebGL2-capable browser.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:5173/>. **Showcase** has sixteen original designs; each image opens its editable recipe. Look under **Project settings** to rename your design or use **Save** to download its JSON.

- **Design:** Combine regular, circular or irregular footprints with a relief shape and panel pattern. Use a local image as a silhouette or height map, and use seeded variation to change individual parts without changing their IDs. Assembly gap is separate from printer plate spacing.
- **Local saves:** Wait for **Saved locally** before closing the editor. Hiding the tab starts a pending save; the browser may warn if you leave before it finishes. Use **Save** for a downloadable backup.
- **Colour:** Assign colours by pattern or position, add seeded scatter or clusters, or match an approximate swatch from the offline filament catalog or **My spools**. Geometry edits do not silently reassign the palette. **My spools** stores edits in IndexedDB so two tabs can add or remove spools without replacing each other’s lists.
- **Share:** An editable snapshot lives in a URL fragment. Opening one will not overwrite local autosave. Edits to a shared copy are not autosaved: use **Save** to download them. The editor requests a warning before leaving an edited copy; cancelling Back or Forward keeps the draft in its original history entry. Links carry the project title, settings, colours and active tile masks or height/colour-assignment grids. They carry no source images, uploaded slicer templates, or personal spool IDs or names. Anyone with a URL can read its snapshot; it is not encrypted.

## Printing

Open **Export parts** for numbered STLs, a project file, a manifest and front/rear SVG assembly maps. The part inspector can download one STL, and the preview can download a PNG. Rear IDs are engraved only when suitable; use the map and manifest to label unmarked parts.

Packed **Portable 3MF** omits slicer settings. Optional Bambu Studio and PrusaSlicer exports use a trusted unsliced project saved in the actual slicer as a template. Select the correct printer, material and filament-to-slot assignments there. Native downloads retain supported profile names and printer instructions (including custom G-code); inspect the profile before sharing or printing. Connection details, notes and host post-processing commands are excluded. Unrecognized settings are rejected rather than silently changing the print profile. For redistribution without printer instructions use portable 3MF. The editor does not connect to a printer, slice, upload designs or include toolpaths.

Check real printer clearance, supports, brim and purge or wipe tower in the slicer. Plate preview shows packing bounds, not actual printer motion or clearance. Test fit before printing a large assembly.

## Develop and test

```sh
npm run format         # vp fmt (Oxfmt)
npm run test            # vp test (Vitest), without instrumentation
npm run test:coverage   # V8 unit coverage by source file
npm run check           # vp check, Stylelint, unit tests, and coverage floors
npx playwright install chromium firefox webkit
npm run test:e2e        # builds and serves a production copy on port 4180
```

Vite+ handles the dev server, build, JS lint, formatting, and unit tests via the repo-local `vp` binary; no global install is needed. Styles still use Stylelint. Run `npm exec -- vp --help` for direct commands. The coverage report includes all `src/` JavaScript and JSX, even untouched modules. Open `coverage/index.html` or use `coverage/coverage-summary.json` and `coverage/lcov.info`. CI enforces project-wide minimums plus per-file floors for engine, fabrication, and selected pure helpers, and uploads the report as a workflow artifact.

The [Playwright product journey](e2e/product.spec.js) covers the showcase, editing, sharing, local saves, and fabrication. Smaller browser checks cover native templates, responsive controls, and recovery. For an existing **production** preview, set `PLAYWRIGHT_BASE_URL` instead of starting a second server. Pull requests and pushes to `main` run formatting, JavaScript and CSS lint, unit tests with coverage, and production Playwright checks on Chromium, Firefox, and WebKit. A scheduled lockfile advisory check fails for moderate or higher severity advisories. Production pages restrict script, worker and network sources using CSP. For isolation from other apps on a shared Pages origin, deploy to a dedicated hostname; a URL path does not isolate IndexedDB. Only successful post-merge CI can trigger an automatic deployment.

### Code map

- `src/editor/` and `src/preview/`: feature panels, keyboard behavior, camera fitting and scoped styles. `src/App.jsx` coordinates the editor.
- `src/project/`: project edits, history, file I/O and IndexedDB persistence. `src/engine/project/` validates and migrates the project data; `src/share.js` encodes validated snapshots.
- `src/engine/`: deterministic fields, placement and printable geometry; `src/workers/` runs generation and export away from the UI thread.
- `src/export/`: assembly metadata, engraving, packing, STL and 3MF. Native formats retain their own template validation and notices.

## Release and deployment

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:all
npm run verify:release
```

`test:all` builds the static site in `dist/` and runs the local quality and browser checks. `verify:release` checks Pages-style subpath routing, showcase links, the 3D worker, the offline catalog, and bundled notices. To refresh showcase images, build and start preview, run `node scripts/build-showcase.mjs`, then build again. Track the generated gallery HTML and WebPs, not `dist/` or test reports.

For native-export releases, run `npm run verify:slicers -- --bambu /path/to/BambuStudio --prusa /path/to/PrusaSlicer` with the actual CLI executables. This separate local check exports two parts per vendor, opens and resaves each plate using isolated settings, and compares their placements, mesh vertices, triangle counts, names and filament slots. See [fixture provenance](test-fixtures/native/README.md). It does not slice or contact a printer.

On GitHub, set **Settings → Pages → Source** to **GitHub Actions**. When a PR merges to `main`, **Deploy GitHub Pages** waits for CI on the merged revision to pass, then publishes the `dist/` artifact tested by Chromium for that exact commit without rebuilding it. Unmerged PRs, direct pushes, and revisions superseded by a newer `main` do not deploy automatically. To release `main` on demand, run the same workflow manually from **Actions**; it runs CI before publishing. Open the deployment URL and smoke-test the showcase, a shared design, and the filament picker. The npm package is private; only the source repository and static site are intended for publication.

## License and filament data

Source is [MIT licensed](LICENSE); the build includes dependency notices. The offline swatch dictionary comes from the [SpoolmanDB-Community catalog](https://icezaza2543.github.io/SpoolmanDB-Community/filaments.json), with its [separate MIT notice](public/filaments/LICENSE.txt) and [source revision and checksum](public/filaments/source.json). Matches are approximate and do not guarantee stock or printed colour. Personal spool names are stored only in the browser. To refresh the snapshot, run `node scripts/import-filament-catalog.mjs <source-json> <upstream-license> <source-commit>` with a verified upstream file. No proprietary models or templates ship with this project.
