# Research findings

## Initial reference observations
- https://www.paragami.com/ presents modular geometric wall art made as 3D-printed blocks, folded paper, or pre-cut paper kits; it is not merely a general origami modeller.
- Advertised 3D model outputs: STL / STEP / DWG. Paper outputs: PDF / DXF / SVG (availability varies by design).
- https://www.paragami.com/collections/all includes Block Wave, Crater Ring, Drapery Folds, Cracked Bulge, hexagonal HEXSPIRE kits, and organic cone-like designs. Product names and text are evidence; geometry still needs representative visual inspection.
- The free-template page describes local STL uploads (up to five materials) and palette presets. This does not establish that the site offers arbitrary geometry editing.
- Free files require email signup; no signup/download attempted.

## Representative product evidence
- Block Wave product page: default 800 × 400 mm, 200 blocks; tileable by mirroring; explicitly simplified live-preview geometry for smooth rendering.
- Crater Ring product page: default 750 × 750 mm, 225 blocks; explicitly simplified preview.
- Both product pages describe whole-model, by-colour, and individual-block files, filenames with block/colour information, and a PDF layout showing block position, number, orientation, and colour.
- Product pages advertise STL / STP / DWG, while the general package page lists STL / STEP / DXF. Treat format lists as page-specific, not universally consistent.
- Product-page copyright notices describe designs as proprietary. Build original procedural families and branding; do not copy source meshes, templates, assets, or exact named designs.
- Directly inspected two public product images: Block Wave shows square-based tapered blocks with changing height/top geometry; Crater Ring shows a square array of pointed faceted elements forming a radial relief. These are visual observations, not recovered formulas.
- Viewer text shows colour presets, but no arbitrary shape-editing workflow was established. No live browser interaction or model download was performed.

## Confirmed user scope
- First release: 3D-printable models, live parametric preview, STL export, editable project files. Paper templates are later.
- User allows the frontend framework to be chosen for suitability/performance.
- Proposed interpretation of JS-only: authored .js/.jsx modules, client-side geometry/export, no Python/native backend or WASM CAD dependency. CSS/HTML and development tooling are still needed.
- Proposed baseline: desktop-first static SPA, local project persistence, no accounts or cloud services.
- Proposed MVP: square grid with original tapered-block and faceted-peak primitives; directional waves, radial rings, bulges and seeded noise as interchangeable scalar fields. Hexagonal tiling, twist/complex shells and paper unfolding later.

## Technical guidance inspected
- React Three Fiber scaling-performance documentation recommends demand rendering, shared geometry/materials and instancing. Important constraint: ordinary InstancedMesh only shares an identical geometry; unique deformations need merged buffers or a more complex custom shader.
- Product preview simplification is a useful precedent, but export must use the same canonical geometry definitions and correct dimensions, not the display mesh or shader-only distortion.

## Final plan review
- Scoped architecture Planner supported React + R3F with a framework-independent canonical geometry engine, derived panel dimensions and worker-based generation. Lead verified these recommendations against source docs.
- A follow-up Planner identified useful gaps around explicit polyhedron topology, tolerance fixtures, export memory limits and milestone/release wording. Lead resolved these in IMPLEMENTATION_PLAN.md.
- Full v1 requires all four development phases; early selected-part STL is an internal proof, not a replacement for the parts ZIP/map acceptance criteria.
- Added scale-aware numeric thresholds, explicit peak connectivity, bounded JSON/history/ZIP allocations and a 2,500-tile supported baseline distinct from the 10,000-tile stress limit.
- Performance budgets and effort estimates are proposals, not measurements.
- Confirmed from Three.js STLExporter documentation: STL has no standard unit or colour metadata. Keep units/colour/assembly identity in the manifest and map.

## Research worker limitation
- A scoped Researcher could not retrieve the granted site URLs: its fetcher reported “Expected public text; no redirects followed.” It returned no supported findings.
- Lead web retrieval succeeded for the homepage, catalog, free-template page, both product pages and package page. Lead inspected the public product images directly. The failed worker report is not used as evidence.

## Workspace
- At project start, the working directory was empty and not yet a Git repository.
- Planning helper requires Git. Use docs/plan/ directly to avoid introducing repository metadata outside the request.

## Sources visited
- https://www.paragami.com/
- https://www.paragami.com/collections/all
- https://www.paragami.com/pages/how-to-get-the-free-template
- https://www.paragami.com/products/3d-model-export-for-paragami-02_01-block-wave
- https://www.paragami.com/products/3d-model-export-for-crater-ring-paragami-01_04-wall-art
- https://www.paragami.com/pages/what-paragami-download-package-consists-of
- https://r3f.docs.pmnd.rs/advanced/scaling-performance
- https://threejs.org/docs/pages/InstancedMesh.html
- https://threejs.org/docs/pages/STLExporter.html
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
