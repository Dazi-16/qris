import type { Source } from './qris'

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

export async function localData(change?: (data: Data) => Data): Promise<Data> {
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
