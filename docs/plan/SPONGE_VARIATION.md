# Coral sponge and seeded form variation

## Decision

- Preserve assembly lattice and one printable mesh per tile. Add clustered irregular mouths inside convex tile sectors, with optional real bores to the rear. Closed and through modes are deliberately separate; through tiles use SVG/manual labels. No general branching/Boolean/Voronoi engine.
- Add a single seeded variation amount paired with an independent seed. Use a per-cell, per-parameter hash, bound values, keep stable assembly/palette identity and do not vary mesh density, layout, printer, or global fields. Continuous surfaces preserve their seamless top field.
- Keep canonical triangle counts consistent across tiles of a given project/detail. Store actual per-tile base thickness for engraving.
- Preserve V1–V4 geometry unless the new controls are enabled, regenerate gallery snapshots for V5 and add a sponge example.

## Acceptance

- Repeatable geometry and export with new settings; safe meshes across footprints and bases, true bore boundary/topology, preserved budget, share/save migration, and production browser workflow.
- Lead builds/tests; bounded economy implementer drafted the seed sampler, which the lead corrected and clamped to the canonical schema ranges. Independent reviewer found no blocking issues by static inspection only.

## Results

- `Coral sponge` partitions each convex footprint into three or four connected sectors. Mouth radii, anchor locations, rim heights and scallops vary repeatably. Optional bores cross the base without disconnecting it; a stepped base keeps the lower bore centered inside its inset foot. Free branching and arbitrary interlocking footprints remain out of scope.
- V5 uses an independent variation seed and one amount. Active base inset/thickness, shape offsets, upper rotation, height, taper, ridge, cup depth, lobes, strength, twist and curve are eligible. The surface mode varies the base only; categorical modes, mesh detail, reusable assembly transforms, palette, global fields, layout and print profile are fixed.
- 56 unit tests and production build passed. Initial unit run exposed a preset-group ordering issue and a legacy triangle ceiling for the first six-mouth prototype. Moving the preset into Organic and joining paired wedges fixed both while widening the holes. Nine screenshots were captured from production. Native Bambu `--info` reported 30 manifold samples (24 STLs across footprint/base/closure plus six in a packed plate). See `docs/VALIDATION.md` for the browser result.
