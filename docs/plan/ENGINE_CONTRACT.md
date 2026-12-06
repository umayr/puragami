# Implementation interface (v1)

Plain JS modules, no React/DOM in engine/export. All coordinates millimetres. Local printable tile lies in X/Y [0,tileSize], Z>=0. Panel XY is centred about origin, +Z depth. Row 0 is top of the front-view assembly (positive Y). Tile ID `R01-C01` (1-based padded to 2 digits minimum).

## src/engine/project.js
- `createDefaultProject()` returns a fresh JSON-serializable document.
- `validateProject(value)` returns a clean deep-cloned canonical project, throws Error with readable parameter path on invalid input. Reject unknown schema/generator versions, NaN/Infinity, oversized grids; don't silently repair invalid geometry.
- `parseProject(text)` max1MiB JSON import then validation.
- `dimensions(project)` => `{width,height,depth,count}` (depth=maxHeight).
- `PRESETS` array of `{id,name,description,project}`; at least four original presets, one for each field. Projects are complete documents.
- `PALETTES` array of `{name,colors}`.
- `colorIndex(project, tile)` palette assignment from height/value or position or solid; does not affect mesh geometry.

Canonical project shape:
```json
{"schemaVersion":1,"generatorVersion":1,"title":"Tidal study","layout":{"rows":20,"columns":20,"tileSize":30,"gap":1},"shape":{"family":"taper","minHeight":6,"maxHeight":60,"baseThickness":2,"taper":0.32,"offsetX":0,"offsetY":0,"rotation":0,"alternate":false},"field":{"type":"wave","frequency":1.6,"angle":35,"phase":0,"centerX":0.5,"centerY":0.5,"radius":0.6,"falloff":2,"invert":false,"seed":42,"octaves":3},"palette":{"colors":["#d4c5a9","#bda880","#968368","#716452","#4d493e"],"mode":"height"},"print":{"bedX":220,"bedY":220,"bedZ":250,"minFeature":1},"view":{"edges":false,"lightAngle":45,"background":"#e9e8e2"}}
```
- family `taper|peak`, field `wave|rings|bulge|noise`, palette mode `height|position|solid`.
- offsetX/Y normalized -0.45..0.45; for taper actual max allowed magnitude on each axis `(1-taper)/2 - 0.01`. Keep taper in .05.. .95. Peak offsets at most .45. Rotation 0,90,180,270, alternate boolean.
- layout rows/columns int1..100, tileSize5..200, gap.5..20. Height1..200, base .2..20 < minHeight <=maxHeight. Palette1..8 hex RGB colors. Field frequency .1..12, angle/phase0..360, centre0..1, radius.05..2, falloff.2..8, seed uint32, octaves int1..6. Bed5..1000 and feature .1..5. view light0..360/background hex/edges boolean. Title max80; all key types validated.
- schema canonicalization ignores/removes unknown keys. Never eval formulas or HTML.

## src/engine/geometry.js
- `fieldValue(project,u,v)` => deterministic normalized0..1 scalar; four fields and coherent seeded noise.
- `generateTile(project,row,column)` => `{id,row,column,height,value,positions,transform}`; `positions` Float32Array unindexed outward-wound triangle XYZs in PRINT LOCAL coords; rotation NOT baked, transform is a Three.js-compatible 16-element column-major matrix from print local to centred world assembly. quarter-turn rotates around tile centre; row0 top. No negative scale.
- `validateMesh(positions)` => `{valid,errors,volume,bounds:{min:[x,y,z],max:[x,y,z]},triangles}`. Check manifold edge incidence AND directed winding, degenerate/non-finite triangles and positive volume using tolerance-aware welding.
- `generatePanel(project)` => `{positions,tiles,width,height,depth,count}` merged world triangle Float32Array, `tiles` includes tile metadata and `start`/`count` (vertex ranges), not per-tile positions. Intended for tests/small scenes; worker may batch generateTile directly.
- `printWarnings(project,tile)` => array of warning strings (printer fit, top size/sharp tip).

## src/export/fabrication.js
- `tileSTL(project,row,column)` => Uint8Array binary STL from validated canonical local mesh, Three.js STLExporter addon (no preview dependency).
- `assemblySVG(project,tiles)` => escaped string, labels/orientation markers, front view explicitly indicated, correct physical aspect/units.
- `buildPackage(project,{onProgress,signal}={})` => Promise<Uint8Array> ZIP via fflate containing parts/Rxx-Cxx-colourN.stl, project.json, manifest.json, assembly.svg, README.txt; manifest {units:'mm',view:'front (+Z)',parts:[{id,filename,row,column,height,paletteIndex,color,transform,dimensions:[x,y,z]}], projectVersion:1}. All transforms exact same as generator. Update progress0..1; yield every32parts for cancellation, abort with AbortError. Immutable validated snapshot; caps128MiB output,8MiB each,preflight. No DOM or file download here; UI handles Blob.

Tests must cover every family/field, min/max dimensions, off-centre asymmetric rotated manifest reconstruction, winding/volume, invalid imports, determinism, SVG labels/escaping and ZIP/STL roundtrip with THREE STLLoader. Keep test runtime practical; record tests actually run.
