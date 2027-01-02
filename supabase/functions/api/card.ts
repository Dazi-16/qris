// Versi server dari src/bill-image.ts (SVG lalu dirender jadi PNG)
import QRCode from 'npm:qrcode@1.5.4'
import { initWasm, Resvg } from 'npm:@resvg/resvg-wasm@2.6.2'

const CDN = 'https://cdn.jsdelivr.net/npm/'
const FONTS = [`${CDN}@expo-google-fonts/roboto-mono@0.4.2/400Regular/RobotoMono_400Regular.ttf`, `${CDN}@expo-google-fonts/roboto-mono@0.4.2/700Bold/RobotoMono_700Bold.ttf`]
const get = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`gagal mengambil ${url}`)
  return new Uint8Array(await res.arrayBuffer())
}
let assets: Promise<Uint8Array[]> | undefined
const load = () => assets ??= (async () => {
  await initWasm(await get(`${CDN}@resvg/resvg-wasm@2.6.2/index_bg.wasm`))
  return Promise.all(FONTS.map(get))
})().catch(error => { assets = undefined; throw error })

const ink = '#EAF2F8', accent = '#39F5A5', dim = '#1C7A52'
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const span = (value: string, color: string) => `<tspan fill="${color}">${esc(value)}</tspan>`
// Roboto Mono: lebar tiap huruf 0,6 x ukuran
const fit = (text: string, size: number, max: number) => Math.min(size, Math.floor(max / (text.length * 0.6)))
const text = (y: number, size: number, body: string, weight = 400, x = 540, anchor = 'middle', fill = ink) =>
  `<text x="${x}" y="${y}" font-family="Roboto Mono" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}" xml:space="preserve">${body}</text>`
const line = (points: string, color = accent, width = 4) =>
  `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const box = (x: number, y: number, w: number, h: number, r: number, fill = 'none', stroke = 'none', width = 3) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`

export async function card(bill: { id: string; amount: number; payload: string; expires: number }, merchant: string) {
  const fontBuffers = await load()
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440"><rect width="1080" height="1440" fill="#040B0E"/>'
  s += line('-20,150 150,-20', '#12503A', 70) + line('-20,280 90,170', '#0F3F2E', 55) + line('-20,760 60,680', '#12503A', 14)
  s += line('950,1460 1100,1310', '#17654A', 80) + line('1010,800 1100,710', '#0F3F2E', 30)
  for (const [x, y] of [[952, 40], [44, 1258]]) {
    for (let i = 0; i < 25; i++) s += `<circle cx="${x + (i % 5) * 24}" cy="${y + Math.floor(i / 5) * 24}" r="5" fill="#1B4A39"/>`
  }
  s += line('0,1418 250,1418 285,1396 795,1396 830,1418 1080,1418', dim)

  s += line('195,80 310,80') + line('775,80 890,80')
  s += text(97, 52, span('Dazi', ink) + span('NotFound', accent), 700)
  s += box(402, 137, 282, 46, 23, '#08211A', dim) + text(170, 28, 'TOTAL BAYAR', 700, 540, 'middle', accent)
  const amount = `Rp${new Intl.NumberFormat('id-ID').format(bill.amount)}`
  const size = fit(amount, 108, 720)
  s += text(272, size, amount, 700)
  const side = 540 - amount.length * size * 0.3 - 35
  for (const x of [(v: number) => v, (v: number) => 1080 - v]) {
    s += line(`${x(side - 32)},196 ${x(side - 8)},218`, accent, 10) + line(`${x(side - 40)},250 ${x(side - 6)},246`, accent, 10)
  }

  for (const [width, opacity] of [[36, 0.07], [22, 0.12], [12, 0.2]]) {
    s += `<g opacity="${opacity}">${box(166, 332, 752, 704, 38, 'none', accent, width)}</g>`
  }
  s += box(166, 332, 752, 704, 38, '#FFFFFF', accent)
  s += line('140,396 140,328 156,312 224,312', accent, 10) + line('940,396 940,328 924,312 860,312', accent, 10)
  s += line('140,968 140,1034 156,1052 224,1052', accent, 10) + line('940,968 940,1034 924,1052 860,1052', accent, 10)

  const { size: n, data } = QRCode.create(bill.payload, { errorCorrectionLevel: 'M' }).modules
  const unit = Math.floor(704 / (n + 8))
  const left = Math.round(542 - n * unit / 2), top = Math.round(684 - n * unit / 2)
  let path = ''
  for (let i = 0; i < data.length; i++) {
    if (data[i]) path += `M${left + (i % n) * unit} ${top + Math.floor(i / n) * unit}h${unit}v${unit}h-${unit}z`
  }
  s += `<path d="${path}" fill="#000" shape-rendering="crispEdges"/>`
  for (const [x, y] of [[2, 2], [n - 5, 2], [2, n - 5]]) s += box(left + x * unit, top + y * unit, 3 * unit, 3 * unit, 0, '#063D22')

  s += box(110, 1085, 866, 70, 35, '#071613', dim)
  s += box(150, 1106, 36, 30, 6, 'none', accent) + box(170, 1115, 20, 13, 3, '#071613', accent)
  s += text(1130, 26, 'Scan pakai e-wallet atau m-banking apa saja', 400, 224, 'start')

  const nameSize = fit(merchant, 42, 700)
  const brand = merchant.toLowerCase().startsWith('dazinotfound')
  s += text(1228, nameSize, brand ? span(merchant.slice(0, 4), ink) + span(merchant.slice(4, 12), accent) + span(merchant.slice(12), ink) : esc(merchant), 700)
  const half = merchant.length * nameSize * 0.3
  s += line(`60,1213 ${515 - half},1213`, dim) + line(`${565 + half},1213 1020,1213`, dim)

  const until = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta', timeZoneName: 'short' }).format(bill.expires)
  for (const [i, label] of [`ID transaksi: ${bill.id}`, `Berlaku sampai ${until}`].entries()) {
    const y = 1288 + i * 52, fs = fit(label, 26, 800), x = 540 - label.length * fs * 0.3
    s += text(y, fs, esc(label)) + box(x - 52, y - 21, 32, 27, 5, 'none', accent) + line(`${x - 52},${y - 12} ${x - 20},${y - 12}`, accent, 3)
  }

  const renderer = new Resvg(s + '</svg>', { font: { fontBuffers, defaultFontFamily: 'Roboto Mono' } })
  const image = renderer.render()
  const png = image.asPng()
  image.free()
  renderer.free()
  return png
}
