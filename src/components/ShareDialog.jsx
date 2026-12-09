import shareStyles from './ShareDialog.module.css';
import styles from '../editor/Editor.module.css';
import React, { useEffect, useRef, useState } from 'react';
import { Copy, X } from 'lucide-react';

export default function ShareDialog({ url, error, onClose }) {
  const dialog = useRef(null),
    input = useRef(null);
  const [status, setStatus] = useState('');
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    // Removing an open native dialog closes it; calling close() in effect
    // cleanup would also enqueue a close event during Strict Mode's probe.
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus('Link selected. Copy it using your browser or keyboard.');
    }
  };
  return (
    <dialog
      ref={dialog}
      className={shareStyles.shareDialog}
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
    >
      <div className={shareStyles.shareContent}>
        <div className={shareStyles.shareHeading}>
          <h2 id="share-title">Share design</h2>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Close share dialog"
            onClick={() => dialog.current.close()}
          >
            <X size={17} />
          </button>
        </div>
        <p>
          Anyone with the link can open an editable copy. The link contains this design’s title and
          settings, including active stencil, height or colour-assignment grids. Source images,
          personal spool IDs and slicer templates are not included.
        </p>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <label className={shareStyles.shareField}>
            Design URL
            <input ref={input} value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
        <div className={shareStyles.shareActions}>
          <span role="status">{status}</span>
          <button type="button" className={styles.primaryButton} onClick={copy} disabled={!!error}>
            <Copy size={15} />
            Copy link
          </button>
        </div>
      </div>
    </dialog>
  );
}
