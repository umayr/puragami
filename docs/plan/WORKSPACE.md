# Compact workspace

Remove decorative canvas and project headings. Use a viewport-height app shell with independently scrolling controls. Keep assembly metadata in a compact canvas HUD. Only show a part inspector after selection, with a keyboard-reachable first-part shortcut and dismiss control. Rename remains under collapsed Project settings. Desktop sidebar separator supports pointer and keyboard adjustment with browser-local width; mobile retains the drawer.

Verification: no document scroll on common desktop/mobile viewports; canvas selection/inspection/STL while maximized; drag and keyboard separator, bounded width and persistence; existing autosave/import/export and render checks across Chromium, Firefox and WebKit. Initial worktree clean at c99b5b9. Supplied screenshots both show below-canvas stats/part inspector requiring document scroll.

Integrated the economy worker's resize separator and verified it after fixing reload initialization (read from the separator's own mounted ref rather than a not-yet-attached ancestor ref). Initial focused run caught that failure; final production build, 34 unit tests and 63 cross-browser checks passed. Visually inspected desktop and mobile selected overlays and measured toolbar bounds down to 320 px. No fabrication-engine changes.
