import { useRef, useState } from 'react';
import { readHeightMap, readStencil } from '../stencil.js';
import { openProjectFile } from './files.js';

function takeFile(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  return file;
}

export function useProjectImport({ replace, update, onImported }) {
  const revision = useRef(0);
  const [importError, setImportError] = useState('');
  const discardPendingImport = () => {
    revision.current++;
  };

  async function importLatest(event, read, apply) {
    const file = takeFile(event);
    if (!file) return;
    const request = ++revision.current;
    try {
      const value = await read(file);
      if (request !== revision.current) return;
      apply(value);
      onImported();
      setImportError('');
    } catch (error) {
      if (request === revision.current) setImportError(error.message || 'Could not open file.');
    }
  }

  function importFile(event) {
    return importLatest(event, openProjectFile, replace);
  }

  function importStencil(event, heightMap = false) {
    return heightMap
      ? importLatest(event, readHeightMap, (grid) => {
          update(null, 'field', (field) => ({ ...field, heightMap: grid, type: 'height-map' }));
        })
      : importLatest(event, readStencil, (grid) => {
          update(null, 'layout', (layout) => ({
            ...layout,
            stencil: grid,
            silhouette: 'stencil',
            stencilInvert: false,
          }));
        });
  }

  return { importFile, importStencil, importError, setImportError, discardPendingImport };
}
