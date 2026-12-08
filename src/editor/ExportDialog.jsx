import styles from './Editor.module.css';
import { X } from 'lucide-react';
import { lazy, useEffect, useRef } from 'react';
import OptionalFeature from '../components/OptionalFeature.jsx';
const PlateExport = lazy(() => import('../components/PlateExport.jsx'));

export default function ExportDialog({
  closeDialog,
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
  const dialog = useRef(null);
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);
  const close = () => dialog.current.close();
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
      <OptionalFeature name="Plate options" fallback={<p>Loading plate options…</p>}>
        <PlateExport
          project={project}
          panel={panel}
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
