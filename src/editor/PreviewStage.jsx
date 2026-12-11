import featureStyles from '../preview/Preview.module.css';
import styles from './Editor.module.css';
import {
  Camera,
  Check,
  Download,
  Focus,
  Grid3X3,
  Maximize2,
  Minimize2,
  Scan,
  X,
} from 'lucide-react';
import { lazy } from 'react';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { formatLength, formatSize, useUnits } from './units.js';
const Viewport = lazy(() => import('../Viewport.jsx'));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export default function PreviewStage({
  mobile,
  maximized,
  setMaximized,
  viewportRef,
  rendererReady,
  rendererUnavailable,
  project,
  panel,
  setSelectedId,
  selected,
  cameraMode,
  setCameraMode,
  fitToken,
  setFitToken,
  size,
  busy,
  error,
  warnings,
  selectedColor,
  dismissSelection,
  canExport,
  job,
  exportPart,
  inspectRef,
  canCapture,
  initialProject,
  update,
}) {
  const units = useUnits();
  return (
    <div className={featureStyles.stageColumn} inert={mobile ? true : undefined}>
      <div className={`${featureStyles.canvas} ${maximized ? featureStyles.canvasMaximized : ''}`}>
        <OptionalFeature
          name="3D preview"
          fallback={<div className={featureStyles.graphicsFallback}>Loading the 3D renderer…</div>}
        >
          <Viewport
            ref={viewportRef}
            onReady={rendererReady}
            onUnavailable={rendererUnavailable}
            project={project}
            panel={panel}
            onSelect={(tile) => setSelectedId(tile?.id ?? null)}
            selectedId={selected?.id}
            cameraMode={cameraMode}
            fitToken={fitToken}
          />
        </OptionalFeature>
        {panel && size.count === 0 && !busy && (
          <p className={featureStyles.emptyPreview} role="status">
            No tiles match this silhouette. Load a stencil, invert it, or choose a different
            silhouette.
          </p>
        )}

        <div className={featureStyles.canvasHud}>
          <div className={featureStyles.canvasSummary} aria-label="Design measurements">
            <span title="Assembly dimensions">{formatSize(size.width, size.height, units)}</span>
            <span title="Maximum depth">{formatLength(size.depth, units)} deep</span>
            <span
              title={
                size.count > 2500 ? 'Large previews and exports may take longer.' : 'Part count'
              }
            >
              {size.count.toLocaleString()} parts
            </span>
          </div>
          <div className={featureStyles.stageStatus} role="status">
            <span className={`${styles.statusDot} ${busy ? featureStyles.isBusy : ''}`} />
            {error
              ? 'Preview paused'
              : busy
                ? 'Generating'
                : panel
                  ? 'Preview ready'
                  : 'Preparing preview'}
          </div>
        </div>
        {(cameraMode === 'back' || panel?.simplified) && (
          <div className={featureStyles.canvasNote}>
            {cameraMode === 'back' && <span>REAR ASSEMBLY GUIDE</span>}
            {panel?.simplified && <span>SIMPLIFIED PREVIEW · EXPORTS USE FULL DETAIL</span>}
          </div>
        )}

        {selected && (
          <aside className={featureStyles.partOverlay} aria-label="Part inspector">
            <div className={featureStyles.partOverlayHeader}>
              <div>
                <span className={styles.eyebrow}>SELECTED PART</span>
                <h3>{selected.id}</h3>
                <label>
                  Inspect part
                  <input
                    type="range"
                    min="1"
                    max={panel.tiles.length}
                    value={panel.tiles.indexOf(selected) + 1}
                    aria-valuetext={selected.id}
                    ref={(input) => {
                      if (input && document.activeElement === inspectRef.current) input.focus();
                    }}
                    onChange={(e) => setSelectedId(panel.tiles[e.target.valueAsNumber - 1].id)}
                  />
                </label>
              </div>
              <button
                type="button"
                className={styles.iconButton}
                aria-label="Dismiss part inspector"
                title="Dismiss part inspector (Esc)"
                onClick={dismissSelection}
              >
                <X size={16} />
              </button>
            </div>
            <p>
              {formatLength(selected.height, units)} high · Row {selected.row + 1}, column{' '}
              {selected.column + 1}
            </p>
            <p className={featureStyles.partEngraving}>
              ID {String(selected.row + 1).padStart(3, '0')}
              {String(selected.column + 1).padStart(3, '0')}
              {selected.perforated ? ' · manual label' : ''}
            </p>
            <p className={featureStyles.selectedColour}>
              <span style={{ background: selectedColor }} />
              {selectedColor}
            </p>
            {warnings.length ? (
              <ul className={featureStyles.partWarnings}>
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : (
              <p className={featureStyles.allClear}>
                <Check size={13} /> No print warnings
              </p>
            )}
            <button
              type="button"
              className={styles.outlineButton}
              disabled={!!job || !canExport}
              onClick={() => exportPart(selected.row, selected.column)}
            >
              <Download size={14} /> Export selected STL
            </button>
          </aside>
        )}

        <div className={featureStyles.canvasTools} aria-label="Camera tools">
          {['perspective', 'front', 'back', 'side'].map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={cameraMode === mode}
              className={cameraMode === mode ? featureStyles.active : ''}
              onClick={() => setCameraMode(mode)}
            >
              {cap(mode)}
            </button>
          ))}
          <span />
          <button
            type="button"
            aria-label="Wireframe"
            title="Toggle triangle wires"
            aria-pressed={project.view.wireframe}
            className={project.view.wireframe ? featureStyles.active : ''}
            onClick={() => update('view', 'wireframe', !project.view.wireframe)}
          >
            <Grid3X3 size={16} />
          </button>
          <button
            type="button"
            ref={inspectRef}
            aria-label="Inspect first tile"
            title="Inspect first tile"
            disabled={!panel?.tiles.length || !canExport}
            onClick={() => setSelectedId(panel.tiles[0].id)}
          >
            <Scan size={16} />
          </button>
          <button
            type="button"
            aria-label={maximized ? 'Exit maximized preview' : 'Maximize preview'}
            title={maximized ? 'Exit maximized preview' : 'Maximize preview'}
            onClick={() => setMaximized(!maximized)}
          >
            {maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            aria-label="Fit to view"
            title="Fit to view"
            onClick={() => setFitToken((n) => n + 1)}
          >
            <Focus size={16} />
          </button>
          <button
            type="button"
            aria-label="Download PNG"
            title="Download PNG"
            disabled={!canCapture || !canExport || !size.count}
            onClick={() => viewportRef.current?.capture()}
          >
            <Camera size={16} />
          </button>
        </div>
        {initialProject && (
          <span className={featureStyles.sharedNote}>Shared copy · Save to keep edits</span>
        )}
      </div>
    </div>
  );
}
