# Parametric geometric wall-art designer

## Recommendation

Build a **browser-only, JavaScript React application using React Three Fiber and Three.js**, with an independent procedural geometry engine and JavaScript Web Workers. Start with **3D-printable modular wall art**, as confirmed. Defer paper unfolding.

The product is a designer, not a catalog viewer: users change the rules that generate an artwork, see the result immediately, and export individual printable pieces with an assembly map. Use original geometry, presets and branding—not copied Paragami models or templates.

**Status:** research and implementation plan only. No application has been implemented or benchmarked. The workspace was empty and is not yet a Git repository.

## 1. What the reference establishes

| Observed feature | Evidence | Implication for this app |
| --- | --- | --- |
| Modular wall relief built from many small parts | [Block Wave][1]: 200 blocks, 800 × 400 mm; [Crater Ring][2]: 225 blocks, 750 × 750 mm | Model a panel as individually addressable tiles, not one decorative surface |
| Tapered and pointed faceted forms arranged into larger patterns | Direct inspection of the public product images on [1] and [2] | Begin with a small set of procedural tile families plus spatial fields |
| Simplified live 3D preview | Both product pages explicitly describe preview simplification | Keep interaction cheap, but generate export geometry from canonical definitions |
| Whole-model, colour-group and individual-block downloads | Product descriptions on [1] and [2] | Individual parts and assembly identity are essential fabrication features |
| Numbered layout with position, orientation and colour | Product descriptions on [1] and [2] | Export a build map and manifest alongside meshes |
| Colour presets and local STL palette preview | [Free-template page][3] | Provide palette exploration, but do not confuse recolouring with geometry editing |
| Separate paper and 3D-printing workflows | [Homepage][4] and [package overview][5] | Treat paper nets as a distinct later geometry project |

The reference advertises STL/STEP/DWG on product pages; the general package overview also mentions DXF. This plan does **not** promise feature-for-feature format parity.

**Inspection limits:** public page text and two product images were examined. No live viewer interaction, purchase, email signup, gated model download, or physical print was performed. Arbitrary geometry editing on the reference site was not established; it is a proposed capability here.

## 2. Scope and boundaries

### Confirmed
- Users design original parametric geometric 3D models inspired by modular wall reliefs.
- JavaScript-only application; frontend framework may be selected for suitability and performance.
- First release prioritizes **3D-printable models**, live preview, STL export and editable project files.
- Paper cutting/folding templates come later.

### Recommended defaults, not additional confirmed requirements
- Authored source in `.js` / `.jsx`, with HTML/CSS; no TypeScript, Python, native CAD service or WASM dependency.
- Static SPA: no backend, accounts, cloud storage or paid API needed for core functionality.
- Desktop-first editing, with a responsive touch layout; mobile scene limits may be lower.
- WebGL2 baseline, rather than requiring WebGPU. Detect unsupported graphics and show a useful fallback.
- Local autosave plus downloadable project JSON; no silent uploads or analytics.
- Independent printable tiles with flat backs. Wall mounting, load-bearing hardware and a fused backing panel are outside the first release.

“Everything parametric” means every supported geometric feature is generated from saved numeric/discrete parameters, with no baked source meshes. It does not mean unrestricted CAD, arbitrary topology, or a node editor in the MVP.

## 3. Technology choice

| Approach | Strengths | Costs |
| --- | --- | --- |
| Vanilla Three.js + plain JS UI | Fewest rendering abstractions; direct control | More manual UI synchronization, undo, lifecycle and form plumbing |
| Preact + Three.js | Lightweight UI runtime; direct rendering control | More manual scene integration; smaller UI bundle does not solve mesh-generation cost |
| **React + React Three Fiber + Three.js** | Established editor/UI workflow; declarative scene lifecycle; demand rendering | Larger dependency baseline; must avoid per-tile React updates and render-loop state churn |

**Choose React + R3F.** Keep the geometry engine independent so React is not involved in generating vertices or exporting files. Start with merged low-poly geometry rather than adding a custom GPU geometry pipeline.

### Minimal supporting tools
- **Vite:** development and static build; module-worker bundling.
- **React state/reducer:** parameter state and bounded history initially; no extra state library until needed.
- **Three.js addons:** orbit controls and binary STL export; small R3F integrations rather than a broad UI/3D component suite.
- **IndexedDB:** local autosave and a small saved-project list; handle quota/private-mode failure explicitly.
- **fflate**, lazy-loaded: downloadable multi-file ZIPs.
- **Vitest + Playwright:** geometry/data tests and browser workflow checks.
- Plain CSS for the editor. No CAD kernel, generic CSG library or service worker required initially.

