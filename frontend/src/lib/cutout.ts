import { authHeaders } from '../api/client'

export const CUTOUT_TIMEOUT_MS = 20_000
const DB_NAME = 'fitting-cutouts'
const STORE = 'cutouts'

export interface CutoutResult {
  url: string
  /** true when the background was actually removed */
  removed: boolean
}

interface Cache {
  get(key: string): Promise<Blob | undefined>
  put(key: string, value: Blob): Promise<void>
}

/** Cut-outs stay in the browser only (IndexedDB); nothing is uploaded or stored on the server. */
class IndexedDbCache implements Cache {
  private db: Promise<IDBDatabase> | null = null

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    return this.db
  }

  async get(key: string): Promise<Blob | undefined> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => resolve(req.result as Blob | undefined)
      req.onerror = () => reject(req.error)
    })
  }

  async put(key: string, value: Blob): Promise<void> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  }
}

class MemoryCache implements Cache {
  private map = new Map<string, Blob>()
  async get(key: string) {
    return this.map.get(key)
  }
  async put(key: string, value: Blob) {
    this.map.set(key, value)
  }
}

function createCache(): Cache {
  return typeof indexedDB === 'undefined' ? new MemoryCache() : new IndexedDbCache()
}

let cache: Cache = createCache()

/** For tests. */
export function resetCutoutCache(): void {
  cache = new MemoryCache()
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('cutout timeout')), ms)
    work.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

async function fetchRelay(imageUrl: string): Promise<Blob> {
  const res = await fetch('/api/catalog/image?url=' + encodeURIComponent(imageUrl), { headers: authHeaders() })
  if (!res.ok) throw new Error(`image relay failed (${res.status})`)
  return res.blob()
}

/**
 * Returns a displayable picture for a catalog item. Already-transparent demo pictures are returned as they are;
 * for everything else the background is removed in the browser. Never throws: if the relay, the model or the
 * 20-second limit fails, the unprocessed picture is returned with removed=false so the user can place it anyway.
 */
export async function getCutout(item: { imageUrl: string; preCut: boolean }): Promise<CutoutResult> {
  if (item.preCut) return { url: item.imageUrl, removed: false }

  try {
    const cached = await cache.get(item.imageUrl)
    if (cached) return { url: URL.createObjectURL(cached), removed: true }
  } catch {
    /* an unusable cache only costs speed */
  }

  const held: { original?: Blob } = {}
  try {
    const cut = await withTimeout(
      (async () => {
        held.original = await fetchRelay(item.imageUrl)
        // Loaded on demand: the model code and weights are only needed when a real product picture is picked.
        const { removeBackground } = await import('@imgly/background-removal')
        return removeBackground(held.original, { model: 'isnet_quint8', output: { format: 'image/png' } })
      })(),
      CUTOUT_TIMEOUT_MS,
    )
    try {
      await cache.put(item.imageUrl, cut)
    } catch {
      /* ignore cache write failures */
    }
    return { url: URL.createObjectURL(cut), removed: true }
  } catch {
    return held.original
      ? { url: URL.createObjectURL(held.original), removed: false }
      : { url: item.imageUrl, removed: false }
  }
}
