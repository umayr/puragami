# Puragami — feedback implementation

## Scope
Puragami (plastic + origami); full-height desktop stage, rear view and recessed ID/orientation mark plus mirrored map, stable tile colours, continuous relief rotation, more parameters/base types including hex/coral, shape/category/global randomization, wire view, and printer presets + packed generic 3MF plates. No printer connection, G-code generation, proprietary slicer project or deployment.

## Architecture
Extend the deterministic CPU engine rather than switch to CSG or a CAD kernel. Use explicit polygon rings for expanded geometry, with all rotated tops constrained inside the footprint; validate exports and keep legacy projects readable. Mark backs using small recessed 2D outlines (triangulated underside and cavity walls), not raised bumps; unmarkable tiles need an explicit fallback. Use generic 3MF Core (one build per file) and conservative rectangular packing grouped by colour; keep machine settings/material/keep-out regions in the slicer. Continue to use the abortable export worker pipeline.

## Verification
1. Engine: preserve V1 practical geometry/colour appearance, verify all mesh combinations and continuity of colour assignment. 
2. Fab: marked STL and mirrored map agree; valid closed solids; plate fit/no overlap, 3MF opens in native slicer with correct dimensions and IDs.
3. UI: responsive viewport, front/back/wires, randomizers/undo, old imports, packed print flow and print warnings. 
4. Run unit, frozen build and browser E2E; independently review the geometry/fabrication changes.

## Progress
- Working tree inspected clean at 892f747. Existing tests cover autosave, relief bounds and base-orientation invariants. Confirmed user choices via ask_user.
- 3MF reference: https://3mf.io/spec/ and https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md
- Bambu presets use manufacturer's nominal rectangular volume; verify actual part/edge and machine-specific keep-outs in slicer. Bambu A1 mini 180×180×180 mm, A1/P1S 256×256×256 mm, from the respective quick-start guides.
