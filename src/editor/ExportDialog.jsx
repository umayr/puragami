import styles from './Editor.module.css';
import { X } from 'lucide-react';
import { lazy, Suspense } from 'react';
const PlateExport = lazy(() => import('../components/PlateExport.jsx'));

export default function ExportDialog({
  closeDialog,
  closeRef,
  size,
  printer,
  canExport,
  job,
  exportPackage,
  exportWarnings,
  project,
  panel,
  exportPlates,
  error,
  cancelExport,
}) {
  return (
    <div
      className={styles.modalBackdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Export parts">
        <button
          type="button"
          ref={closeRef}
          className={[styles.iconButton, styles.modalClose].join(' ')}
          aria-label="Close export dialog"
          onClick={closeDialog}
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
        <p>
          <strong>Parts ZIP:</strong> individual STL files, project JSON and both assembly maps.{' '}
          {project.print.engrave
            ? 'Rear IDs are recessed where the base and nozzle allow.'
            : 'Rear engraving is off; label parts as you remove them.'}
        </p>
        <button
          type="button"
          className={styles.outlineButton}
          disabled={!canExport || !size.count || !!job}
          onClick={exportPackage}
        >
          Download package
        </button>
        <Suspense fallback={<p>Loading plate options…</p>}>
          <PlateExport
            project={project}
            panel={panel}
            ready={canExport && !job && !!size.count}
            onExport={exportPlates}
          />
        </Suspense>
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
          <button type="button" className={styles.outlineButton} onClick={closeDialog}>
            Close
          </button>
          {job && (
            <button type="button" className={styles.primaryButton} onClick={cancelExport}>
              Cancel export
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