These are proposed dependencies, not installed or verified package versions. Pin compatible releases and audit licences when bootstrapping.

## 4. First-release user experience

1. Choose an original preset or start with a blank grid.
2. Set grid size, tile dimensions and gap; see derived physical panel dimensions.
3. Choose a tile family and a spatial pattern; edit parameters with sliders and numeric inputs.
4. Rotate/pan/zoom the preview; switch to front/top inspection and fit-to-view.
5. Adjust colours and a light direction to inspect relief without changing printable geometry.
6. Inspect tile count, maximum depth, selected-part dimensions and fabrication warnings.
7. Save/reopen the editable design or export a printable parts package.

### Editor layout
- **Left:** preset thumbnails and geometry/pattern controls, grouped into Layout, Shape, Pattern and Colour.
- **Centre:** large neutral-background viewport with clear faceted lighting and optional edge overlay.
- **Right or collapsible inspector:** selected tile ID, size, colour and validation messages.
- **Top toolbar:** project name, undo/redo, save/open, camera views, image export and print export.
- **Footer:** dimensions, part count, generation/export progress and quality mode.
- On narrow screens, controls become a drawer instead of squeezing the canvas.

Sliders have units and editable values. Commit one undo step per drag, not per pointer event. Provide reset-by-group, keyboard access, focus labels and a non-colour-only representation of warnings.

## 5. Parametric model

### Layout and dimensions

Use **rows, columns, tile size and gap** as the authoritative inputs. Panel size is derived; do not expose independently conflicting width/height inputs.

```text
panelWidth  = columns × tileSize + (columns − 1) × gap
panelHeight = rows    × tileSize + (rows − 1)    × gap
```

An initial 20 × 20 grid, 30 mm tiles and 1 mm gaps produces a 619 × 619 mm panel. This is a proposed starting preset, not a reference-site specification.

### Controls

| Group | Parameters | Initial proposed bounds / behaviour |
| --- | --- | --- |
| Layout | rows, columns | Integers 1–100 each; total ≤10,000, with device-tier warnings |
| Scale | tile size, gap | 5–200 mm; 0.5–20 mm gap; fit-check each resulting part |
| Relief | minimum/maximum total height | Default 5–60 mm; range 1–200 mm; enforce `baseThickness < minHeight ≤ maxHeight` |
| Base | base thickness | Default 2 mm; common flat-bottom skirt, constrained by total height |
| Tapered block | top-to-base width ratio, top offset X/Y | Top strictly positive and entirely inside the base footprint |
| Faceted peak | apex offset X/Y | Apex strictly inside the footprint; raised perimeter avoids a zero-thickness base edge |
| Orientation | quarter-turn rotation, alternating orientation mode | Preserve the square footprint; no arbitrary tilted/rotated base collisions |
| Wave field | direction, cycles across panel, phase | Controls a normalized directional wave |
| Ring field | centre X/Y, radial frequency, phase | Controls concentric relief; centre expressed in normalized panel coordinates |
| Bulge field | centre X/Y, radius, falloff, invert | Controls a smooth localized elevation/depression |
| Noise field | seed, spatial frequency, octaves | Seeded coherent noise, not independent frame-to-frame random values |
| Colour | palette, mapping mode, palette thresholds | Solid, height-based or position-based; no geometric regeneration |
| Print profile | bed X/Y/Z, minimum feature advisory | User-selected fabrication checks, not slicing parameters |
| View | camera, background, light direction, edge overlay | Display only; excluded from geometry exports |

Use one active spatial field in the MVP. Every preset is an ordinary parameter document; changing its values is never restricted to a prebuilt asset. Field blending, region overrides and image-derived height maps can follow.

### Two procedural primitive families

1. **Tapered block:** closed square bottom, vertical base skirt, inset/offset square top and triangulated side/cap faces.
2. **Faceted peak:** closed square bottom, base skirt, and triangular faces meeting at an offset apex.

Generate these as explicit connected polyhedra—not overlapping box/cone meshes. For a peak, use four bottom corners at Z=0, four matching perimeter corners at Z=baseThickness, and one apex at Z=height: two bottom triangles, eight skirt triangles and four perimeter-to-apex triangles, with outward winding. Keep the apex at least 1% of tile width inside each footprint edge. The tapered block replaces that apex with four top-ring vertices and a two-triangle top cap; constrain the entire top ring inside the base footprint. Test offsets near all allowed boundaries. These conservative constraints keep validation and support requirements manageable. Sharp apex fidelity remains printer-dependent and must be shown as an advisory, not a printability guarantee.

### Deterministic generation

