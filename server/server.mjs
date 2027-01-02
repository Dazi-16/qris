import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import QRCode from 'qrcode'
import { makeDynamic } from '../src/qris.ts'

const root = resolve(import.meta.dirname, '..')
const dist = join(root, 'dist-lokal')
const dbFile = join(root, 'data-lokal.json')
const keyFile = join(root, 'api-key-lokal.txt')
if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(24).toString('hex'), { mode: 0o600 })
const key = readFileSync(keyFile, 'utf8').trim()

let db = existsSync(dbFile) ? JSON.parse(readFileSync(dbFile, 'utf8')) : { version: 0, data: { bills: [] } }
function save(data) {
  db = { version: db.version + 1, data }
  writeFileSync(dbFile + '.tmp', JSON.stringify(db, null, 2))
  renameSync(dbFile + '.tmp', dbFile)
}
const status = b => b.closed ?? (Date.now() >= b.expires ? 'EXPIRED' : 'AKTIF')
const view = b => ({ ...b, status: status(b) })
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }

async function readBody(req) {
  let text = ''
  for await (const part of req) {
    text += part
    if (text.length > 2_000_000) throw new Error('terlalu besar')
  }
  return JSON.parse(text)
}

createServer(async (req, res) => {
  const send = (code, body, type = 'application/json') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' })
    res.end(type === 'application/json' ? JSON.stringify(body) : body)
  }
  try {
    const path = new URL(req.url, 'http://x').pathname
    const [first, id, action] = path.split('/').filter(Boolean)

    if (first !== 'data' && first !== 'bills') {
      const file = resolve(dist, '.' + (path === '/' ? '/index.html' : path))
      if (!file.startsWith(dist + sep) || !existsSync(file) || !extname(file)) return send(404, { error: 'not found' })
      return send(200, readFileSync(file), types[extname(file)] ?? 'application/octet-stream')
    }
    if (req.headers.authorization !== `Bearer ${key}`) return send(401, { error: 'unauthorized' })

    // dipakai aplikasi
    if (first === 'data') {
      if (req.method === 'GET') return send(200, db)
      const body = await readBody(req)
      if (body.version !== db.version) return send(409, { error: 'data berubah' })
      if (!Array.isArray(body.data?.bills)) return send(400, { error: 'data salah' })
      save(body.data)
      return send(200, { version: db.version })
    }

    // dipakai bot
    if (!id && req.method === 'GET') return send(200, db.data.bills.map(view))
    if (!id && req.method === 'POST') {
      const { amount, minutes = 5 } = await readBody(req)
      if (!Number.isInteger(amount) || amount < 1 || amount > 10_000_000) return send(400, { error: 'amount harus 1 - 10000000' })
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return send(400, { error: 'minutes harus 1 - 1440' })
      if (!db.data.source) return send(409, { error: 'upload QR statis dulu di aplikasi' })
      const billId = 'DZ' + randomBytes(11).toString('hex').toUpperCase()
      const created = Date.now()
      const payload = makeDynamic(db.data.source, amount, billId)
      const bill = { id: billId, amount, payload, created, expires: created + minutes * 60000 }
      save({ ...db.data, bills: [bill, ...db.data.bills] })
      return send(201, view(bill))
    }
    const bill = db.data.bills.find(b => b.id === id)
    if (!bill) return send(404, { error: 'tagihan tidak ada' })
    if (!action && req.method === 'GET') return send(200, view(bill))
    if (action === 'qr' && req.method === 'GET') {
      if (status(bill) !== 'AKTIF') return send(410, { error: 'QR sudah tidak aktif' })
      return send(200, await QRCode.toBuffer(bill.payload, { errorCorrectionLevel: 'M', width: 600, margin: 4 }), 'image/png')
    }
    if ((action === 'paid' || action === 'disable') && req.method === 'POST') {
      const allowed = action === 'paid' ? ['AKTIF', 'EXPIRED'] : ['AKTIF']
      if (!allowed.includes(status(bill))) return send(409, { error: 'status tidak bisa diubah', bill: view(bill) })
      const next = { ...bill, closed: action === 'paid' ? 'LUNAS' : 'NONAKTIF' }
      save({ ...db.data, bills: db.data.bills.map(b => b.id === id ? next : b) })
      return send(200, view(next))
    }
    send(404, { error: 'not found' })
  } catch (error) {
    console.error(error)
    send(400, { error: 'permintaan gagal diproses' })
  }
}).listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => console.log('Jalan di port', process.env.PORT ?? 3000, '\nAPI key:', key))
