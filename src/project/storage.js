export async function database() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(Error('Local storage is unavailable'));
    const request = indexedDB.open('relief-studio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('projects');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || Error('Local storage is unavailable'));
    request.onblocked = () => reject(Error('Local storage is blocked by another tab'));
  });
}

export class AutosaveConflict extends Error {}

// Keep the project itself at its original key. Existing records without a
// revision are revision zero; the first successful write upgrades them.
export async function storedProject(project, stillCurrent = () => true, expectedRevision = 0) {
  const db = await database();
  try {
    if (project && !stillCurrent()) return;
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', project ? 'readwrite' : 'readonly');
      const store = tx.objectStore('projects');
      const version = store.get('autosave-revision');
      const saved = !project && store.get('autosave');
      const key = !project && store.getKey('autosave');
      let revision, conflict;
      version.onsuccess = () => {
        revision = version.result ?? 0;
        if (!project) return;
        if (revision !== expectedRevision) {
          conflict = new AutosaveConflict('Local autosave changed in another tab.');
          tx.abort();
          return;
        }
        store.put(project, 'autosave');
        store.put(++revision, 'autosave-revision');
      };
      tx.oncomplete = () =>
        resolve(
          project ? revision : { value: saved.result, exists: key.result !== undefined, revision },
        );
      tx.onabort = () => reject(conflict || tx.error || Error('Local save failed'));
    });
  } finally {
    db.close();
  }
}
