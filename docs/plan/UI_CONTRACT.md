# Editor implementation assignment interfaces

App is Relief Studio, an original premium parametric wall-art tool. Desired visual: warm off-white background, narrow left sidebar white cards, dark ink typography, subtle rules, burnt-orange primary action and active accent, large realistic faceted relief in central canvas. Top wordmark with small geometric logo, 'STUDIO / PARAMETRIC WALL ART' eyebrow. A complete useful editor, not generic landing page. Use lucide-react icons already installed, local fonts only. Responsive slideout controls mobile. Do not use remote assets/fonts.

Existing engine schema/API in ENGINE_CONTRACT.md and project.js. Use every geometric control meaningfully. Field-specific controls; show dimensions derived, no conflicting panel input. Keep JSX legible.

Lead provides these imports in src/studio.jsx (DO NOT implement them):
- `useProject()` => `{project, update(group,key,value), replace(project), undo(),redo(),canUndo,canRedo,beginEdit(),endEdit(),saveState,validationError,clearValidation()}`. group is 'layout','shape','field','palette','print','view'; for title use update(null,'title',value). update validates whole project and shows error without corrupting canonical state. begin/end group gestures. replace validates/imports and resets selection via app. autosave is automatic, saveState one of 'Loading','Saving','Saved locally','Local save unavailable'.
- `useStudioWorker(project)` => `{panel,busy,error,retry(),job,exportPart(row,column),exportPackage(),cancelExport(),clearError()}`. panel null until ready then `{positions,tiles,width,height,depth,count}` with tile metadata from engine; error string or null; job null or `{label,progress}` progress0..1. Download is handled by export functions. Worker preview regenerates only geometry, not colors/views.
- `downloadProject(project)` triggers JSON file download.
- `openProjectFile(file)` async returns validated project or throws readable error; max1MiB.

Lead provides src/Viewport.jsx default export forwarded-ref React component:
`<Viewport ref={viewportRef} project={project} panel={panel} onSelect={tile=>...} selectedId={selected?.id} cameraMode={cameraMode} fitToken={fitToken} />`. ref.capture() triggers PNG download. modes 'perspective','front','side'. Handles scene controls/picking and unavailable WebGL itself.

App/Controls ownership:
- App.jsx owns top toolbar/project title with UI for save/open via hidden file input, undo/redo; presets (PRESETS with names and mini procedural CSS or inline SVG thumbnails), left controls sections; stage with perspective/front/side and fit buttons; selected tile inspector with id,height,printWarnings, STL export; palette choices and per-color inputs; parts count/dimensions/footer; print-profile controls; export package dialog explaining mm/no colours in STL/parts plus map, warnings, progress/cancel. Explicit primary 'Export parts' action and optional 'Export selected STL'; PNG via viewport ref. Show loading/error/retry/storage states, 2500 tile recommended baseline warning for >2500; don't silently drop scope. User must select tile through viewport or 'Inspect first tile' accessible action.
- Controls.jsx can hold reusable labeled Slider/numeric input, Section, Select. Use label htmlFor IDs and accessible input names (e.g. 'Rows', 'Columns', 'Tile size', 'Maximum height', 'Pattern', 'Shape', 'Frequency', 'Seed'); precise units. Use explicit type=button. range+number input pair differentiate numeric label if needed to avoid duplicate getByLabel ambiguity. begin/end gestures on pointerdown/up/keyboard or number focus/blur. Invalid numeric edits need not be accepted; hook shows validationError.
- styles.css all editor styling incl responsive/mobile/menus/modal/focus-visible; no CSS frameworks. Aim polished layout with generous canvas, compact purposeful controls and excellent typography.
- Errors should be visible role=alert and dismissible. Export dialog role=dialog with aria label, close button; Escape support/focus behaviour if feasible. File input accept JSON; catch import errors.

First default project supplied by useProject is defaultProject() (20x20 terracotta wave). PRESETS selecting uses structuredClone(preset.project), never mutate globals. Preset choice should not itself export or lose undo history; replace handles history. Show status 'Generating' while busy but retain preview. Disable STL until valid selected tile; refresh selection by ID against latest panel (never keep stale height after edits). Exports use captured latest canonical project. During export edits are allowed; downloading is a snapshot. Keep cancel enabled.

No production worker/storage/viewport code belongs to this assignment. Do not change dependencies/engine contracts.
