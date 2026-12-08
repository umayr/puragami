# Coral sponge and seeded form variation

## Decision

- Preserve assembly lattice and one printable mesh per tile. Add clustered irregular mouths inside convex tile sectors, with optional real bores to the rear. Closed and through modes are deliberately separate; through tiles use SVG/manual labels. No general branching/Boolean/Voronoi engine.
- Add a single seeded variation amount paired with an independent seed. Use a per-cell, per-parameter hash, bound values, keep stable assembly/palette identity and do not vary mesh density, layout, printer, or global fields. Continuous surfaces preserve their seamless top field.
- Keep canonical triangle counts consistent across tiles of a given project/detail. Store actual per-tile base thickness for engraving.
- Preserve V1–V4 geometry unless the new controls are enabled, regenerate gallery snapshots for V5 and add a sponge example.

## Acceptance

- Repeatable geometry and export with new settings; safe meshes across footprints and bases, true bore boundary/topology, preserved budget, share/save migration, and production browser workflow.
- Lead builds/tests; bounded economy implementer provides seed sampler; independent reviewer checks the new geometry and export.
