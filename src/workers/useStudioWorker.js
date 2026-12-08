import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadBytes, filename } from '../project/files.js';

export function useStudioWorker(project) {
  const [panel, setPanel] = useState(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(null),
    [exportError, setExportError] = useState(null),
    [job, setJob] = useState(null),
    [epoch, setEpoch] = useState(0),
    [readyKey, setReadyKey] = useState(null);
  const worker = useRef(null),
    latest = useRef(project),
    revision = useRef(0),
    jobSequence = useRef(0),
    exportJob = useRef(null);
  useEffect(() => {
    latest.current = project;
  }, [project]);
  const geometryKey = JSON.stringify([project.layout, project.shape, project.field]);
  useEffect(() => {
    let instance;
    try {
      if (!globalThis.Worker) throw Error('Web Workers are unavailable in this browser.');
      instance = new Worker(new URL('./studio.worker.js', import.meta.url), {
        type: 'module',
      });
      worker.current = instance;
      instance.onmessage = ({ data }) => {
        if (data.type === 'panel' && data.revision === revision.current) {
          setPanel(data.panel);
          setReadyKey(data.geometryKey);
          setBusy(false);
          setError(null);
        }
        if (data.type === 'progress' && data.id === exportJob.current?.id)
          setJob({ label: exportJob.current.label, progress: data.progress });
        if (data.type === 'download' && data.id === exportJob.current?.id) {
          downloadBytes(data.bytes, data.filename, data.mime);
          exportJob.current = null;
          setJob(null);
        }
        if (data.type === 'error') {
          if (data.revision !== undefined && data.revision !== revision.current) return;
          if (data.id) {
            if (data.id !== exportJob.current?.id) return;
            setExportError(data.message);
            exportJob.current = null;
            setJob(null);
          } else {
            setError(data.message);
            setBusy(false);
            setReadyKey(null);
          }
        }
      };
      const failed = (message) => {
        instance.terminate();
        if (worker.current === instance) worker.current = null;
        setReadyKey(null);
        setError(message);
        setBusy(false);
        setJob(null);
        exportJob.current = null;
      };
      instance.onerror = (event) => {
        event.preventDefault();
        failed(
          'The geometry worker stopped. Retry to recover your preview; your project is preserved.',
        );
      };
      instance.onmessageerror = () =>
        failed('The worker response could not be read. Retry the preview.');
    } catch (failure) {
      // Worker construction failure is an external state change.
      // oxlint-disable-next-line react/set-state-in-effect
      setError(failure.message);
      setBusy(false);
    }
    return () => {
      instance?.terminate();
      if (worker.current === instance) worker.current = null;
    };
  }, [epoch]);
  useEffect(() => {
    if (!worker.current) return;
    // Gate downloads until the new worker revision has rendered.
    // oxlint-disable-next-line react/set-state-in-effect
    setBusy(true);
    setReadyKey(null);
    const next = ++revision.current;
    const timer = setTimeout(
      () =>
        worker.current?.postMessage({
          type: 'generate',
          revision: next,
          geometryKey,
          project: latest.current,
        }),
      25,
    );
    return () => clearTimeout(timer);
  }, [geometryKey, epoch]);
  const startExport = useCallback(
    (kind, row, column, options) => {
      if (exportJob.current || !worker.current || readyKey !== geometryKey || busy || error) return;
      const id = `job-${++jobSequence.current}`,
        snapshot = latest.current,
        label =
          kind === 'plates'
            ? 'Packing printer plates'
            : kind === 'package'
              ? 'Building print package'
              : 'Preparing selected part';
      exportJob.current = { id, label };
      setJob({ label, progress: 0 });
      setExportError(null);
      worker.current.postMessage({
        type: 'export',
        kind,
        row,
        column,
        id,
        project: snapshot,
        filename: filename(snapshot.title),
        options,
      });
    },
    [readyKey, geometryKey, busy, error],
  );
  const cancelExport = useCallback(() => {
    if (!exportJob.current) return;
    worker.current?.terminate();
    worker.current = null;
    exportJob.current = null;
    setJob(null);
    setEpoch((n) => n + 1);
  }, []);
  return {
    panel,
    busy,
    error,
    exportError,
    clearExportError: () => setExportError(null),
    canExport: readyKey === geometryKey && !busy && !error,
    retry: () => {
      exportJob.current = null;
      setJob(null);
      setError(null);
      setEpoch((n) => n + 1);
    },
    clearError: () => {
      setError(null);
      if (!worker.current || readyKey !== geometryKey) setEpoch((n) => n + 1);
    },
    job,
    exportPart: (r, c) => startExport('part', r, c),
    exportPackage: () => startExport('package'),
    exportPlates: (options) => startExport('plates', undefined, undefined, options),
    cancelExport,
  };
}
