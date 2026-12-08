# Implementation validation

## GitHub Pages preparation and tighter Coral Shoal

- **Coral Shoal** reduces its assembly gap from 0.65 mm to 0.25 mm and lowers cell rounding. Projected shoulder coverage increased from 87.79% to 94.65%. The 3 mm print-bed clearance was not changed; the snugger 380-part design needed 19 mixed plates rather than 18. The prior comparison below remains valid for the previous recipe. Bambu Studio `--info` reported all five sampled tight STLs and all 16 objects on a portable plate as manifold; no physical fit or slicing claim.
- Independent static review found that dense flared previews lost the cup opening. The low-detail builder now preserves it under the existing triangle budget. Simplified surface previews also retain canonical height metadata for plate grouping. A proposed normals issue was not reproduced: the locked Three.js helper modifies and returns the supplied non-indexed geometry. Stale editor styles and duplicate style imports were removed.
- Four independently drafted originals were validated, rendered and visually reviewed: Leaf Fan, Mushroom Grove, Angular Quilt and Modular Bloom. The release build serves all sixteen editable designs from static assets.
- **68 unit tests and 90 production browser checks passed** across Chromium, Firefox and WebKit (exit 0). The updated browser workflow tests the 0.25 mm gap, clamping when changing to another footprint, undo, and independent 3 mm printing clearance.
- `npm run verify:release` verified the built site at a temporary `/puragami/` prefix (without an SPA fallback), including exact gallery links, the worker, catalog and bundled MIT notices. Workflow YAML parsed locally, and the production dependency audit reported 0 known vulnerabilities. Hosted Actions and deployment were not run.

## Irregular flared cups, filament palettes, and catalog audit

- `npm test`: **66 passed**. Covers variable-cell gap, repeatability and actual bounds, V1–V5 compatibility, circular layouts, deterministic plate spacing and keep-outs, stencil/height-map round trips, local spool privacy and the bundled filament snapshot. Production build passes with the existing Three.js chunk-size advisory; the twelve renders and share URLs were regenerated and three new examples visually inspected.
- The 380-part Coral Shoal fixture on a 220 × 220 mm bed with 5 mm margins and 3 mm part spacing used **18 vs 21 mixed plates** and **21 vs 23 by-colour plates** compared with the previous shelf algorithm. 352 feet accepted engraving; smaller ones fell back to SVG/manifest IDs. The production browser preview showed 18 mixed plates and downloaded plate 1 with 16 model objects. This is a deterministic packing improvement on the fixture, not a proven mathematical optimum.
- Bambu Studio 02.09.02.62 `--info` reported 12 flared-circle/irregular STL fixtures and nine models in a portable 3MF as manifold. No print, slicing, support/clearance certification or filament colour measurement was performed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npm run test:e2e`: **90 passed** across Chromium, Firefox and WebKit (exit 0). Covers the static gallery, local-image import, sharing, editable spool matching and persistence, current irregular dimensions and both previous native-export workflows.
- t46s independently reviewed geometry and packing statically with no high-confidence blockers; separately reconciled the [source catalog](catalog/README.md). This is not a test pass for every catalogue recommendation. No vendor model/template or original image was included in the showcase.

## Coral sponge and seeded shape variation

- `npm test`: **56 passed**. New regressions cover V4 migration, independent seed channels and bounds, stable tile identity, dense preview simplification, connected through-pore topology, and portable export with manual rear labels. The production build passed with the existing lazy Three.js size advisory, and showcase assets were recaptured.
- A separate 768-fixture local sweep varied footprint, base profile, seed, print dimensions and cup/through mode. All sampled meshes had consistently wound manifold edges, positive pore diameter, and correct height metadata. Bambu Studio 02.09.02.62 `--info`, in scratch settings, reported manifold geometry for 24 STL fixtures and all six parts on a packed portable 3MF. No slicing or physical print was performed; check the narrow openings, rim walls and overhangs in the slicer.
- Frozen production Playwright: **81 passed** across Chromium, Firefox and WebKit (exit 0). New browser check opens Sponge Bed from the static gallery, edits its seed, undoes a pore-mode change, verifies the share URL, and downloads an STL and the parts ZIP with manual-label metadata.
- Independent static review found no confirmed mesh/export blockers. The lead ran the executable checks.

## URL sharing and static showcase

- `npm test`: **51 passed**. Checks include bounded base64url decoding, Unicode and stencil round-trips, V3-to-V4 migration with fixed pose, world-space height samples, manifold topology across footprint/base combinations, and the dense surface preview budget.
- `npm run build` passed with the existing Three.js chunk-size advisory. The gallery generator captured eight nonblank 1120 × 840 WebP images from the production editor. The browser suite compares every static card’s link with its capture project, including with JavaScript disabled on the gallery. Additional manual Chromium checks verified the actual clipboard URL and loading the entire gallery → editor → share path under `/tools/puragami/`.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npm run test:e2e`: **78 passed** (exit 0) on the frozen production build across Chromium, Firefox and WebKit. Early WebKit runs exposed focus restoration and drawer traversal problems; both were fixed and the full suite was rerun. Independent read-only review found no blocking issues in the link entry and surface topology code; the lead ran the checks.
- Bambu Studio 02.09.02.62 CLI `--info`, with scratch settings, reported `manifold = yes` for eight representative STLs (one per showcase design) and all six parts on a portable Continuous surface plate. No slicing, printer connection, physical print or mounting test.
- See [catalog coverage and limits](CATALOG_COVERAGE.md) for designs that still need different geometry or fabrication workflows.

