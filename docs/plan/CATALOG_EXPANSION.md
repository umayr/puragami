# Puragami shape library expansion

## Goal
Cover all six user-requested design families with original editable generators, not reproduce Paragami's proprietary catalog pieces. Preserve flat-backed modular exports, deterministic projects, locked tile colours and printer plate compatibility.

## Reference findings
Public [catalog pages 1–5](https://www.paragami.com/collections/all) list tapered and twisting boxes, Random Pentagons, triangular waves, radial craters and helix ramps, Coral Sponge, mushrooms, leaves, Moss Wall, water whorls, shell/hemisphere studies, silhouette projects (World Map), and Mosaic. Names and images are inspiration, not recovered parameters. Extend the design space beyond the user's initial list with dome/ripple and leaf-vein profiles, configurable masks and repeat motifs.

## Approach
- Copying each catalog item would add fixed designs, not a parametric generator. A CAD/CSG editor would add dependencies and broaden the printability problem. Keep the existing closed-mesh engine and add independent **footprint × relief profile × spatial pattern × silhouette** dimensions instead.
- Footprints: existing square/hex unchanged; equilateral triangular up/down lattice with physical edge gaps, regular pentagons on a spaced grid (regular pentagons do not tessellate).
- Relief profiles: existing taper/peak/ridge/coral plus twisted polygon, rounded cone, folds, bowl, helical ramp, dome, leaf, mushroom, moss, ripple.
- Spatial patterns: existing wave/rings/bulge/noise plus angular folds, crater, spiral, ripples, repeating mosaic.
- Silhouette selection: built-in oval, diamond, archipelago; optionally sample a local raster stencil with black/transparent background. Omit hidden cells from all exports without renumbering.
- Save version 3 and read V1/V2 with compatible defaults; this prevents old builds from silently dropping silhouette data. Preserve colour assignments. Refine unsafe extreme coral and ridge sidewall geometry. No backend or proprietary files.

## Stages
1. Layout and topology: contract, primitives, parameter model, depth/triangle-budget bounds.
2. Composition and integration: shape/field controls, grouped original studies, local stencil, previews, rear/SVG/pack handling.
3. Verification: geometry/layout/export property tests, browser workflows, independent review and native slicer samples. Explicitly note physical-test limits.

## Current phase
Implemented and verified locally.

## Next step
Hand off the verified local preview and usage notes.

## Progress
- Clean worktree at eb45811. Catalog pages 1–5 inspected; no proprietary geometry/templates downloaded.
- Scoped form Implementer produced profiles with known tessellation/curve gaps. Lead fixed tessellation, made moss curve effective, integrated caps and added exact footprint and assembly handling. Study worker authored 18 original recipes; expanded to 20 plus six existing studies.
- Added local PNG/JPEG/WebP stencil sampled to a validated 48×48 mask, built-in silhouettes, grouped library and mesh thumbnails. Stencils preserve original coordinates and are enforced by exports.
- Independent static reviewer found no actionable issues. Later numerical cross-section sweep detected extreme sidewall crossings; fixed coral phase and triangle ridge ring correspondence, added derived tests and reran successfully (2800 sampled planes).
- Unit 34/34, build exit 0 (existing Three.js advisory), final frozen browser suite 57/57, native Bambu Studio --info exit 0 with 20 manifold fixtures. Earlier browser run had an unrelated delayed-autosave timeout on WebKit; final run passed.
- No physical print or revised hardware frame-rate certification. Verified dense preview uses reduced detail without altering fabrication settings. Captured Turning Pentagons screenshot.
