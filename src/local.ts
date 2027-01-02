import type { Source } from './qris'
import { token } from './auth'
import { API, SUPABASE_URL } from './config'

export type Status = 'AKTIF' | 'LUNAS' | 'NONAKTIF' | 'EXPIRED'
export type Bill = {
  id: string
  amount: number
  payload: string
  created: number
  expires: number
  closed?: 'LUNAS' | 'NONAKTIF'
}
export type Data = { source?: Source; bills: Bill[] }
export const empty: Data = { bills: [] }
export const statusOf = (bill: Bill, now: number): Status =>
  bill.closed ?? (now >= bill.expires ? 'EXPIRED' : 'AKTIF')

let connection: Promise<IDBDatabase> | undefined
function open() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('DaziNotFound', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('kasir')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Tutup tab DaziNotFound lain, lalu coba lagi.'))
    }).catch(error => { connection = undefined; throw error })
  }
  return connection
}

export const serverMode = SUPABASE_URL.startsWith('https://')

async function serverData(change?: (data: Data) => Data): Promise<Data> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const headers = { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' }
    const res = await fetch(`${API}/data`, { headers })
    if (res.status === 401) throw new Error('Akun ini tidak diizinkan. Cek OWNER_EMAIL.')
    if (!res.ok) throw new Error('Server gagal diakses.')
    const { data, version } = await res.json()
    if (!change) return data
    const next = change(data)
    const saved = await fetch(`${API}/data`, { method: 'PUT', headers, body: JSON.stringify({ data: next, version }) })
    if (saved.ok) return next
    if (saved.status !== 409) throw new Error('Gagal menyimpan ke server.')
  }
  throw new Error('Data sedang berubah, coba lagi.')
}

export async function localData(change?: (data: Data) => Data): Promise<Data> {
  if (serverMode) return serverData(change)
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kasir', change ? 'readwrite' : 'readonly')
    const store = tx.objectStore('kasir')
    const request = store.get('data')
    let result = empty
    request.onsuccess = () => {
      try {
        result = request.result ?? empty
        if (change) {
          result = change(result)
          store.put(result, 'data')
        }
      } catch (error) {
        reject(error)
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(result)
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Penyimpanan lokal gagal diakses.'))
  })
}