## Optional native slicer projects

- **40 unit tests and 66 production browser checks passed** across Chromium, Firefox and WebKit. The new workflow covers the portable default, grouping and plate preview, native template rejection/acceptance, explicit filament mapping, and direct Bambu and Prusa `.3mf` downloads. The production build passed with the existing Three.js size advisory.
- Unit regressions check both native archive structures and settings, bounds/keep-outs, height/row grouping, Prusa bed-origin offset, distinct slot validation, no source models/toolpaths, template sanitization, and compatibility with portable packages. Independent review found that an empty shelf could skip usable space above a keep-out; this is corrected and covered by a regression.
- Bambu Studio 2.9.2.62 CLI reopened and re-exported a native A1 mini fixture with 0.20 mm print profile and four objects assigned to two configured filament slots (two parts on each slot), with auto-arrangement disabled for the check. PrusaSlicer 2.9.7 CLI loaded a two-tool test project, retained the template's 250 × 210 mm bed and 0.20 mm layer height, and produced a local test slice containing second-tool selections. Reference projects and generated toolpaths were scratch data. Puragami exports projects, not toolpaths.
- No printer was connected or run. Compatibility with other slicer versions, profile-specific clearance, purge placement and actual spool mapping must be checked by the user. Native export supports rectangular FFF templates; no promise of arbitrary native metadata compatibility.

## Compact workspace update

- Production build passed; 34 unit tests and 63 frozen-production browser checks passed on Chromium, Firefox and WebKit. Vite still reports the existing lazy Three.js chunk size advisory.
- New browser checks cover actual rendered tile picking, in-view STL action and dismissal in maximized mode, no document scroll at 1280×760 and 390×844, and pointer/keyboard sidebar resizing, reload persistence and responsive clamping. Existing save/open and autosave checks now use the collapsed project settings. Manual screenshots checked at 1440×900, 390×844 and 320×520.

## Shape library expansion

- **34 unit tests and 57 frozen-production browser checks passed**, with browser checks running on Chromium, Firefox and WebKit. `npm run build` passed; Vite still advises on the large lazy Three.js chunk.
- New browser cases exercised the collection picker, pentagon twist controls, helix/spiral parameters, preserved palette, and local PNG stencil → inverted sparse layout → 3MF archive and mirrored SVG.
- Sampled 840 shape/footprint/base/rotation combinations for oriented manifold adjacency. A separate 2,800-plane sweep found crossings in some extreme oblique coral and triangular ridge fixtures before correction. Re-parameterized their upper rings and repeated the sweep with no crossings found; a focused regression is retained. Sampling is not a proof for every numeric combination.
- Bambu Studio 02.08.02.61 `--info` loaded 14 obliquely oriented STL samples (one per profile) plus six triangular crease objects from one packed 3MF. It reported all 20 as manifold. No toolpaths, physical prints or mounting checks were performed.
- Dense-preview guard verified with a 10,000-cell hex mushroom project: lower detail is used for preview within the triangle budget; canonical print geometry retains requested detail. No new physical-GPU FPS target is claimed.
- The independent reviewer traced geometry, migration, sparse selection and fabrication statically; the lead executed the tests and section sweep. The initial browser run passed both new workflows on every engine but timed out in the pre-existing delayed-autosave check on WebKit. Final frozen build passed all 57.
- [Turning Pentagons screenshot](screenshots/catalog-pentagons.png). The 26 studies are new parameter recipes or retained Puragami originals, not copied Paragami geometry.

