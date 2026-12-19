import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type CachedWine = Tables["wines"]["Row"];
export type Entry = Tables["cocktail_entries"]["Row"];
type CachedEntry = Pick<Entry, "id" | "kind" | "payload" | "revision">;
type Catalog = Pick<Tables["cocktail_catalog"]["Row"], "id" | "recipe">[];
type Snapshot = { savedAt: number; complete?: boolean };
export type CellarSnapshot = Snapshot & { wines: CachedWine[] };
export type BarSnapshot = Snapshot & { entries: CachedEntry[] };
const DB_NAME = "wv-private-cellar";
const ownerKey = "wv.offline.owner";

// Never copy credentials. The reader checks the SDK's existing persisted
// session, including on a cold launch when a refresh cannot reach the server.
export function offlineUser(): string | undefined {
  try {
    const owner = JSON.parse(localStorage.getItem(ownerKey) || "null");
    if (!owner?.id || !owner?.key) return;
    const session = JSON.parse(localStorage.getItem(owner.key) || "null");
    if (
      session?.user?.id === owner.id &&
      session.refresh_token &&
      session.access_token
    )
      return owner.id;
  } catch {
    /* Signed out, invalid storage or a private browser. */
  }
  return undefined;
}

export function setOfflineOwner(id: string | null, key = "") {
  try {
    if (!id) localStorage.removeItem(ownerKey);
    else localStorage.setItem(ownerKey, JSON.stringify({ id, key }));
  } catch {
    /* The online app remains available without storage. */
  }
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("cellars");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function allowed(userId: string) {
  return typeof window === "undefined" || offlineUser() === userId;
}

// Use separate keys in the existing store so a stock update can never
// overwrite a concurrent cocktail sync. All three are cleared in one transaction.
async function snapshot<T>(
  userId: string,
  key: string,
  update?: (old: T | null) => T | null,
): Promise<T | null> {
  try {
    if (!allowed(userId)) return null;
    const db = await database();
    try {
      return await new Promise<T | null>((resolve, reject) => {
        let value: T | null = null;
        const tx = db.transaction("cellars", update ? "readwrite" : "readonly");
        const store = tx.objectStore("cellars");
        const request = store.get(key);
        request.onsuccess = () => {
          if (!allowed(userId)) return;
          value = request.result ?? null;
          if (update) {
            value = update(value);
            if (value) store.put(value, key);
          }
        };
        tx.oncomplete = () => resolve(allowed(userId) ? value : null);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  } // Quota or storage errors must never break online edits.
}

export const readCellarSnapshot = (userId: string) =>
  snapshot<CellarSnapshot>(userId, userId);
export const readBarSnapshot = (userId: string) =>
  snapshot<BarSnapshot>(userId, "bar:" + userId);
export const readCatalog = (userId: string) =>
  snapshot<Catalog>(userId, "catalog:" + userId);
export const saveCatalog = (userId: string, rows: Catalog) =>
  snapshot<Catalog>(userId, "catalog:" + userId, () =>
    rows.map(({ id, recipe }) => ({ id, recipe })),
  );

export function saveCellarSnapshot(userId: string, wines: CachedWine[]) {
  if (wines.some((w) => w.user_id && w.user_id !== userId))
    return Promise.resolve(null);
  return snapshot<CellarSnapshot>(userId, userId, () => ({
    wines,
    savedAt: Date.now(),
    complete: true,
  }));
}

export function cacheWine(userId: string, wine: CachedWine) {
  if (wine.user_id && wine.user_id !== userId) return Promise.resolve(null);
  return snapshot<CellarSnapshot>(userId, userId, (old) => ({
    wines: [wine, ...(old?.wines ?? []).filter((w) => w.id !== wine.id)],
    savedAt: Date.now(),
    complete: old?.complete ?? false,
  }));
}
export function forgetWine(userId: string, id: string) {
  return snapshot<CellarSnapshot>(
    userId,
    userId,
    (old) =>
      old && {
        ...old,
        wines: old.wines.filter((w) => w.id !== id),
        savedAt: Date.now(),
      },
  );
}

// Save only the recipe/ingredient payload. Never store signed photo URLs,
// storage paths or the catalog's full-resolution card images here.
function entry({ id, kind, payload, revision }: Entry): CachedEntry {
  return { id, kind, payload, revision };
}
export function saveBarSnapshot(userId: string, rows: Entry[]) {
  if (rows.some((row) => row.user_id !== userId)) return Promise.resolve(null);
  return snapshot<BarSnapshot>(userId, "bar:" + userId, () => ({
    entries: rows.map(entry),
    savedAt: Date.now(),
    complete: true,
  }));
}
export function changeBarSnapshot(userId: string, row: Entry | string) {
  if (typeof row !== "string" && row.user_id !== userId)
    return Promise.resolve(null);
  const id = typeof row === "string" ? row : row.id;
  return snapshot<BarSnapshot>(userId, "bar:" + userId, (old) => {
    const entries = (old?.entries ?? []).filter((item) => item.id !== id);
    if (typeof row !== "string") entries.unshift(entry(row));
    return { entries, savedAt: Date.now(), complete: old?.complete ?? false };
  });
}

export async function clearOfflineCellars() {
  setOfflineOwner(null);
  try {
    const db = await database();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("cellars", "readwrite");
        tx.objectStore("cellars").clear();
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    /* No cache to clear when storage is unavailable. */
  }
}
