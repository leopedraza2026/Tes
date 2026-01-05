// db.js
// Wrapper simple para IndexedDB (Flowandino4)
// Instrucciones: enlaza este archivo en tu index.html: <script src="db.js"></script>
// Uso:
// await DB.addRecord({type: 'sensor', payload: {...}});
// const all = await DB.getAllRecords();

const DB_NAME = 'flowandino-db';
const DB_VERSION = 1;
const STORE_NAME = 'records';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function withStore(mode, callback) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    let finished = false;
    tx.oncomplete = () => { if (!finished) resolve(); };
    tx.onabort = tx.onerror = (e) => reject(e.target.error);
    try {
      const result = callback(store);
      finished = true;
      resolve(result);
    } catch (err) {
      reject(err);
    }
  });
}

const DB = {
  addRecord: async (data) => {
    const timestamped = Object.assign({}, data, { createdAt: Date.now() });
    return withStore('readwrite', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.add(timestamped);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    });
  },

  getAllRecords: async () => {
    return withStore('readonly', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    });
  },

  getRecord: async (id) => {
    return withStore('readonly', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    });
  },

  updateRecord: async (record) => {
    if (record.id == null) throw new Error('Record must have id to update');
    record.updatedAt = Date.now();
    return withStore('readwrite', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.put(record);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    });
  },

  deleteRecord: async (id) => {
    return withStore('readwrite', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    });
  },

  clearAll: async () => {
    return withStore('readwrite', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    });
  },

  // Si usabas localStorage con una clave (ej: 'flowandino-data'), migramos todo a IndexedDB
  migrateFromLocalStorage: async (localKey) => {
    const raw = localStorage.getItem(localKey);
    if (!raw) return { migrated: 0 };
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      console.warn('No se pudo parsear localStorage:', e);
      return { migrated: 0, error: e.toString() };
    }
    let migrated = 0;
    if (Array.isArray(data)) {
      for (const item of data) {
        await DB.addRecord(item);
        migrated++;
      }
    } else if (typeof data === 'object') {
      await DB.addRecord(data);
      migrated = 1;
    }
    // Opcional: localStorage.removeItem(localKey);
    return { migrated };
  }
};

// Exponer globalmente para uso en la app
window.FlowandinoDB = DB;