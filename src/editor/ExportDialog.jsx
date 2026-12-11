import styles from './Editor.module.css';
import { X } from 'lucide-react';
import { lazy, useEffect, useMemo, useRef } from 'react';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { printEstimate } from '../engine/estimates.js';
import { magnetBaseThickness } from '../engine/magnets.js';
const PlateExport = lazy(() => import('../components/PlateExport.jsx'));

export default function ExportDialog({
  closeDialog,
  size,
  printer,
  panel,
  canExport,
  job,
  exportPackage,
  exportWarnings,
  project,
  exportPlates,
  error,
  cancelExport,
}) {
  const dialog = useRef(null);
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);
  const close = () => dialog.current.close();
  // Only estimate from a panel that matches the current geometry.
  const estimate = useMemo(
    () => (canExport && panel?.tiles?.length ? printEstimate(project, panel) : null),
    [canExport, panel, project],
  );
  return (
    <dialog
      ref={dialog}
      className={styles.modal}
      aria-label="Export parts"
      onClose={closeDialog}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          close();
      }}
    >
      <button
        type="button"
        className={[styles.iconButton, styles.modalClose].join(' ')}
        aria-label="Close export dialog"
        onClick={close}
      >
        <X size={19} />
      </button>
      <h2>Export parts</h2>
      <div className={styles.exportSummary}>
        <div>
          <span>PARTS</span>
          <strong>{size.count.toLocaleString()}</strong>
        </div>
        <div>
          <span>PRINTER</span>
          <strong>{printer}</strong>
        </div>
        <div>
          <span>BUILD VOLUME</span>
          <strong>
            {project.print.bedX} × {project.print.bedY} × {project.print.bedZ} mm
          </strong>
        </div>
      </div>
      {estimate && <PrintEstimate estimate={estimate} />}
      <p>
        <strong>Parts ZIP:</strong> individual STL files, project JSON and both assembly maps.{' '}
        {project.print.engrave
          ? 'Rear IDs are recessed where the base and nozzle allow.'
          : 'Rear engraving is off; label parts as you remove them.'}
        {project.print.magnets &&
          (project.shape.baseThickness >= magnetBaseThickness(project.print.magnetDepth)
            ? ` Each part gets a ${project.print.magnetDiameter} × ${project.print.magnetDepth} mm magnet pocket where it fits.`
            : ` Magnet pockets need a ${magnetBaseThickness(project.print.magnetDepth)} mm base; thinner parts are exported without one.`)}
      </p>
      <button
        type="button"
        className={styles.outlineButton}
        disabled={!canExport || !size.count || !!job}
        onClick={exportPackage}
      >
        Download package
      </button>
      <OptionalFeature name="Plate options" fallback={<p>Loading plate options…</p>}>
        <PlateExport
          project={project}
          ready={canExport && !job && !!size.count}
          onExport={exportPlates}
        />
      </OptionalFeature>
      {exportWarnings.map((w, i) => (
        <p className={styles.warning} key={i}>
          {w}
        </p>
      ))}
      {job && (
        <div className={styles.progress}>
          <div>
            <span>{job.label}</span>
            <strong>{Math.round(job.progress * 100)}%</strong>
          </div>
          <progress max="1" value={job.progress} />
        </div>
      )}
      {error && (
        <p role="alert" className={styles.warning}>
          {error}
        </p>
      )}
      <div className={styles.modalActions}>
        <button type="button" className={styles.outlineButton} onClick={close}>
          Close
        </button>
        {job && (
          <button type="button" className={styles.primaryButton} onClick={cancelExport}>
            Cancel export
          </button>
        )}
      </div>
    </dialog>
  );
}

const grams = (g) =>
  g >= 1000 ? `${(g / 1000).toFixed(g >= 10000 ? 1 : 2)} kg` : `${Math.round(g)} g`;
const hours = (h) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${Math.round(h)} h`);

function PrintEstimate({ estimate: { colours, total, simplified } }) {
  return (
    <section className={styles.estimate} aria-label="Filament estimate">
      <p className={styles.estimateTotal}>
        <strong>
          ≈ {grams(total.grams)} · {Math.round(total.metres).toLocaleString()} m · ~
          {hours(total.hours)} printing
        </strong>
        <span>up to {grams(total.solidGrams)} if printed solid</span>
      </p>
      {colours.length > 1 && (
        <ul>
          {colours.map((c) => (
            <li key={c.index}>
              <span className={styles.estimateSwatch} style={{ background: c.color }} />
              Colour {c.index + 1}
              <span>
                {c.parts} part{c.parts !== 1 ? 's' : ''} · ≈ {grams(c.grams)} ·{' '}
                {Math.round(c.metres).toLocaleString()} m
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.estimateNote}>
        Rough guide for PLA, 1.75 mm filament, two walls and 15% infill
        {simplified ? ', from simplified preview geometry' : ''}. Your slicer&apos;s figures are
        authoritative.
      </p>
    </section>
  );
}
