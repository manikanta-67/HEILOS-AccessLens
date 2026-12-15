/**
 * Offline persistence adapter.
 * Uses IndexedDB for workspace data and falls back to localStorage when needed.
 * No network requests, cookies, analytics or third-party services are used.
 */
const DATABASE_NAME = 'accesslens-local-v1';
const STORE_NAME = 'workspace';
const WORKSPACE_KEY = 'active-workspace';
const FALLBACK_KEY = 'accesslens-workspace-fallback-v1';
/** @returns {Promise<IDBDatabase>} */
function openDatabase() {
    return new Promise((resolve, reject) => {
        if (!('indexedDB' in globalThis)) {
            reject(new Error('IndexedDB is not available in this browser.'));
            return;
        }
        const request = indexedDB.open(DATABASE_NAME, 1);
        request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'));
    });
}
/** @returns {Promise<unknown|null>} */
export async function loadWorkspace() {
    try {
        const database = await openDatabase();
        const value = await new Promise((resolve, reject) => {
            const transaction = database.transaction(STORE_NAME, 'readonly');
            const request = transaction.objectStore(STORE_NAME).get(WORKSPACE_KEY);
            request.onsuccess = () => resolve(request.result ?? null);
            request.onerror = () => reject(request.error ?? new Error('Could not read workspace.'));
            transaction.oncomplete = () => database.close();
        });
        return value;
    }
    catch {
        try {
            const raw = localStorage.getItem(FALLBACK_KEY);
            return raw ? JSON.parse(raw) : null;
        }
        catch {
            return null;
        }
    }
}
/** @param {unknown} workspace */
export async function saveWorkspace(workspace) {
    try {
        const database = await openDatabase();
        await new Promise((resolve, reject) => {
            const transaction = database.transaction(STORE_NAME, 'readwrite');
            transaction.objectStore(STORE_NAME).put(workspace, WORKSPACE_KEY);
            transaction.oncomplete = () => resolve(undefined);
            transaction.onerror = () => reject(transaction.error ?? new Error('Could not save workspace.'));
            transaction.onabort = () => reject(transaction.error ?? new Error('Workspace save was cancelled.'));
        });
        database.close();
        return 'indexeddb';
    }
    catch (error) {
        try {
            localStorage.setItem(FALLBACK_KEY, JSON.stringify(workspace));
            return 'localstorage';
        }
        catch {
            throw new Error(`Local save failed. ${error instanceof Error ? error.message : ''}`.trim());
        }
    }
}
export async function clearWorkspace() {
    try {
        const database = await openDatabase();
        await new Promise((resolve, reject) => {
            const transaction = database.transaction(STORE_NAME, 'readwrite');
            transaction.objectStore(STORE_NAME).delete(WORKSPACE_KEY);
            transaction.oncomplete = () => resolve(undefined);
            transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear workspace.'));
        });
        database.close();
    }
    finally {
        try {
            localStorage.removeItem(FALLBACK_KEY);
        }
        catch { /* storage may be disabled */ }
    }
}