```text
validated project parameters
  → grid coordinates + stable row/column tile IDs
  → field evaluation in normalized panel coordinates
  → height mapping: hMin + field01 × (hMax − hMin)
  → family parameters + orientation + palette assignment
  → canonical local solid meshes + assembly transforms
  → preview buffers OR fabrication export
```

Normalized coordinates make pattern placement predictable when grid density changes. Millimetre scaling changes physical dimensions without unexpectedly changing the number of pattern cycles. Seed, generator version and field algorithm version are saved.

### Project document

Store `schemaVersion`, `generatorVersion`, title, layout, primitive parameters, field type/parameters, seed, palette and print profile. Store camera/display settings separately within the document. Do not persist generated vertex buffers as the source of truth.

Tile IDs use grid coordinates and remain stable while those coordinates exist. Topology changes deliberately remove out-of-range IDs. Save preset parameters by value so changing a shipped preset does not alter existing projects.

Validate imported JSON before allocation: type, finite values, bounds, supported versions, maximum file size and tile count. Never evaluate user-provided JavaScript/formulas. Reject unsupported future versions rather than silently changing geometry.

## 6. Geometry, rendering and workers

### Canonical geometry
- The engine operates in millimetres, with the artwork in XY and depth along +Z.
- Every part has a flat Z=0 back, outward-facing triangles and positive enclosed volume.
- Enforce offset/taper constraints before meshing; reject invalid input with a specific message instead of silently clipping it.
- Use a shared canonical generator for preview, mesh validation, volume and export. No shader-only shape distortion.
- The initial families are already low-poly: display and export can share the same shape fidelity. Add preview/export tessellation differences only when curved families need them.

### Preview strategy
- Merge tiles into bounded chunks with vertex colours and a triangle-range → tile-ID map for selection; do not mount thousands of React mesh components.
- Ordinary `InstancedMesh` shares geometry; it cannot represent arbitrary independently deformed tiles merely through transforms. Use it only for genuinely reusable/affinely transformed shapes if profiling warrants it.
- Reuse materials, dispose replaced GPU buffers, update bounds and use demand rendering. Camera/control changes explicitly invalidate frames.
- Start with one directional light plus ambient illumination. Keep dynamic shadows and post-processing off the baseline path; edge overlays are optional.
- Limit pixel ratio by quality/device tier. Preserve real geometry and dimensions when reducing display quality.

### Worker protocol
- Start with **one geometry worker**, also used for bounded export jobs; add more only after measurement.
- Messages carry operation, project revision and quality. Responses carry revision, typed buffers, bounds, tile metadata and errors.
- Coalesce slider edits to the latest pending request. Discard stale responses. Split work into batches and yield so cancellation/new revisions can be processed; ignoring stale output alone does not cancel CPU work.
- Transfer buffers rather than duplicating large arrays. Do not detach buffers still used by the renderer.
- Export captures an immutable committed project snapshot. Show progress and cancel; terminate/recreate the owned worker if a job cannot cancel cooperatively.
- If a worker fails, retain the last valid preview and offer retry. Cap or disable export rather than freezing the main thread on an unbounded fallback.

## 7. Fabrication exports

### Required first-release outputs
- **Binary STL of an individual selected part.**
- **Parts ZIP:** per-tile STLs, project JSON, assembly manifest, and numbered SVG assembly map.
- **PNG preview:** presentation output, clearly distinct from fabrication geometry.
- **Project JSON:** standalone editable design download/import, independent of autosave.

Use Three.js STLExporter on temporary geometry built from the captured export snapshot, not the display scene. It must not export the floor, lights, selection outline, exploded presentation offsets or low-quality approximations.

### Part identity and placement
- Per-part files use consistent local print coordinates with their flat back at Z=0 and nonnegative bounding-box coordinates.
- The manifest records each part ID, filename, palette index, dimensions and the full transform from print-local to assembled coordinates.
- The assembly map has a declared viewing direction and an orientation marker for asymmetric parts. Test against a deliberately off-centre apex to catch mirroring/rotation mistakes.
- Reapplying manifest transforms must reconstruct the canonical assembly within numeric tolerance. Avoid baking rotation into a part and applying it a second time in the manifest.
- STL carries neither standard units nor colour. Write numeric coordinates in mm and state this in the manifest/readme and export dialog; preserve colour assignments in metadata/map and filenames.

### Validation
Block invalid geometry exports: non-finite coordinates, degenerate faces, open/non-manifold edges, inconsistent winding, nonpositive volume or invalid parameter combinations. Check manifoldness per part after tolerance-aware vertex welding; shared-position render vertices may be duplicated for flat normals.

