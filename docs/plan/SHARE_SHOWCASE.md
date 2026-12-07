# Shareable designs and showcase

## Requirements and decisions
- URL-only portable snapshot: a bounded, versioned base64url JSON hash, canonical project validation, no backend or private slicer template bytes. Opening a shared snapshot creates an editable working copy without touching the normal local autosave; Save creates a project file. URL should work on a fresh browser and while using a static host.
- Static separate showcase.html: curate actual saved Puragami variants, use real canvas-rendered local screenshots, link each to the exact encoded snapshot. Keep thumbnails and gallery off the editor's initial download.
- Improve visual hierarchy using compact plain product language, clear navigation and keyboard/mobile behaviour. Preserve the resizable one-screen workspace.
- Lightweight capabilities audit covering public listings, no exact catalog reproduction. t46s is an existing user-authorized pane performing a read-only comparison; no ownership of project writes. Lead handles engine and integration.

## Progress
- Worktree clean at 8998165. Re-fetched Paragami's public all-product pages 1–5; representative groups include familiar geometry, hexspires, motifs, bas-relief imagery/geography and a few genuinely unsupported topology/product workflows.
- Verified t46s live idle Pi at the same project, terminal creation 1796613325952, Pi PID 79013. Sent one read-only scoped assignment (first status filter was unsupported, verified before sending). 

## Next
Implement sharing, curate renders, close a small number of practical catalog gaps, and verify final build.
