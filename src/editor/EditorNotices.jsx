import styles from './Editor.module.css';
import { X } from 'lucide-react';
import { downloadBytes } from '../project/files.js';

export default function EditorNotices({
  showLinkError,
  linkError,
  setShowLinkError,
  recovery,
  resumeAutosave,
  validationError,
  clearValidation,
  importError,
  setImportError,
  error,
  clearError,
  retry,
}) {
  return (
    <div className={styles.alerts}>
      {showLinkError && (
        <div role="alert">
          Could not open this design link. {linkError}
          <button
            type="button"
            aria-label="Dismiss link error"
            onClick={() => setShowLinkError(false)}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {recovery && (
        <div role="alert" className={styles.recoveryAlert}>
          <p>{recovery.message}</p>
          {recovery.hasOriginal && (
            <button
              type="button"
              onClick={() => {
                try {
                  downloadBytes(
                    JSON.stringify(recovery.raw, null, 2),
                    'relief-original-autosave.json',
                    'application/json',
                  );
                } catch {
                  setImportError(
                    'The original record cannot be encoded as JSON. It remains preserved in local storage.',
                  );
                }
              }}
            >
              Download original autosave
            </button>
          )}
          {!recovery.conflict && (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Replace the existing autosave with this current project? Download the original first if you need to keep it.',
                  )
                )
                  resumeAutosave();
              }}
            >
              Replace saved autosave
            </button>
          )}
        </div>
      )}
      {validationError && (
        <div role="alert">
          {validationError}
          <button type="button" aria-label="Dismiss validation error" onClick={clearValidation}>
            <X size={15} />
          </button>
        </div>
      )}
      {importError && (
        <div role="alert">
          {importError}
          <button
            type="button"
            aria-label="Dismiss import error"
            onClick={() => setImportError('')}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {error && (
        <div role="alert">
          {error}
          <button type="button" onClick={retry}>
            Retry
          </button>
          <button type="button" aria-label="Dismiss error" onClick={clearError}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