## Puragami update (previous release)

- `npm test`: **26 passed**, including V1 project migration, stable tile colour through parameter edits, deterministic randomization, 144 footprint/shape/base/angle fixtures, engraved STL, rear map orientation and 3MF packing.
- `npm run build`: exit 0, with the existing lazy Three.js chunk size advisory.
- Frozen production Playwright: **51 passed** across Chromium, Firefox and WebKit. New flows assert the >750 px desktop canvas at 1,000 px viewport height, full-height maximize, rear view, wire toggle, oblique rotation, pattern/global randomization and undo, and actual packed 3MF downloads with numbered parts. Initial failed runs surfaced resize readiness timing and a Chromium cancellation test timeout; the final run passed after checking fitted canvas readiness and editor/export recovery directly.
- Bambu Studio 02.08.02.61 `--info`, scratch settings: six engraved hex-coral objects in one generic A1 mini 3MF plus one marked STL all loaded as single manifold parts, with expected 35 × 40.414520 mm XY dimensions. It does not establish printer profile compatibility, actual toolpaths or physical engraving legibility.
- Independent reviewers checked cancellation wiring (the UI terminates and recreates the worker, including during sync compression) and found narrower actual material webs between engraved strokes than the original advisory. The engraving now checks spacing against the actual segment dimensions. Native slicer checking was repeated after that change.
- Printer dimensions are nominal: see the [3MF Core specification](https://3mf.io/spec/) and Bambu Lab [A1 mini](https://bambulab.com/en/a1-mini/tech-specs), [A1](https://bambulab.com/en/a1/tech-specs) and [P1S](https://bambulab.com/en/p1s/tech-specs) specifications. Generic 3MF export does not set device configuration, material, support or G-code.

The updated [Puragami benchmark](performance.json) used headless Chromium/SwiftShader at 1440 × 1000. A 2,500-tile baseline square project generated in 8.8 ms worker round-trip p95; 10,000 in 30.2 ms. A 2,500-part STL ZIP with engraving on took 5.49 s and was 12.45 MB. Software-renderer UI timing (149 ms median / 426 ms p95, including input automation and two frames) did not meet the provisional UI target in this measurement and is not a physical-GPU FPS benchmark. The settled viewport produced zero idle draw calls, and 30 palette edits did not increase the live GL buffer count.

The following sections record the original Relief Studio baseline for comparison, not Puragami's final timing or feature set.

## Original scope and method

The printable-model MVP is implemented: JavaScript React/R3F/Three.js SPA, procedural taper/peak solids, four fields, layout/shape/palette/print controls, local project persistence and fabrication exports. No backend, paid service, uploaded design, WASM CAD engine or copied reference mesh is required.

Verification was performed on an Apple M1 Max / 32 GiB macOS host with Node 26.13.0 and npm 11.20.0. Browser tests ran against a frozen Vite production build at `http://127.0.0.1:4173`, not a hot-reloading target. Browser engines: Chromium 159, Firefox 159 and Playwright WebKit 27.2 (not a claim of testing the installed Safari application).

## Checks

| Check | Observed result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Exit 0; locked dependencies installed. npm noted unapproved optional install scripts; build still succeeded without overriding that policy. |
| `npm test` | Exit 0; 17 tests passed. |
| `npm run build` | Exit 0. Vite retains a bundle-size advisory for the Three.js chunk: about 738 kB minified / 191 kB gzip. Renderer code is split/lazy-loaded; exports are lazy worker modules. |
| `npm audit --omit=dev --audit-level=moderate` | Exit 0; 0 reported runtime dependency vulnerabilities. This is not a full security audit. |
| `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npm run test:e2e` | 42 checks passed across Chromium, Firefox and WebKit in the production run; exit 0. |
| `npm run benchmark` | Exit 0; original generation, export, UI timing, idle draw calls, and colour-buffer lifecycle recorded below. |
| Bambu Studio 02.08.02.61 CLI `--info` | All seven checked STLs reported one manifold part, positive volume and expected dimensions. No G-code was generated or sent to a printer. |

The browser regression suite covers real canvas rendering and orbit changes; dimensions/family/pattern/rings controls and palette undo/redo; save/import/download/reload; binary STL and ZIP/SVG contents; PNG capture; 10,000-tile export cancellation and recovery; mobile drawer edits; unavailable local storage; text-draft numeric editing; invalid/future/falsy autosave preservation; delayed-write ordering; worker failure and retry. It rejects unexpected external HTTP(S) requests and uncaught page errors.

The geometry suite covers both families and all fields, seed determinism/coherence, input validation, boundary-size solids, positive volume, manifold/directed edge checks, invalid/inverted meshes, centred placement, local-to-assembly transforms, independent STLLoader round trips, archive contents, SVG escaping and cancellation.

## Native slicer inspection

Bambu Studio was invoked with a temporary isolated settings directory (`--datadir /tmp/relief-validation/bambu-settings`) and `--info` only. Cases:

| Shape | Nominal size, mm | Facets | Native result |
| --- | --- | --- | --- |
| Taper | 5 × 5 × 1 | 20 | Manifold, 1 part |
| Taper | 30 × 30 × 60 | 20 | Manifold, 1 part |
| Taper | 200 × 200 × 200 | 20 | Manifold, 1 part |
| Peak | 5 × 5 × 1 | 14 | Manifold, 1 part |
| Peak | 30 × 30 × 60 | 14 | Manifold, 1 part |
| Peak | 200 × 200 × 200 | 14 | Manifold, 1 part |
| First STL from an actual browser-worker 2,500-part ZIP | 30 × 30 × 7.741136 | 20 | Manifold, 1 part |

This substantiates slicer import, numeric scale and solid topology for those examples. It does not certify layer planning, supports, adhesion, material behaviour, assembly fit, mounting or a physical print.

## Performance observations and limits

Original measurements use headless Chromium/SwiftShader, 1440 × 1000, with baseline materials and no edge overlay/dynamic shadows. They are not a physical-GPU FPS certification or a benchmark on the proposed M1 Air / 8 GiB reference device.

- Worker round-trip p95: approximately 1.6 ms / 5.0 ms / 18.4 ms / 71.6 ms for 100 / 625 / 2,500 / 10,000 tiles respectively. Six timed samples after two warmups at each size; p95 here is the conservative maximum of that small sample.
- A 2,500-part print package took approximately 0.80 seconds and contained 2,500 STLs in a 1.09 MB ZIP.
- At 2,500 tiles, measured UI updates were approximately 138 ms median / 252 ms p95, including Playwright input overhead and two animation frames on a software renderer. The provisional 150 ms end-to-end target is **not certified/met by this measurement**; do not substitute the faster worker timings for complete UI latency.
- Thirty palette changes left live GL buffer counts unchanged (30 → 30). Palette updates reuse attributes and do not regenerate geometry.
- The settled viewport issued zero draw calls across the observed idle frame window. Autosave/last-frame work is allowed to settle before counting.
- Peak export working memory, sustained physical-GPU 60 fps, the complete 100-edit/20-preset resource budget and physical mobile-device performance have not been certified. Keep the 2,500-tile recommended baseline and treat 10,000 as a guarded stress limit.

## Independent review and execution limits

Economy workers authored initial engine work, retained unit tests, browser workflows and the README; a standard worker authored the editor. The lead inspected/repaired partial work and performed integration and final acceptance.

Separate read-only reviewers traced the complete edit/persist/import/export/cancel flow. Their findings drove serialized/revision-guarded autosave, preservation/recovery of invalid records, numeric drafts, full-3D camera fitting and current-revision export guards. Regression tests cover those failure paths.

The isolated Tester assignment could not start because the harness requires a preconfigured trusted `SUBAGENT_TEST_IMAGE`. No independent-container execution is claimed. The lead executed the actual unit/build/native/browser/performance checks locally instead; read-only subagent review and local execution are distinct evidence.

Early development had an IIFE/module-worker build error and browser timeouts while source/hot reload and renderer readiness were changing. The build was corrected to ES module workers, readiness/failure guards were added, and the frozen-production suites subsequently passed. Historical failing runs are not presented as passes.

## Deliberate remaining scope

No physical print or mounting-strength test. No paper unfolding, fused backing, mounting hardware, bed packing, 3MF/STEP/DWG export, arbitrary formulas, cloud account or collaboration. Autosave stores one active document, not a project library; downloaded JSON is the portable backup. Custom field blending and nonuniform palette thresholds remain future extensions.

Screenshots: [desktop](screenshots/studio-desktop.png), [mobile](screenshots/studio-mobile.png).
