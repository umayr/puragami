# Publish Puragami on GitHub Pages

Puragami is a static site. The npm package remains private: publish the GitHub repository and the built site, not a package to the npm registry.

## Verify the candidate

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:all
npm run verify:release
```

`verify:release` serves only `dist/` at a temporary localhost `/puragami/` prefix and checks the licensed build, gallery, exact design link, 3D worker and lazily loaded filament catalog. It does not deploy. `test:all` generates unit coverage in `coverage/` and builds the production site before running Playwright. To reuse an existing production build instead, serve it with `npm run preview -- --port 4173 --strictPort` and set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173`.

If changing a gallery recipe, regenerate and inspect the static assets before running the release tests: build, start preview, run `node scripts/build-showcase.mjs`, then build again. The browser checks ensure the local images link to the exact editable projects. Commit the generated `public/showcase.html` and WebPs, not `dist/`, browser test artifacts, or harness state.

## First publication (requires the owner)

1. Confirm the public repository owner/name and whether the existing Git history should be public. Review author identity/email and historical development notes before adding a remote or pushing. No remote is assumed by this project.
2. Once approved, put the source on the repository’s `main` branch. Keep the root [MIT license](../LICENSE), third-party overrides and [filament provenance](FILAMENT_CATALOG.md). The build includes the first-party license and runtime package notices; the filament dictionary retains its separate upstream notice. This is an independent project, not affiliated with Paragami.
3. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. In **Actions → Validate and publish GitHub Pages**, manually run the workflow on `main`. Ordinary pull requests and pushes only run checks; they never deploy. Leave the hosted URL unset in docs until Actions reports the deployment URL.
4. After deployment, open the reported site URL and its showcase; open a share link in a fresh browser and test the filament picker. Scheme and trailing slash matter for static subpaths. If using a custom domain, configure it separately in Pages and DNS; it isn’t needed for the initial release.

This repository ships original recipes and render images, not vendor meshes, paper templates, printer credentials or source slicer projects. The offline swatch suggestions are nominal and aren’t a stock or print-colour guarantee. Slicing and physical validation remain separate from release checks.
