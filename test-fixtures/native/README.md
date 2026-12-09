# Native importer fixtures

These are settings-only ZIP extracts, not printable models or complete slicer projects. The release check feeds them to the exporter, then opens **the generated plates** in both slicers. No original mesh, G-code, thumbnail, host, credential or personal configuration is included.

- `bambu.3mf`: profile measurements and slot settings from Bambu Studio 02.09.02.62’s bundled `Resources/calib/pressure_advance/auto_pa_line_single.3mf` (Bambu Lab A1). Retains numeric profile parameters and printer, process and filament identifiers. The round-trip checks slots 1 and 2 on the same plate.
  The native key allowlists in `src/export/profileKeys.json` contain setting names, not profile values. They cover the factory-derived Bambu settings and their Bambu Studio 02.09.02.62 resave, and the PrusaSlicer 2.9.7 expanded FFF settings. When upgrading, review new keys for local paths, host commands, free text and device identifiers before adding them. Known printer G-code is deliberately retained only in trusted native mode.

- `prusa.3mf`: six factual settings (bed, print height, nozzle, colour, printer ID and technology) from PrusaSlicer’s [2.9.7 seam test project](https://github.com/prusa3d/PrusaSlicer/blob/version_2.9.7/tests/data/seam_test_object.3mf). The round-trip uses its single configured extruder.

Both archives keep an empty model-settings marker; the exporter never needs the original models. Keep synthetic unit fixtures for invalid inputs and options not represented here.