Initial numeric policy: validate each part in local mm coordinates with `epsilon = max(1e-5 mm, partDiagonal × 1e-7)`. Use epsilon for position welding, epsilon² for triangle-area degeneracy and epsilon³ for nonpositive/near-zero volume checks; calibrate against Float32 STL round trips during the spike. Bounds round-trip error must be ≤max(0.001 mm, partDiagonal × 1e-6); volume error must be ≤max(1e-4 mm³, originalVolume × 1e-4). Include smallest-feature and maximum-offset fixtures so tolerances cannot silently weld distinct intended features.

Warn on printer-bed/height violations, very small top features or sharp tips. These are geometric advisories, not a substitute for a slicer, material settings or a physical print.

Whole-assembly and colour-group STLs are useful **follow-ups**, but remain multiple shells; concatenating triangles does not Boolean-union them into one printable backing panel. Do not label them as a fused solid. Defer 3MF, STEP and DWG rather than inventing unreliable conversion paths.

Initially print-profile checks cover each tile, not automatic bed packing or a slicer. Material use can later show enclosed solid volume, but do not present it as accurate filament mass without accounting for infill, walls and supports.

## 8. Performance targets

These are **proposed acceptance budgets**, not measured results. Record device, browser, viewport, pixel ratio, scene parameters and triangle/draw-call counts when benchmarking.

Proposed desktop reference: M1-class laptop with 8 GB RAM, current Chrome, 1440 × 900 viewport, pixel ratio capped at 1.5. Also validate Firefox and Safari on available hardware. Establish a separate mobile baseline before promising a mobile tile limit.

| Scenario | Target |
| --- | --- |
| Typical scene | 2,500 tiles, baseline materials, no dynamic shadows |
| Orbit/pan in typical scene | p95 frame time ≤20 ms, aiming for 60 fps |
| Geometry update in typical scene | p95 input-to-visible result ≤150 ms during slider edits |
| Main-thread work | No generation/export-caused task >50 ms in the typical workflow |
| Idle viewport | No continuous animation loop after controls settle |
| Stress scene | 10,000 tiles remains cancellable and navigable; lower display quality allowed |
| Typical parts export | 2,500 parts packaged within 10 seconds; cancel acknowledged within 500 ms |
| Resource lifecycle | No unbounded retained GPU buffers/history after 100 edits and 20 preset changes |
| Export guardrails | Preflight ≤128 MiB total download and ≤8 MiB per part; abort before allocation if exceeded |
| Export memory | Target ≤256 MiB additional working memory, including ZIP copies; measure in a profiling-capable browser |

Test at least 100, 625, 2,500 and 10,000 tiles. Limit imported project JSON to 1 MiB before parsing and retain at most 100 committed history snapshots. Preflight binary STL bytes using `84 + 50 × triangleCount` per file, plus map/manifest/ZIP overhead; generate parts sequentially and include compression/final-Blob copies in memory profiling. Until the spike validates higher sizes, 2,500 tiles is the supported baseline and 10,000 is a guarded stress limit, not a guaranteed device-independent workload.

Coalesce input, reduce draw calls and fix allocations before adding GPU deformation, a worker pool or a different framework. If stress targets fail, lower supported limits transparently rather than degrading export correctness.

## 9. Proposed source structure

```text
src/
  app/                 # editor shell, parameter controls, project state/history
  engine/              # schema, fields, tile builders, validation and units
  viewport/            # R3F scene, merged chunks, picking and cameras
  workers/             # generation/export message handling
  export/              # STL orchestration, ZIP, SVG map and manifest
  storage/             # IndexedDB autosave and project import/export
  presets/             # original versioned parameter documents
  tests/               # deterministic fixtures and retained regression tests
```

Keep the core callable from a test without React, a DOM, or WebGL. Avoid a generic plugin framework or node-graph architecture at this stage.

## 10. Implementation sequence and acceptance gates

These are internal development milestones, not separate promised releases. Version 1 includes all required exports in §7 after all four phases pass; the earliest fabrication proof is a selected-part STL. Start the spike with tapered blocks plus the wave field, then add the second family and remaining fields after the core export round trip works.

### Phase 1 — Geometry and fabrication proof
**Deliver:** two tile builders, four fields, validation, deterministic sample projects, one-part STL round trip and a minimal 2,500-tile render benchmark.

**Accept when:** every tested tile is closed and positive-volume; dimensions and seed reproduction are correct; an asymmetric tile exports/reimports with the right orientation; a candidate STL imports into a real slicer at the expected mm scale. Confirm the renderer can meet the baseline before building extensive UI.

