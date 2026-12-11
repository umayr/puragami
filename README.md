# Puragami

Design tiled, 3D-printable wall art in your browser. Start with a design from **Showcase** or build your own from shapes, patterns and colours. Preview the assembled relief, then export the tiles and an assembly map.

## Run locally

Use Node.js 22.22.2+, 24.15+ or 26+ (CI uses 24) and a browser with WebGL2 for the 3D preview.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:5173/>.

## Save and share

Local projects autosave in the browser. Wait for **Saved locally** before closing the tab, or use **Save** to download a JSON backup.

**Share** creates an editable copy without overwriting your local project. Edits to a shared copy do **not** autosave. Anyone with the link can read the design, including active image-derived patterns, but not the original images, personal spool IDs or slicer templates.

## Print

- **STL:** Download one tile from the part inspector, or use **Export parts** for numbered tiles and front/rear assembly maps.
- **Portable 3MF:** Export packed plates without printer settings. Use this format when sharing geometry.
- **Native 3MF:** Use a trusted, unsliced Bambu Studio or PrusaSlicer project as a template. The export retains supported printer settings, including custom G-code; settings it does not recognise (for example, from a newer slicer) are left out and listed. Review them before printing or sharing.

Puragami packs parts; it does not slice them or send them to a printer. Check clearances, supports and purge space in your slicer.

## Test and release

```sh
npx playwright install chromium firefox webkit
npm run test:all        # Lint, unit tests and production browser tests
npm run verify:release  # Check the built site under a Pages-style URL
```

For native export changes, see the [slicer fixtures](test-fixtures/native/README.md) and run `npm run verify:slicers` with `-- --bambu <executable> --prusa <executable>`.

For GitHub Pages, select **GitHub Actions** as the publishing source. Merged PRs deploy after CI passes on `main`; direct pushes do not deploy automatically. To publish on demand, run **Deploy GitHub Pages** from Actions.

## License

[MIT](LICENSE). The offline filament colours come from SpoolmanDB-Community; see the [catalog source](public/filaments/source.json) and its [MIT notice](public/filaments/LICENSE.txt).
