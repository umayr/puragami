# Public-source and Pages preparation

User chose Coral Shoal's visible assembly gaps (no print-bed clearance change), GitHub Pages plus public source, and MIT. No push, remote creation, or deployment authorized.

1. Compare pre/post Coral Shoal panel coverage and physical separation; preserve previous links/render settings. Commit verified baseline for reviewers.
2. Bounded independent review first, then simplify duplicated/unneeded or risky code across the visible source surface; no style-only wholesale reformat. Separate reviewer and design assignments. Lead coordinates, verifies, and applies fixes.
3. Expand the static gallery with original recipes in underrepresented families; capture from exact share URLs and manually inspect.
4. Prepare source license, third-party notices, static GitHub Pages workflow with manual deployment and validation. Test the project subpath, all unit/browser suites, and review what would be made public. Leave publication pending explicit authorization.

## Evidence and decisions

- Coral Shoal: requested gap .65 → .25 mm, rounding factor 1 → .35. Projected shoulder-outline coverage 87.79% → 94.65%; bed clearance remains 3 mm. The larger profiles need 19 mixed plates in the default fixture (previously 18). Old designs without the rounding control keep their original curve; non-organic footprints clamp to at least .5 mm when selected.
- Separate standard Reviewer inspected 24 runtime files after the gap change. Dense flared previews previously became simple tapered tiles: fixed with an eight-point cavity and minimal wall rings. Lead also aligned dense surface preview print heights with the canonical geometry so height grouping can’t change between preview and export, and removed stale editor chrome/CSS. Reviewer’s normals concern was not reproduced: a direct check of the installed Three.js helper confirmed that it returns and modifies the input non-indexed buffer.
- A separate economy implementer supplied four original compositions. Lead corrected nonexistent preset IDs and unsupported enum names, then rendered and visually inspected Leaf Fan, Mushroom Grove, Angular Quilt and Modular Bloom. The latter’s opening uses an original sampled flower-shaped stencil.
- Pages workflow and npm build include first-party MIT, the existing filament license, and generated notices for runtime dependencies; direct MIT text from the pinned React Three Fiber release fills its npm archive omission. Local prefixed static smoke passed. Local tracked-file and Git-history scans for common secret markers found none; this is not a full history or security audit. Owner must approve remote/push and public Git author metadata before publishing.
