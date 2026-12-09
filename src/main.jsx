import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { decodeDesignHash } from './share.js';
import './base.css';

function readEntry() {
  const hash = window.location.hash;
  try {
    return { hash, project: decodeDesignHash(hash), error: null };
  } catch (error) {
    return { hash, project: null, error: error.message };
  }
}
// Native indices also cover entries created before the editor loaded. For older
// browsers, number same-document entries as we visit them without changing URLs.
function historyPosition(fallback) {
  const index = window.navigation?.currentEntry?.index;
  if (Number.isInteger(index) && index >= 0) return index;
  if (Number.isInteger(history.state?.puragamiPosition)) return history.state.puragamiPosition;
  history.replaceState({ ...history.state, puragamiPosition: fallback }, '');
  return fallback;
}
function EditorEntry() {
  const [entry, setEntry] = useState(readEntry);
  const beforeSwitchRef = useRef(null);
  useEffect(() => {
    let active = true;
    const origin = historyPosition(0);
    let last = origin,
      attempt = 0;
    const sync = async () => {
      const revision = ++attempt;
      const position = historyPosition(last + 1);
      last = position;
      const next = readEntry();
      if (entry.hash === next.hash) return;
      const saved = await beforeSwitchRef.current?.();
      if (!active || revision !== attempt || location.hash !== next.hash) return;
      if (saved === false && !window.confirm('Leave this design and discard unsaved edits?')) {
        if (position !== origin) history.go(origin - position);
        else {
          // A replacement navigation has no other entry to traverse back to.
          history.replaceState(history.state, '', location.pathname + location.search + entry.hash);
        }
        return;
      }
      setEntry(next);
    };
    window.addEventListener('hashchange', sync);
    return () => {
      active = false;
      window.removeEventListener('hashchange', sync);
    };
  }, [entry.hash]);
  return (
    <App
      key={entry.hash.startsWith('#design=') ? entry.hash : 'local'}
      initialProject={entry.project}
      beforeSwitchRef={beforeSwitchRef}
      linkError={entry.error}
    />
  );
}
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <EditorEntry />
  </React.StrictMode>,
);
