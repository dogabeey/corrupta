// IndexedDB supports the full citizen population without localStorage's small string quota.
// A readwrite transaction replaces the single slot atomically.
export class SaveRepository {
  constructor(database = globalThis.indexedDB) { this.database = database; }

  async open() {
    if (!this.database) throw new Error("Save storage unavailable.");
    return new Promise((resolve, reject) => {
      let blocked = false;
      const request = this.database.open("corrupta-saves", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("games");
      request.onerror = () => reject(request.error);
      request.onblocked = () => { blocked = true; reject(new Error("Save storage blocked.")); };
      request.onsuccess = () => {
        if (blocked) request.result.close();
        else {
          request.result.onversionchange = () => request.result.close();
          resolve(request.result);
        }
      };
    });
  }

  async transact(mode, operation) {
    const database = await this.open();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = database.transaction("games", mode);
        const request = operation(transaction.objectStore("games"));
        transaction.oncomplete = () => resolve(request.result ?? null);
        transaction.onabort = () => reject(transaction.error ?? new Error("Save transaction aborted."));
        transaction.onerror = () => reject(transaction.error ?? new Error("Save transaction failed."));
      });
    } finally { database.close(); }
  }

  save(snapshot) { return this.transact("readwrite", (store) => store.put(snapshot, "manual")); }
  load() { return this.transact("readonly", (store) => store.get("manual")); }
}
