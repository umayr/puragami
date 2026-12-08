import React, { useEffect, useState } from 'react';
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
function EditorEntry() {
  const [entry, setEntry] = useState(readEntry);
  useEffect(() => {
    const sync = () =>
      setEntry((current) => (current.hash === window.location.hash ? current : readEntry()));
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return (
    <App
      key={entry.hash.startsWith('#design=') ? entry.hash : 'local'}
      initialProject={entry.project}
      linkError={entry.error}
    />
  );
}
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <EditorEntry />
  </React.StrictMode>,
);