### Phase 2 — Interactive designer
**Deliver:** static Vite app, editor layout, worker generation, numeric/sliding controls, presets, cameras, palette controls and tile inspection.

**Accept when:** all controls modify the canonical parameter model; fast slider movement cannot display stale geometry; colour/camera edits avoid remeshing; parameter errors are visible; the typical scene meets the agreed update/frame budgets.

### Phase 3 — Editable projects and print package
**Deliver:** bounded undo/redo, IndexedDB autosave with failure UI, JSON save/open, individual STL, parts ZIP, SVG map, manifest and PNG preview.

**Accept when:** save → reload/import → regenerate preserves geometry; undo/redo restores parameters; part IDs and map entries match; manifest transforms reconstruct the assembly; export snapshot stays consistent even if the live design changes; cancel leaves the editor usable.

### Phase 4 — Hardening and release candidate
**Deliver:** browser tests, visual fixtures, performance reports, accessibility pass, unsupported-WebGL/worker/storage handling, static production build and user-facing fabrication instructions.

**Accept when:** the full preset → edit → save/reopen → export → slicer workflow passes; invalid/oversized imports fail safely; context loss and export errors do not destroy projects; no new unexpected network requests occur during local project editing/export.

A representative physical print is required before claiming tested print quality. It needs printer access and a chosen material/profile; until then, report slicer validation separately from physical validation.

**Rough effort:** 15–25 focused engineering days for this bounded MVP, subject to the geometry/export spike. This is an estimate, not a delivery commitment; physical validation and broader mobile support may extend it.

## 11. Verification checklist

- Unit/property tests: field ranges, deterministic noise, dimension equations, parameter boundaries, finite vertices, oriented edge adjacency, positive volume and import validation.
- Test every primitive across minimum/maximum parameters plus randomized valid combinations; include maximum offsets, small tops, one-row grids and constant-height fields.
- Round-trip STL through an independent loader and compare bounds/volume within a scale-aware tolerance; do not require byte-identical STL ordering.
- Reconstruct exported parts from the manifest and compare with canonical world geometry.
- Browser workflows: slider drag, undo/redo, selecting tiles, save/reload/import, ZIP download, cancellation, stale worker response and storage failure.
- Cross-browser checks: current Chrome, Firefox and Safari; touch/keyboard behaviour where supported.
- Performance recordings: the scene sizes in §8, rapid edits, repeated presets, idle rendering and peak export memory.
- Slicer inspection: several height/taper extremes and asymmetric parts, at least one representative complete package. Record slicer/version, dimensions and any repair warnings.
- Physical checks, when hardware is available: flat-back adhesion, peak fidelity, correct orientation and assembly spacing. Mounting strength is not certified by this app.

No application tests were run during planning because there is no application yet. These are future acceptance checks, not passing test results.

## 12. Risks and deliberate deferrals

| Risk | Mitigation |
| --- | --- |
| Attractive preview but broken prints | Canonical CPU solids; per-part mesh validation; slicer and physical gates |
| Unique deformations defeat naive instancing | Start with merged low-poly chunks; profile before custom shaders |
| Overconstrained physical controls | Authoritative grid/tile/gap inputs; panel dimensions derived |
| Huge ZIP/history allocations | Bounds, sequential part generation, bounded history and explicit export limits |
| Lost or nonreproducible projects | Versioned parameter documents, seeded algorithms, explicit JSON downloads |
| Browser storage unavailable | Surface the error; keep editing possible and offer file export |
| Reference design/IP copying | Independent geometry formulas, presets, assets and branding; no proprietary-file reuse |
| Paper nets mistaken for a simple export | Later project with developability, seams, tabs, fold direction and sheet packing |

After the MVP, prioritize from actual user demand: hexagonal grids, field blending, bounded region edits, curved/twisted primitives, 3MF with part/material metadata, bed packing, and finally paper templates. New topology families must pass the same fabrication gates before release.

## Sources

[1]: https://www.paragami.com/products/3d-model-export-for-paragami-02_01-block-wave
[2]: https://www.paragami.com/products/3d-model-export-for-crater-ring-paragami-01_04-wall-art
[3]: https://www.paragami.com/pages/how-to-get-the-free-template
[4]: https://www.paragami.com/
[5]: https://www.paragami.com/pages/what-paragami-download-package-consists-of

- [React Three Fiber: scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance) — demand rendering, resource reuse and instancing.
- [Three.js: InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) — shared geometry and per-instance transforms/colours.
- [Three.js: STLExporter](https://threejs.org/docs/pages/STLExporter.html) — STL contains no standard units or colour; binary export.
- [MDN: Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) — worker execution, messages and bundler-relative module URLs.
