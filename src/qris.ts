export type Source = { payload: string; merchant: string }

type Fields = Map<string, string>

export function crc16(value: string) {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(value)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function parseTlv(value: string): Fields {
  const chars = Array.from(value)
  const fields: Fields = new Map()
  for (let i = 0; i < chars.length;) {
    const header = chars.slice(i, i + 4).join('')
    if (!/^\d{4}$/.test(header)) throw new Error('Format data QRIS tidak valid.')
    const tag = header.slice(0, 2)
    const length = Number(header.slice(2))
    i += 4
    if (!length || i + length > chars.length || fields.has(tag)) {
      throw new Error('Panjang data atau tag QRIS tidak valid.')
    }
    fields.set(tag, chars.slice(i, i + length).join(''))
    i += length
  }
  return fields
}

function encodeTlv(fields: Fields) {
  return [...fields].sort(([a], [b]) => a.localeCompare(b)).map(([tag, value]) => {
    const length = Array.from(value).length
    if (length < 1 || length > 99) throw new Error(`Isi tag ${tag} melebihi batas format QRIS.`)
    return tag + String(length).padStart(2, '0') + value
  }).join('')
}

export function readStatic(payload: string): Source {
  if (!/6304[0-9A-Fa-f]{4}$/.test(payload) ||
    crc16(payload.slice(0, -4)) !== payload.slice(-4).toUpperCase()) {
    throw new Error('Checksum CRC tidak cocok. Coba unggah gambar QRIS aslinya.')
  }
  const fields = parseTlv(payload)
  const merchant = fields.get('59')?.trim()
  if ([...fields.keys()].at(-1) !== '63' || fields.get('00') !== '01' ||
    fields.get('53') !== '360' || fields.get('58') !== 'ID' ||
    !merchant || ![...fields.keys()].some(tag => Number(tag) >= 2 && Number(tag) <= 51)) {
    throw new Error('QR ini bukan QRIS merchant yang valid.')
  }
  if ((fields.has('01') && fields.get('01') !== '11') || fields.has('54')) {
    throw new Error('Gunakan QRIS statis tanpa nominal bawaan.')
  }
  if (fields.has('62')) parseTlv(fields.get('62')!)
  return { payload, merchant }
}

export function makeDynamic(source: Source, amount: number, id: string) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10_000_000) {
    throw new Error('Masukkan nominal antara Rp1 dan Rp10.000.000.')
  }
  if (!/^[A-Z0-9]{1,25}$/.test(id)) throw new Error('ID transaksi tidak valid.')
  const fields = parseTlv(source.payload)
  const additional = fields.has('62') ? parseTlv(fields.get('62')!) : new Map<string, string>()
  additional.set('05', id)
  fields.set('01', '12')
  fields.set('54', String(amount))
  fields.set('62', encodeTlv(additional))
  for (const tag of ['55', '56', '57', '63']) fields.delete(tag)
  const body = encodeTlv(fields) + '6304'
  return body + crc16(body)
}
