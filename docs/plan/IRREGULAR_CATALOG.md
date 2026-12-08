# Irregular cups, filament palettes and public catalog comparison

## User decisions

Keep irregular cups as individually printable numbered parts for dense plate packing, with manual ID fallback. Bundle a verified broad offline swatch dataset and support personal spools. Audit distinct Paragami entries for original printable analogues rather than implementing paper kits, product-specific hardware or exact replicas.

## Work sequence

1. Seeded clipped convex cells with variable widths and one rounded mouth per part; circle as an independent footprint. Keep IDs deterministic and V1–V5 stable.
2. Preserve packing/clearance contracts and use the actual variable mesh bounds. Improve packing for varied parts; compare with the existing packer and keep the better result. Check no keep-out intrusion and no changes to installed slicer profiles.
3. Independently seeded colour assignments, offline swatch import/suggestions and release-pinned third-party licensing. t46s is auditing authoritative data sources; no live availability claims.
4. Per-design public catalog matrix; use original recipes to render and compare multiple new studies. Verify whether each claimed feature is visual resemblance, partial, or not supported.

## Evidence before implementation

- Coral Sponge 02 public close-ups show individually leaning, thin-rim cups with clearly variable sizes and cell shapes. Existing Coral Cup and Sponge both sit on fixed lattices, so parameter randomisation alone cannot close this gap.
- Current plate packing accepts actual `[w,d,h]` metadata but is shelf-only. Mesh packing, plate preview and assembly maps must be updated together when widths vary. Existing keep-outs and margins are safety contracts.
- The previous coverage document groups representative families only; the new comparison will enumerate distinct entries and mark visual versus fabrication coverage.

## Geometry pass

- Implemented V6 `Irregular cells`, `Circle`, and `Flared coral cup`. Rounded inset Voronoi cells are deterministic and keep requested gaps; print preview, STL/3MF and assembly maps use actual bounds. Flared cups have adjustable rim thickness and tilt. Existing designs keep the old generator paths. Two fresh showcase images (Coral Shoal and Pebble Circles) link to their renders.
- Bounded guillotine packing for unequal part sizes competes against the existing shelf. The 380-part Coral Shoal fixture uses 18 vs 21 plates in mixed mode and 21 vs 23 by colour, at the preset’s 220 × 220 mm bed, 5 mm margin and 3 mm spacing. 352 of 380 feet pass engraving eligibility; remainder use rear map/manifest. 61 unit tests and production build passed. Full browser and slicer checks pending after integration.
- Initial tests caught an out-of-range preset depth, geometry-version assertions, and collinear triangles from radial sampling of straight cell edges. Corrected the preset/expectations, and used strictly convex insets; retained geometry separation and packing regressions.
- t46s verified upstream and Community SpoolmanDB MIT sources, primary-confirmed FilamentColors.xyz CC BY 4.0 data, and public Paragami store-variant recommendations (no redistribution license). t46s also performed the read-only 125-design audit and independently inspected the geometry/packing changes with no high-confidence blockers found. Scoped implementer launches failed (`herdr-names` inventory lookup / exclusive non-scout gate); verified neither launch spawned a worker and implemented geometry in lead rather than retrying blindly.

## Colour and comparison pass

- Bundled 30,176 normalized swatches across 491 makes from the MIT SpoolmanDB-Community snapshot, lazy-loadable with provenance; never queried from the browser upstream. Palette suggestions use nominal perceptual matching and the selected filters. Local personal spool references are opaque in project links.
- Independent colour seed makes the pattern-to-palette mapping configurable with scatter or cluster distribution. Active selected colors and catalog refs share/export without carrying the custom inventory.
- The auditable matrix reconciles 167 product URLs and 125 distinct designs (21 family analogues, 93 partial, 11 unsupported); paper packages, hardware, open sweeps and exact replicas are outside the approved printable analogue scope. Image height maps and stepped bands improve some partial cases, and three new exact-link studies show the workflow. Twelve images recaptured.
- New browser checks passed 9/9 on the three engines. Initial full launch failed on a stray `EOF` in the new test file before tests could run; removed it and then passed the focused run. The full frozen production run passed 90/90; 66 unit tests passed after adding the explicit V5 sponge migration regression. Local Bambu Studio `--info` reported all 21 sampled STLs/3MF objects as manifold. Verified the actual mixed-plate browser action on Coral Shoal: 18 plates, first 3MF contained 16 model objects.
