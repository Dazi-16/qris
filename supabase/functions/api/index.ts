import QRCode from 'npm:qrcode@1.5.4'
import { card } from './card.ts'
import { makeDynamic } from './qris.ts'

const URL_ = Deno.env.get('SUPABASE_URL')!
const SECRET = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
}
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors })
const status = (b: any) => b.closed ?? (Date.now() >= b.expires ? 'EXPIRED' : 'AKTIF')
const view = (b: any) => ({ ...b, status: status(b) })

async function db(query: string, body?: unknown) {
  const res = await fetch(`${URL_}/rest/v1/kasir?id=eq.1${query}`, {
    method: body ? 'PATCH' : 'GET',
    headers: { apikey: SECRET, 'content-type': 'application/json', prefer: 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`database ${res.status} ${await res.text()}`)
  return (await res.json())[0]
}
// gagal (false) kalau data sudah diubah pihak lain
const save = async (data: unknown, version: number) => Boolean(await db(`&version=eq.${version}`, { data, version: version + 1 }))

async function isOwner(token: string) {
  const res = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: SECRET, authorization: `Bearer ${token}` } })
  if (!res.ok) return false
  const owner = Deno.env.get('OWNER_EMAIL')?.toLowerCase()
  return Boolean(owner) && (await res.json()).email?.toLowerCase() === owner
}

// PNG hitam-putih tanpa library gambar
async function png(payload: string) {
  const { size, data } = QRCode.create(payload, { errorCorrectionLevel: 'M' }).modules
  const unit = 10, quiet = 4, px = (size + quiet * 2) * unit
  const raw = new Uint8Array((px + 1) * px)
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const c = Math.floor(x / unit) - quiet, r = Math.floor(y / unit) - quiet
    const dark = c >= 0 && r >= 0 && c < size && r < size && data[r * size + c]
    raw[y * (px + 1) + 1 + x] = dark ? 0 : 255
  }
  const zipped = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
  const crc = (bytes: Uint8Array) => {
    let c = ~0
    for (const b of bytes) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
    return ~c >>> 0
  }
  const chunk = (type: string, body: Uint8Array) => {
    const out = new Uint8Array(body.length + 12), v = new DataView(out.buffer)
    v.setUint32(0, body.length)
    out.set([...type].map(ch => ch.charCodeAt(0)), 4)
    out.set(body, 8)
    v.setUint32(body.length + 8, crc(out.subarray(4, body.length + 8)))
    return out
  }
  const head = new Uint8Array(13), v = new DataView(head.buffer)
  v.setUint32(0, px); v.setUint32(4, px); head[8] = 8
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zipped), chunk('IEND', new Uint8Array())])
}

async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  const parts = new URL(req.url).pathname.split('/').filter(Boolean)
  const [first, id, action] = parts.slice(parts.indexOf('api') + 1)

  if (first === 'health') {
    const row = await db('&select=last_ping')
    await db('', { last_ping: new Date().toISOString() })
    return json({ ok: true, lastPing: row.last_ping })
  }

  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  const botKey = Deno.env.get('BOT_API_KEY')
  const bot = Boolean(botKey) && token === botKey
  if (first === 'data') {
    if (!(await isOwner(token))) return json({ error: 'unauthorized' }, 401)
    if (req.method === 'GET') return json(await db('&select=data,version'))
    const next = await req.json()
    if (!Array.isArray(next.data?.bills) || !Number.isInteger(next.version)) return json({ error: 'data salah' }, 400)
    return (await save(next.data, next.version)) ? json({ ok: true }) : json({ error: 'data berubah' }, 409)
  }
  if (first !== 'bills') return json({ error: 'not found' }, 404)
  if (!bot) return json({ error: 'unauthorized' }, 401)

  const input = req.method === 'POST' && !id ? await req.json().catch(() => null) : null
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, version } = await db('&select=data,version')
    if (!id && req.method === 'GET') return json(data.bills.map(view))
    if (!id && req.method === 'POST') {
      const amount = input?.amount, minutes = input?.minutes ?? 5
      if (!Number.isInteger(amount) || amount < 1 || amount > 10_000_000) return json({ error: 'amount harus 1 - 10000000' }, 400)
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return json({ error: 'minutes harus 1 - 1440' }, 400)
      if (!data.source) return json({ error: 'upload QR statis dulu di aplikasi' }, 409)
      const billId = 'DZ' + crypto.randomUUID().replaceAll('-', '').slice(0, 22).toUpperCase()
      const created = Date.now()
      const bill = { id: billId, amount, payload: makeDynamic(data.source, amount, billId), created, expires: created + minutes * 60000 }
      if (await save({ ...data, bills: [bill, ...data.bills] }, version)) return json(view(bill), 201)
      continue
    }
    const bill = data.bills.find((b: any) => b.id === id)
    if (!bill) return json({ error: 'tagihan tidak ada' }, 404)
    if (!action && req.method === 'GET') return json(view(bill))
    if (action === 'qr' && req.method === 'GET') {
      if (status(bill) !== 'AKTIF') return json({ error: 'QR sudah tidak aktif' }, 410)
      return new Response(await png(bill.payload), { headers: { ...cors, 'content-type': 'image/png' } })
    }
    if (action === 'card' && req.method === 'GET') {
      if (status(bill) !== 'AKTIF') return json({ error: 'QR sudah tidak aktif' }, 410)
      return new Response(await card(bill, data.source?.merchant ?? 'DaziNotFound'), { headers: { ...cors, 'content-type': 'image/png' } })
    }
    if ((action === 'paid' || action === 'disable') && req.method === 'POST') {
      const allowed = action === 'paid' ? ['AKTIF', 'EXPIRED'] : ['AKTIF']
      if (!allowed.includes(status(bill))) return json({ error: 'status tidak bisa diubah', bill: view(bill) }, 409)
      const next = { ...bill, closed: action === 'paid' ? 'LUNAS' : 'NONAKTIF' }
      if (await save({ ...data, bills: data.bills.map((b: any) => b.id === id ? next : b) }, version)) return json(view(next))
      continue
    }
    return json({ error: 'not found' }, 404)
  }
  return json({ error: 'sibuk, coba lagi' }, 409)
}

Deno.serve(req => handle(req).catch(error => { console.error(error); return json({ error: 'server error' }, 500) }))
