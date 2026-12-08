import { database } from './storage.js';
import { changeSpoolEntries } from '../engine/filaments.js';

// Existing localStorage data remains a backup. Once an edit commits, the IDB
// entry (including an empty list) is authoritative for all tabs.
export async function storedSpools(change) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('projects'),
        request = store.get('spools');
      let entries, failure;
      request.onsuccess = () => {
        try {
          const legacy =
            request.result === undefined ? localStorage.getItem('puragami.own-filaments.v1') : null;
          entries = changeSpoolEntries(
            () => (request.result === undefined ? JSON.parse(legacy ?? '[]') : request.result),
            change,
          );
          if (change) store.put(entries, 'spools');
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(entries);
      tx.onabort = () =>
        reject(failure || tx.error || Error('Could not access personal spool storage.'));
    });
  } finally {
    db.close();
  }
}
