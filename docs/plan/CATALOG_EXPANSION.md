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
- Maintain version 2 additive defaults and validate extension data; existing projects use original geometry and colour. No backend or proprietary files.

## Stages
1. Layout and topology: contract, primitives, parameter model, depth/triangle-budget bounds.
2. Composition and integration: shape/field controls, grouped original studies, local stencil, previews, rear/SVG/pack handling.
3. Verification: geometry/layout/export property tests, browser workflows, independent review and native slicer samples. Explicitly note physical-test limits.

## Current phase
Shape engine and catalog synthesis in progress.

## Next step
Implement the closed procedural profiles and footprint types.

## Progress
- Clean worktree at eb45811. Catalog pages 1–5 inspected; no proprietary geometry/templates downloaded.
