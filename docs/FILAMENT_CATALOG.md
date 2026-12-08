# Offline filament dictionary

**Palette → Match filament colours** lazily reads the bundled swatch dictionary. Narrow it by make, material, finish or name/code. Choose the current colours or a theme, suggest a palette, and explicitly apply the results. Matching uses OKLab distance of the supplied nominal single-colour HEX swatches; multicolour records are retained in the source catalog but excluded from automatic single-swatch matches. Similar preview colours are not a guaranteed printed match, an equivalent material, or evidence of availability. Profiles and slicer slot assignments remain user-controlled.

**My spools** keeps your own names, nominal swatches and optional codes in browser-local storage. A project can reference a spool by opaque ID and export its selected HEX; shared links do not include the personal spool list or names. Public source IDs can appear in print manifests. Distinct thickness/weight/refill variants with identical normalized colour descriptions share a swatch entry. Optional identifiers are source codes/EANs and are not guaranteed retail SKUs. The filter does not select spool diameter or availability; check those when buying or loading filament.

## Bundled source and attribution

- Source: [SpoolmanDB-Community](https://github.com/Icezaza2543/SpoolmanDB-Community), from its [public compiled catalog](https://icezaza2543.github.io/SpoolmanDB-Community/filaments.json). MIT terms are preserved in [`public/filaments/LICENSE.txt`](../public/filaments/LICENSE.txt). Snapshot revision and input SHA-256 are recorded in [`public/filaments/source.json`](../public/filaments/source.json).
- The snapshot had 52,177 raw entries. Normalization retains 30,176 swatch groups from 491 source makes, with make, product name, material, finish, nominal sRGB swatches, optional codes/EANs and diameters. Uncoloured entries are skipped, and sizes/refills are not presented as verified separate offerings.
- Paragami’s palette interface was used as a workflow reference, not copied. Its brand maps sometimes link to shop variants, but the public pages don’t constitute an openly licensed or complete SKU dictionary. FilamentColors.xyz provides CC BY 4.0 measured swatches; those are not included in this snapshot.

## Reproducibility

`node scripts/import-filament-catalog.mjs <verified-published-file> <upstream-LICENSE> <pages-commit-sha>` rebuilds the normalized binary and metadata. Check the source file digest against the recorded value when rebuilding the same snapshot; a newer upstream file is a catalog update and should be reviewed separately. The app never queries the upstream catalog or sends an inventory from the browser.
