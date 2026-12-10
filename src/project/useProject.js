import { validateEdit } from './validateEdit.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultProject, validateProject } from '../engine/project.js';
import { AutosaveConflict, storedProject } from './storage.js';
import { editProject, pushHistory, travelHistory, sameProject, emptyHistory } from './edits.js';

let saveQueue = Promise.resolve();
const TEXT_INPUTS = new Set(['text', 'search', 'url', 'email', 'tel', 'password', 'number']);
// Leave native undo to fields that edit text; sliders and toggles use project history.
export function editsText(target) {
  if (!target) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  return target.tagName === 'INPUT' && TEXT_INPUTS.has(target.type);
}
export function useProject(initialProject = null, beforeSwitchRef) {
  const [project, setProject] = useState(() => initialProject ?? createDefaultProject()),
    [saveStatus, setSaveState] = useState(initialProject ? 'Shared copy' : 'Loading'),
    [savedProject, setSavedProject] = useState(null),
    [hydrated, setHydrated] = useState(false),
    [validationError, setValidationError] = useState(null),
    [availability, setAvailability] = useState({ canUndo: false, canRedo: false });
  const [recovery, setRecovery] = useState(null),
    [autosaveBlocked, setAutosaveBlocked] = useState(false);
  const current = useRef(project),
    diskRevision = useRef(0),
    revisionKnown = useRef(false),
    restoredFromDisk = useRef(false),
    history = useRef(emptyHistory()),
    gesture = useRef(null),
    dirty = useRef(false),
    flush = useRef(null);
  useEffect(() => {
    if (!beforeSwitchRef) return;
    beforeSwitchRef.current = async () => {
      if (dirty.current) await flush.current?.();
      return !dirty.current;
    };
    return () => {
      beforeSwitchRef.current = null;
    };
  }, [beforeSwitchRef]);
  useEffect(() => {
    if (initialProject) return;
    let active = true;
    storedProject()
      .then((record) => {
        if (!active) return;
        diskRevision.current = record.revision;
        revisionKnown.current = true;
        const value = record.value;
        if (record.exists) {
          try {
            const restored = validateProject(value);
            if (!dirty.current) {
              restoredFromDisk.current = true;
              current.current = restored;
              setProject(restored);
              setSavedProject(restored);
            }
          } catch (error) {
            setRecovery({
              raw: value,
              hasOriginal: true,
              message: `The saved project could not be opened: ${error.message}. Its original data has been preserved.`,
            });
            setAutosaveBlocked(true);
            setSaveState('Autosave needs recovery');
            return;
          }
        }
        setSaveState('Saved locally');
      })
      .catch(() => {
        if (active) {
          setSaveState('Local save unavailable');
          setAutosaveBlocked(true);
          setRecovery({
            raw: null,
            message:
              'Local storage could not be read. Editing and project downloads still work. Autosave is paused to protect any existing project.',
          });
        }
      })
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [initialProject]);
  useEffect(() => {
    if (
      initialProject ||
      !hydrated ||
      autosaveBlocked ||
      (!dirty.current && restoredFromDisk.current)
    )
      return;
    let active = true;
    let pending;
    const save = () => {
      if (pending) return pending;
      setSaveState('Saving');
      // Opening a database may finish out of order. Serialize complete writes and
      // check revision again before creating the transaction, not just its label.
      saveQueue = saveQueue
        .catch(() => {})
        .then(async () => {
          const revision = await storedProject(project, () => active, diskRevision.current);
          if (revision !== undefined) {
            // A newer edit can arrive while this transaction commits. Its queued
            // write must build on our committed revision, even if this effect ended.
            diskRevision.current = revision;
          }
        });
      pending = saveQueue
        .then(() => {
          if (active) {
            if (current.current === project) dirty.current = false;
            setSavedProject(project);
            setSaveState('Saved locally');
          }
        })
        .catch((failure) => {
          if (!active) return;
          if (failure instanceof AutosaveConflict) {
            setAutosaveBlocked(true);
            setSaveState('Autosave conflict');
            setRecovery({
              conflict: true,
              message:
                'Another tab saved a newer project. Autosave is paused. Use Save to download this draft before reloading to open the other version.',
            });
          } else setSaveState('Local save unavailable');
        });
      return pending;
    };
    flush.current = save;
    const timer = setTimeout(save, 450);
    const flushHidden = () => {
      if (document.hidden) save();
    };
    document.addEventListener('visibilitychange', flushHidden);
    flushHidden();
    return () => {
      document.removeEventListener('visibilitychange', flushHidden);
      clearTimeout(timer);
      flush.current = null;
      active = false;
    };
  }, [project, hydrated, autosaveBlocked, initialProject]);
  useEffect(() => {
    if (!dirty.current || savedProject === project) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [project, savedProject]);
  const recordHistory = useCallback((next) => {
    history.current = next;
    setAvailability({ canUndo: next.past.length > 0, canRedo: next.future.length > 0 });
  }, []);
  const apply = useCallback(
    (value) => {
      try {
        const before = current.current,
          next = validateEdit(before, value);
        if (sameProject(next, before)) return;
        if (!gesture.current) recordHistory(pushHistory(history.current, before));
        current.current = next;
        dirty.current = true;
        setProject(next);
        setValidationError(null);
      } catch (error) {
        setValidationError(error.message);
      }
    },
    [recordHistory],
  );
  const endEdit = useCallback(() => {
    const before = gesture.current;
    gesture.current = null;
    if (before && !sameProject(before, current.current)) {
      recordHistory(pushHistory(history.current, before));
    }
  }, [recordHistory]);
  const update = useCallback(
    (group, key, value) => {
      apply(editProject(current.current, group, key, value));
    },
    [apply],
  );
  const travel = useCallback(
    (direction) => {
      endEdit();
      const next = travelHistory(history.current, current.current, direction);
      if (!next) return;
      current.current = next.project;
      dirty.current = next.project !== initialProject;
      setProject(next.project);
      setValidationError(null);
      recordHistory(next.history);
    },
    [endEdit, initialProject, recordHistory],
  );
  // Complete pointer drags even when released outside an input.
  useEffect(() => {
    window.addEventListener('pointerup', endEdit);
    window.addEventListener('blur', endEdit);
    return () => {
      window.removeEventListener('pointerup', endEdit);
      window.removeEventListener('blur', endEdit);
    };
  }, [endEdit]);
  useEffect(() => {
    const listener = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || editsText(e.target)) return;
      e.preventDefault();
      travel(e.shiftKey ? 'redo' : 'undo');
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [travel]);
  return {
    project,
    loadingProject: !initialProject && !hydrated,
    update,
    replace: apply,
    undo: () => travel('undo'),
    redo: () => travel('redo'),
    ...availability,
    beginEdit: () => {
      if (!gesture.current) gesture.current = current.current;
    },
    endEdit,
    saveState: saveStatus === 'Saved locally' && savedProject !== project ? 'Saving' : saveStatus,
    recovery,
    resumeAutosave: async () => {
      // After a failed startup read, learn the stored revision first so the
      // confirmed replacement is not reported as another tab's conflict.
      if (!revisionKnown.current) {
        try {
          diskRevision.current = (await storedProject()).revision;
          revisionKnown.current = true;
        } catch {
          setSaveState('Local save unavailable');
          return;
        }
      }
      setRecovery(null);
      setAutosaveBlocked(false);
    },
    validationError,
    clearValidation: () => setValidationError(null),
  };
}
