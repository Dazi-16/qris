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
  const text = (value: string, y: number, size: number, weight = 400, color = ink) => {
    ctx.font = `${weight} ${size}px "Roboto Mono", monospace`
    const measured = ctx.measureText(value).width
    if (measured > 920) ctx.font = `${weight} ${Math.floor(size * 920 / measured)}px "Roboto Mono", monospace`
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(value, center, y)
  }
  ctx.fillStyle = '#0B0F14'
  ctx.fillRect(0, 0, width, height)

  ctx.font = '700 48px "Roboto Mono", monospace'
  ctx.textAlign = 'left'
  const brandStart = center - ctx.measureText('DaziNotFound').width / 2
  ctx.fillStyle = ink
  ctx.fillText('Dazi', brandStart, 99)
  ctx.fillStyle = accent
  ctx.fillText('NotFound', brandStart + ctx.measureText('Dazi').width, 99)
  text('TOTAL BAYAR', 171, 28, 700, accent)
  text(`Rp${rupiah.format(bill.amount)}`, 258, 100, 700)

  const { size, data } = QRCode.create(bill.payload, { errorCorrectionLevel: 'M' }).modules
  const box = 760
  const left = (width - box) / 2
  const top = 304
  // Whole pixels per module keep the edges sharp and leave at least four white modules.
  const unit = Math.floor(box / (size + 8))
  const padding = Math.floor((box - size * unit) / 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(left, top, box, box)
  ctx.fillStyle = '#000000'
  for (let i = 0; i < data.length; i++) {
    if (data[i]) ctx.fillRect(left + padding + (i % size) * unit, top + padding + Math.floor(i / size) * unit, unit, unit)
  }

  text('Scan pakai e-wallet atau m-banking apa saja', 1122, 30)
  text(merchant, 1212, 40, 700)
  text(`ID transaksi: ${bill.id}`, 1270, 28)
  text(`Berlaku sampai ${deadline.format(bill.expires)}`, 1320, 28)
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
