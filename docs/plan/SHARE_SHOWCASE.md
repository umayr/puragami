# Shareable designs and showcase

## Requirements and decisions
- URL-only portable snapshot: a bounded, versioned base64url JSON hash, canonical project validation, no backend or private slicer template bytes. Opening a shared snapshot creates an editable working copy without touching the normal local autosave; Save creates a project file. URL should work on a fresh browser and while using a static host.
- Static separate showcase.html: curate actual saved Puragami variants, use real canvas-rendered local screenshots, link each to the exact encoded snapshot. Keep thumbnails and gallery off the editor's initial download.
- Improve visual hierarchy using compact plain product language, clear navigation and keyboard/mobile behaviour. Preserve the resizable one-screen workspace.
- Lightweight capabilities audit covering public listings, no exact catalog reproduction. t46s is an existing user-authorized pane performing a read-only comparison; no ownership of project writes. Lead handles engine and integration.

## Progress
- Worktree clean at 8998165. Re-fetched Paragami's public all-product pages 1–5; representative groups include familiar geometry, hexspires, motifs, bas-relief imagery/geography and a few genuinely unsupported topology/product workflows.
- Verified t46s live idle Pi at the same project, terminal creation 1796613325952, Pi PID 79013. Sent one read-only scoped assignment (first status filter was unsupported, verified before sending). 

## Implementation
- The scoped economy implementer authored the codec and initial unit tests; lead integrated editor state, native copy dialog, gallery, and geometry. A separate economy reviewer found no blocking defects in the URL entry and surface code (static review only).
- `t46s` delivered a read-only audit of pages 1–5 (page 6 empty) and representative product images. [The comparison](../CATALOG_COVERAGE.md) distinguishes original procedural analogues from unsupported workflows. The two added controls are Continuous surface and Tile pose; V4 reads V1–V3, keeps fixed pose as the default, and preserves tile identity and colour assignment.
- Eight WebP captures at 1120 × 840 and their exact project links are generated together. The showcase is separate static HTML/CSS, including when hosted below a path prefix. The editor uses plainer navigation, a compact toolbar and focus-safe mobile controls.
- Chromium clipboard write/read and directory-prefix hosting worked in local production checks. Initial browser runs found WebKit focus issues; share-close focus restoration and explicit traversal in the mobile drawer address them. See [validation](../VALIDATION.md) for results.
