async function database() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(Error('Local storage is unavailable'));
    const request = indexedDB.open('relief-studio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('projects');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || Error('Local storage is unavailable'));
    request.onblocked = () => reject(Error('Local storage is blocked by another tab'));
  });
}
export async function storedProject(project, stillCurrent = () => true) {
  const db = await database();
  if (project && !stillCurrent()) {
    db.close();
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', project ? 'readwrite' : 'readonly'),
      store = tx.objectStore('projects');
    const request = project ? store.put(project, 'autosave') : store.get('autosave');
    let result,
      exists = false;
    if (!project) {
      const key = store.getKey('autosave');
      key.onsuccess = () => {
        exists = key.result !== undefined;
      };
    }
    request.onsuccess = () => {
      result = request.result;
    };
    tx.oncomplete = () => {
      db.close();
      resolve(project ? result : { exists, value: result });
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || request.error || Error('Local save failed'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || Error('Local save failed'));
    };
  });
}
