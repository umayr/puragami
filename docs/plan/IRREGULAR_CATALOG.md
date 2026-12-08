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
- t46s verified upstream and Community SpoolmanDB MIT sources, primary-confirmed FilamentColors.xyz CC BY 4.0 data, and public Paragami store-variant recommendations (no redistribution license). Asked t46s to enumerate catalog recipes and unsupported entries. Scoped implementer launches failed (`herdr-names` inventory lookup / exclusive non-scout gate); verified neither launch spawned a worker and implemented geometry in lead rather than retrying blindly.
