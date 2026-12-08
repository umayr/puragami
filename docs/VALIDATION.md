# Validation

## Release checks

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:all
npm run verify:release
```

`test:all` uses Prettier, Oxlint, Stylelint, Vitest and Playwright. Playwright builds and serves the site, and tests the full design-to-export journey, static gallery links, native template downloads, and selected responsive and recovery paths. `verify:release` starts a strict static server under a GitHub Pages–style subpath and checks relative navigation, worker loading, the offline catalog and notices. Use the [release checklist](RELEASE.md) before publishing anything.

## Fabrication evidence and limits

Before the readability refactor, Bambu Studio’s CLI reported five tighter Coral Shoal STLs and all 16 objects on a packed plate as manifold. Bambu Studio and PrusaSlicer native template fixtures also passed local import checks on earlier builds. These are representative geometry and format checks, not slicer-version guarantees. No printer, material, joint tolerances, supports or hardware performance are certified. The geometry, share format and packing algorithms are unchanged by the readability refactor.
