import QRCode from 'qrcode'
import type { Bill } from './local'
import { parseTlv } from './qris'

const rupiah = new Intl.NumberFormat('id-ID')
const deadline = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'shortOffset',
})

export async function makeBillImage(bill: Bill): Promise<File> {
  const merchant = parseTlv(bill.payload).get('59')?.trim()
  if (!merchant) throw new Error('Nama merchant tidak ditemukan di tagihan.')

  const regular = '400 30px "Roboto Mono"'
  const bold = '700 100px "Roboto Mono"'
  await Promise.all([
    document.fonts.load(regular, `${merchant} Scan pakai e-wallet atau m-banking apa saja`),
    document.fonts.load(bold, 'DaziNotFound TOTAL BAYAR Rp0123456789.'),
  ])

  const canvas = document.createElement('canvas')
  const width = 1080
  const height = 1440
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Browser ini tidak bisa membuat gambar tagihan.')

  const ink = '#EAF2F8'
  const accent = '#39F5A5'
  const center = width / 2
  const font = (size: number, weight: number) => `${weight} ${size}px "Roboto Mono", monospace`
  // Teks di tengah, boleh beberapa warna, mengecil kalau terlalu panjang
  const text = (parts: [string, string][], y: number, size: number, weight = 400, max = 920) => {
    const full = parts.map(p => p[0]).join('')
    ctx.font = font(size, weight)
    const measured = ctx.measureText(full).width
    if (measured > max) ctx.font = font(Math.floor(size * max / measured), weight)
    let x = center - ctx.measureText(full).width / 2
    ctx.textAlign = 'left'
    for (const [value, color] of parts) {
      ctx.fillStyle = color
      ctx.fillText(value, x, y)
      x += ctx.measureText(value).width
    }
    return ctx.measureText(full).width
  }
  const line = (points: number[], color: string | CanvasGradient, thick: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = thick
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.stroke()
  }
  const box = (x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    if (fill) { ctx.fillStyle = fill; ctx.fill() }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke() }
  }

  // latar dan hiasan
  ctx.fillStyle = '#040B0E'
  ctx.fillRect(0, 0, width, height)
  const fade = ctx.createLinearGradient(0, 0, width, height)
  fade.addColorStop(0, '#1C7A52')
  fade.addColorStop(0.5, '#0A2A20')
  fade.addColorStop(1, '#1C7A52')
  line([-20, 150, 150, -20], fade, 70)
  line([-20, 280, 90, 170], fade, 55)
  line([-20, 760, 60, 680], fade, 14)
  line([950, 1460, 1100, 1310], fade, 80)
  line([1010, 800, 1100, 710], fade, 30)
  ctx.fillStyle = '#1B4A39'
  for (const [x0, y0] of [[952, 40], [44, 1258]]) {
    for (let i = 0; i < 25; i++) {
      ctx.beginPath()
      ctx.arc(x0 + (i % 5) * 24, y0 + Math.floor(i / 5) * 24, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  line([0, 1418, 250, 1418, 285, 1396, 795, 1396, 830, 1418, 1080, 1418], '#1C7A52', 4)

  // judul dan nominal
  line([195, 80, 310, 80], accent, 4)
  line([775, 80, 890, 80], accent, 4)
  text([['Dazi', ink], ['NotFound', accent]], 97, 52, 700)
  box(402, 137, 282, 46, 23, '#08211A', '#1C7A52')
  text([['TOTAL BAYAR', accent]], 170, 28, 700)
  const amountWidth = text([[`Rp${rupiah.format(bill.amount)}`, ink]], 272, 108, 700, 720)
  const side = center - amountWidth / 2 - 35
  for (const dir of [1, -1]) {
    const x = (value: number) => dir === 1 ? value : width - value
    line([x(side - 32), 196, x(side - 8), 218], accent, 10)
    line([x(side - 40), 250, x(side - 6), 246], accent, 10)
  }

  // kotak QR
  ctx.save()
  ctx.shadowColor = accent
  ctx.shadowBlur = 32
  box(166, 332, 752, 704, 38, '#FFFFFF', accent)
  ctx.restore()
  line([140, 396, 140, 328, 156, 312, 224, 312], accent, 10)
  line([940, 396, 940, 328, 924, 312, 860, 312], accent, 10)
  line([140, 968, 140, 1034, 156, 1052, 224, 1052], accent, 10)
  line([940, 968, 940, 1034, 924, 1052, 860, 1052], accent, 10)

  const { size, data } = QRCode.create(bill.payload, { errorCorrectionLevel: 'M' }).modules
  // piksel bulat per modul, minimal 4 modul putih di sekeliling
  const unit = Math.floor(704 / (size + 8))
  const left = Math.round(542 - size * unit / 2)
  const top = Math.round(684 - size * unit / 2)
  ctx.fillStyle = '#000000'
  for (let i = 0; i < data.length; i++) {
    if (data[i]) ctx.fillRect(left + (i % size) * unit, top + Math.floor(i / size) * unit, unit, unit)
  }
  ctx.fillStyle = '#063D22'
  for (const [x, y] of [[2, 2], [size - 5, 2], [2, size - 5]]) {
    ctx.fillRect(left + x * unit, top + y * unit, 3 * unit, 3 * unit)
  }

  // keterangan
  box(110, 1085, 866, 70, 35, '#071613', '#1C7A52')
  box(150, 1106, 36, 30, 6, undefined, accent)
  box(170, 1115, 20, 13, 3, '#071613', accent)
  ctx.font = font(26, 400)
  ctx.textAlign = 'left'
  ctx.fillStyle = ink
  ctx.fillText('Scan pakai e-wallet atau m-banking apa saja', 224, 1130, 720)

  const brand = merchant.toLowerCase().startsWith('dazinotfound')
  const nameWidth = text(brand
    ? [[merchant.slice(0, 4), ink], [merchant.slice(4, 12), accent], [merchant.slice(12), ink]]
    : [[merchant, ink]], 1228, 42, 700, 700)
  line([60, 1213, center - nameWidth / 2 - 25, 1213], '#1C7A52', 4)
  line([center + nameWidth / 2 + 25, 1213, 1020, 1213], '#1C7A52', 4)
  const idWidth = text([[`ID transaksi: ${bill.id}`, ink]], 1288, 26, 400, 800)
  const dateWidth = text([[`Berlaku sampai ${deadline.format(bill.expires)}`, ink]], 1340, 26, 400, 800)
  box(center - idWidth / 2 - 54, 1267, 36, 26, 5, undefined, accent)
  line([center - idWidth / 2 - 45, 1280, center - idWidth / 2 - 27, 1280], accent, 3)
  box(center - dateWidth / 2 - 50, 1318, 30, 28, 5, undefined, accent)
  line([center - dateWidth / 2 - 50, 1327, center - dateWidth / 2 - 20, 1327], accent, 3)
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('PNG gagal dibuat. Coba lagi, ya.')), 'image/png')
  })
  return new File([blob], `dazinotfound-${bill.amount}-${bill.id.slice(-4)}.png`, { type: 'image/png' })
}

export function downloadBillImage(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  try { link.click() }
  finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
}
