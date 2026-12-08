# Per-design Paragami catalog audit

The [comparison matrix](coverage.tsv) covers 167 public product listings from pages 1–5 of the [all-products collection](https://www.paragami.com/collections/all); page 6 was empty. The read-only audit reviewed a representative public thumbnail for each distinct title, and checked product detail pages where the listing badge was ambiguous. It included no vendor file packages, no model replication, and no physical print analysis.

| Scope                                                   |        Count |
| ------------------------------------------------------- | -----------: |
| Distinct design variants                                |          125 |
| Advertised 3D export / paper-only variants              |      55 / 70 |
| Visual family analogue / partial / unsupported geometry | 21 / 93 / 11 |
| Bundle / non-design entries                             |        1 / 2 |

Obvious format and single-colour duplicates are grouped. Numbered, M/XL, named kit and tile versions remain distinct. All titles, source pages and direct product URLs are retained in the TSV. The suggested combinations of shape, footprint, pattern and pose are starting points, **not individually validated recipes**. `analogue_rendered` identifies an original corresponding exhibit; otherwise no per-row render or print guarantee is implied.

## What the comparison changed

- **Coral Shoal:** one individually printable thin-rim cup per irregular cell, variable bounds and independent tilt; inspired by the visible Coral Sponge 02 family, not a replica. Packed 3MF can fit more variable-size parts without reducing margins or spacing. Keep through-pores in Sponge Bed when that is the intended look.
- **Pebble Circles:** staggered circular footprints add a simple option for pebble, rounded and radial relief studies.
- **Terrace Basin:** image height maps and height bands let an original raster guide broad portrait, terrain and stepped-channel relief. A height map is coarse, not photographic colour transfer or a layer of arbitrary apertures.

## Meaningful remaining differences

- **Layered apertures and channel stacks:** Boat Hulls, Four Shells, Monument Lagoon and the Sand River series use distinct contoured sheets; a height map produces only a closed relief approximation. Earthworm Holes can evoke the openings with a stencil, not reproduce the layer cuts.
- **Swept or branching geometry:** Fishbone, Nautilus, Sandworm, Twisted Ribbon, Snowflake 001 and Ying and Yang need a sweep/strand/branch model rather than regular backed tiles. Christmas Tree Postcard is a pop-up; Möbius Strip uses slit-backed folded strips rather than proving a mathematical Möbius surface.
- **Authored imagery or tessellation:** Mona Lisa/Starry Night are at best raster-guided relief analogues; no per-cell image colour transfer. Random Pentagons and World Map lack the original pentagonal tessellation.
- **Fabrication:** no folded/cut paper patterns, actual mirror or planter mounting, electrical hardware, or layer-change toolpaths. Finish, print material, wall thickness and support details need real slicer and physical checks. Puragami’s exports and showcase are original.
