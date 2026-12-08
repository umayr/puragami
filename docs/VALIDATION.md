# Validation

## Release checks

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:all
npm run verify:release
```

`test:all` uses Vite+ (`vp check`, `vp build`, and `vp test`), Stylelint, and Playwright. Playwright builds and serves the site, and tests the full design-to-export journey, static gallery links, native template downloads, and selected responsive and recovery paths. `verify:release` starts a strict static server under a GitHub Pages–style subpath and checks relative navigation, worker loading, the offline catalog and notices. Use the [release checklist](RELEASE.md) before publishing anything.

Run `npm run test:coverage` for per-file unit metrics in the terminal and in `coverage/index.html`, `coverage/coverage-summary.json`, and `coverage/lcov.info`. Unit coverage intentionally reports even untested UI, Web Worker, and IndexedDB files: browser tests exercise those separately and are not counted by V8. Engine, fabrication, and selected pure helpers have per-file regression floors in `vite.config.js`; project-wide floors also apply.

## Fabrication evidence and limits

Before the readability refactor, Bambu Studio’s CLI reported five tighter Coral Shoal STLs and all 16 objects on a packed plate as manifold. Bambu Studio and PrusaSlicer native template fixtures also passed local import checks on earlier builds. These are representative geometry and format checks, not slicer-version guarantees. No printer, material, joint tolerances, supports or hardware performance are certified. The geometry, share format and packing algorithms are unchanged by the readability refactor.
