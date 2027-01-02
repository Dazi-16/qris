import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, CircleAlert, Clock3, Database, Download, FileImage,
  History, LockKeyhole, QrCode, ReceiptText, ScanLine, Settings2, Share2, ShieldCheck, Terminal,
  Trash2, Upload, X,
} from 'lucide-react'
import jsQR from 'jsqr'
import QRCode from 'qrcode'
import { makeDynamic, readStatic } from './qris'
import type { Source } from './qris'
import { empty, localData, serverMode, statusOf } from './local'
import type { Bill, Data, Status } from './local'
import { downloadBillImage, makeBillImage } from './bill-image'

const formatter = new Intl.NumberFormat('id-ID')
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const rupiah = (amount: number) => `Rp${formatter.format(amount)}`
const message = (error: unknown) => error instanceof Error ? error.message : 'Ada kendala. Coba lagi, ya.'
const primary = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-signal px-4 py-2 text-sm font-bold text-void transition-colors hover:bg-[#70ffc1] disabled:cursor-not-allowed disabled:border disabled:border-line disabled:bg-[#1b2530] disabled:text-muted'
const secondary = 'flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-line bg-void/45 px-3 py-2 text-sm font-medium transition-colors hover:border-muted hover:bg-line/50 disabled:cursor-not-allowed disabled:text-muted'
const navigation = [
  { label: 'Tagihan', icon: QrCode },
  { label: 'Riwayat', icon: History },
  { label: 'Setelan', icon: Settings2 },
] as const
type Page = typeof navigation[number]['label']
const filters = ['SEMUA', 'AKTIF', 'LUNAS', 'NONAKTIF', 'EXPIRED'] as const
const statusStyle: Record<Status, string> = {
  AKTIF: 'border-signal/30 bg-signal/10 text-signal',
  LUNAS: 'border-[#7ddbd7]/30 bg-[#7ddbd7]/10 text-[#9ae5e1]',
  NONAKTIF: 'border-danger/35 bg-danger/10 text-[#ff81ac]',
  EXPIRED: 'border-[#8293a6]/35 bg-[#8293a6]/10 text-[#aab8c6]',
}
type Confirm = { action: 'delete' } | { action: 'LUNAS' | 'NONAKTIF'; bill: Bill }

function Window({ command, mode, live, children }: { command: string; mode: string; live?: boolean; children: ReactNode }) {
  return <section className="overflow-hidden rounded-terminal border border-line bg-panel shadow-[0_18px_55px_#0005]">
    <div className="flex min-h-[49px] items-center justify-between gap-2 border-b border-line bg-[#10161e] px-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3 text-sm text-muted">
        <span className="hidden items-center gap-[5px] min-[370px]:flex" aria-hidden="true">
          {['#ff6b97', '#ebbe72', '#39f5a5'].map(color => <span key={color} className="size-[7px] rounded-full" style={{ background: color }} />)}
        </span>
        <span className="truncate">{command}</span>
      </div>
      <span className={`flex shrink-0 items-center gap-2 rounded-md border px-2 py-1 text-xs ${live ? 'border-signal/20 bg-signal/8 text-signal' : 'border-[#e6bc70]/20 bg-[#e6bc70]/8 text-[#e6bc70]'}`}>
        <span className="size-[5px] rounded-full bg-current" aria-hidden="true" />{mode}
      </span>
    </div>
    {children}
  </section>
}

function PixelFrame({ mirror = false }: { mirror?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 90 100" fill="none" className={`w-[61px] shrink-0 text-signal/35 sm:w-[90px] ${mirror ? '-scale-x-100' : ''}`}>
    <path d="M75 13H14v74h61M3 28V3h25M3 72v25h25" stroke="currentColor" />
    <path d="M47 33h20v20H47zM51 37h12v12H51zM32 58h12v12H32zM67 67h9v9h-9z" stroke="currentColor" />
    <path d="M54 40h6v6h-6zM34 32h6v6h-6zM53 63h7v7h-7zM70 57h6v6h-6zM26 46h5v5h-5zM44 76h5v5h-5z" fill="currentColor" />
    <path d="M81 47v10m-5-5h10M17 19h11m-11 0v11M17 81h11m-11 0V70" stroke="currentColor" />
  </svg>
}

async function scanFile(file: File): Promise<Source> {
  if (file.size > 20 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 20 MB.')
  let bitmap: ImageBitmap
  try { bitmap = await createImageBitmap(file) }
  catch { throw new Error('Gambar tidak bisa dibuka. Coba pakai PNG, JPG, atau WebP.') }
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Browser ini tidak bisa membaca gambar.')
    for (const limit of [1500, 2400]) {
      const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(pixels.data, pixels.width, pixels.height)
      if (code) return readStatic(code.data)
      if (scale === 1) break
    }
    throw new Error('QR belum terbaca. Coba gambar yang lebih tajam dan pastikan QR terlihat utuh.')
  } finally { bitmap.close() }
}

function Setup({ replace, busy, save, cancel }: { replace: boolean; busy: boolean; save: (source: Source) => Promise<void>; cancel: () => void }) {
  const upload = useRef<HTMLInputElement>(null)
  const [candidate, setCandidate] = useState<Source>()
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [scanning, setScanning] = useState(false)
  const [dragging, setDragging] = useState(false)
  const activeScan = useRef(false)
  async function scan(file?: File) {
    if (!file || activeScan.current || busy) return
    activeScan.current = true
    setScanning(true)
    setError('')
    setCandidate(undefined)
    setFileName(file.name)
    try { setCandidate(await scanFile(file)) }
    catch (error) { setError(message(error)) }
    finally { setScanning(false); activeScan.current = false }
  }
  return <Window command={replace ? 'setelan.qris' : 'setup.qris'} mode={replace ? 'UPDATE_QR' : 'SETUP WAJIB'}>
    <div className="px-4 pt-6 pb-6 sm:px-8 sm:pt-7 sm:pb-7">
      {!replace && <div className="relative isolate mx-auto flex h-[123px] max-w-[405px] items-center justify-center gap-2 overflow-hidden sm:h-[146px] sm:gap-4">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[repeating-linear-gradient(0deg,transparent_0px,transparent_5px,#39f5a50b_6px),radial-gradient(ellipse_at_center,#39f5a518,transparent_71%)] [mask-image:radial-gradient(ellipse_at_center,black_38%,transparent_77%)]" />
        <PixelFrame />
        <div className="-mt-2 text-center">
          <div className="animate-[glitch_9s_infinite] text-[clamp(4.25rem,18vw,7.25rem)] leading-[.94] font-bold tracking-[-.11em] text-signal [filter:drop-shadow(0_0_22px_#39f5a53d)]">404</div>
          <div aria-hidden="true" className="mt-2 pl-1 text-xs font-medium tracking-[.14em] whitespace-nowrap text-signal">ERR_QR_NOT_FOUND</div>
        </div>
        <PixelFrame mirror />
      </div>}
      <div className={`text-center ${replace ? 'mt-1' : 'mt-3 sm:mt-4'}`}>
        <h1 className="text-[clamp(1.25rem,5vw,1.75rem)] leading-tight font-bold tracking-[-.045em]">{replace ? 'Ganti QR statis' : 'QR statis belum ada'}</h1>
        <p className="mx-auto mt-2.5 max-w-[405px] text-sm leading-relaxed text-muted">{replace ? 'Unggah QRIS baru. Tagihan yang sudah dibuat tidak berubah.' : 'Upload gambar QRIS statis tokomu untuk mulai bikin tagihan.'}</p>
      </div>
      <input ref={upload} type="file" accept="image/png,image/jpeg,image/webp,image/*" hidden onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        void scan(file)
      }} />
      <button type="button" onClick={() => upload.current?.click()} disabled={scanning || busy}
        onDragOver={event => { event.preventDefault(); if (!busy && !scanning) setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); void scan(event.dataTransfer.files[0]) }}
        className={`mt-6 flex min-h-[130px] w-full flex-col items-center justify-center gap-2 rounded-terminal border border-dashed px-3 py-4 text-center transition-colors ${dragging || candidate ? 'border-signal/70 bg-signal/8' : 'border-[#43566a] bg-[#0e151d] hover:border-signal/70 hover:bg-signal/5'}`}>
        <span className="grid size-10 place-items-center rounded-[9px] border border-signal/20 bg-signal/9 text-signal">
          {candidate ? <Check size={21} /> : <Upload size={19} />}
        </span>
        <span className="text-sm font-semibold">{scanning ? 'Lagi baca QR…' : candidate ? 'QRIS terbaca · pilih ulang' : 'Upload Gambar QRIS'}</span>
        <span className="max-w-full truncate text-sm text-muted">{candidate ? fileName : 'PNG, JPG, WebP · maks. 20 MB'}</span>
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-[#ff8db4]">{error}</p>}
      {candidate && <div role="status" className="mt-3 flex items-center gap-3 rounded-[10px] border border-signal/25 bg-signal/7 p-3">
        <FileImage size={19} className="shrink-0 text-signal" />
        <div className="min-w-0 text-sm"><p className="text-muted">Nama merchant</p><p className="mt-0.5 font-semibold wrap-anywhere">{candidate.merchant}</p></div>
      </div>}
      <button type="button" disabled={!candidate || scanning || busy} className={`${primary} mt-4`} onClick={() => { if (candidate) void save(candidate) }}>
        {busy ? 'Lagi menyimpan…' : 'Simpan QR'} <ArrowRight size={17} />
      </button>
      {replace && <button type="button" className={`${secondary} mt-3 w-full`} disabled={busy} onClick={cancel}>Batal ganti</button>}
    </div>
  </Window>
}

function Badge({ status }: { status: Status }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${statusStyle[status]}`}>
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{status}
  </span>
}

function Matrix({ payload }: { payload: string }) {
  try {
    const { size, data } = QRCode.create(payload, { errorCorrectionLevel: 'M' }).modules
    const path = Array.from(data, (bit, i) => bit ? `M${i % size + 4} ${Math.floor(i / size) + 4}h1v1h-1z` : '').join('')
    return <svg role="img" aria-label="QRIS untuk tagihan ini" viewBox={`0 0 ${size + 8} ${size + 8}`} shapeRendering="crispEdges" className="mx-auto block w-full max-w-[295px] rounded-[10px] bg-white">
      <path d={path} fill="#000" />
    </svg>
  } catch {
    return <p role="alert" className="rounded-[10px] border border-danger/40 p-4 text-sm text-[#ff8db4]">QR gagal ditampilkan. Nonaktifkan tagihan ini dan buat yang baru.</p>
  }
}

function BillImageActions({ bill, busy }: { bill: Bill; busy: boolean }) {
  const [file, setFile] = useState<File>()
  const [attempt, setAttempt] = useState(0)
  const [prepareError, setPrepareError] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const [sharing, setSharing] = useState(false)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    let current = true
    // Prepare before the click so native sharing still has the browser's user activation.
    void makeBillImage(bill).then(result => {
      if (current) setFile(result)
    }).catch(error => {
      if (current) setPrepareError(message(error))
    })
    return () => { current = false; mounted.current = false }
  }, [bill, attempt])

  function download(image: File, fallback = false) {
    if (!mounted.current || statusOf(bill, Date.now()) !== 'AKTIF') return
    try {
      downloadBillImage(image)
      setFeedback({ text: fallback ? 'Berbagi file tidak tersedia. PNG diunduh sebagai gantinya.' : 'Unduhan PNG dimulai.' })
    } catch {
      setFeedback({ text: 'Unduhan gagal. Coba lagi, ya.', error: true })
    }
  }

  async function share() {
    if (!file || sharing || statusOf(bill, Date.now()) !== 'AKTIF') return
    setFeedback(undefined)
    const data = { files: [file] }
    if (typeof navigator.share !== 'function' || !navigator.canShare?.(data)) {
      download(file, true)
      return
    }
    setSharing(true)
    try {
      await navigator.share(data)
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof DOMException && error.name === 'AbortError') return
      if (error instanceof DOMException && ['NotAllowedError', 'NotSupportedError'].includes(error.name)) download(file, true)
      else setFeedback({ text: 'PNG belum berhasil dibagikan. Coba lagi atau pilih Simpan.', error: true })
    } finally {
      if (mounted.current) setSharing(false)
    }
  }

  return <div className="mt-4">
    <div role="group" aria-label="Simpan atau bagikan gambar tagihan" className="grid grid-cols-2 gap-2">
      <button type="button" className={secondary} disabled={busy || sharing || !file} onClick={() => { if (file) download(file) }}><Download size={17} aria-hidden="true" />Simpan</button>
      <button type="button" className={secondary} disabled={busy || sharing || !file} onClick={() => { void share() }}><Share2 size={17} aria-hidden="true" />Bagikan</button>
    </div>
    {prepareError ? <div className="mt-2">
      <p role="alert" className="text-sm text-[#ff8db4]">PNG belum siap. {prepareError}</p>
      <button type="button" className={`${secondary} mx-auto mt-2`} onClick={() => { setPrepareError(''); setAttempt(value => value + 1) }}>Siapkan ulang PNG</button>
    </div> : !file ? <p role="status" className="mt-2 text-sm text-muted">Lagi menyiapkan PNG…</p> : feedback && <p role={feedback.error ? 'alert' : 'status'} className={`mt-2 text-sm ${feedback.error ? 'text-[#ff8db4]' : 'text-muted'}`}>{feedback.text}</p>}
  </div>
}

function Heading({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div>
    <div className="mb-4 grid size-11 place-items-center rounded-[10px] border border-signal/20 bg-signal/8 text-signal">{icon}</div>
    <h1 className="text-[clamp(1.35rem,5vw,1.8rem)] font-bold tracking-[-.055em]">{title}</h1>
    <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
  </div>
}

function Confirmation({ value, busy, cancel, submit }: { value: Confirm; busy: boolean; cancel: () => void; submit: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])
  const deleting = value.action === 'delete'
  const paid = value.action === 'LUNAS'
  return <dialog ref={dialog} aria-labelledby="confirm-title" aria-describedby="confirm-text" onCancel={event => { event.preventDefault(); if (!busy) cancel() }}
    className="m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-terminal border border-line bg-panel p-5 text-ink shadow-2xl backdrop:bg-void/85 sm:p-6">
    <CircleAlert className={paid ? 'mb-3 text-signal' : 'mb-3 text-danger'} size={25} />
    <h2 id="confirm-title" className="text-lg font-bold">{deleting ? 'Hapus riwayat?' : paid ? 'Tandai tagihan lunas?' : 'Nonaktifkan tagihan?'}</h2>
    <p id="confirm-text" className="mt-2 text-sm leading-relaxed text-muted">{deleting
      ? 'Semua tagihan, termasuk yang masih aktif, akan dihapus dari perangkat ini. QR statis tetap tersimpan.'
      : paid ? 'Pastikan uangnya sudah masuk di mutasi DANA. QR tidak akan ditampilkan lagi setelah ditandai lunas.'
      : 'QR tagihan tidak akan ditampilkan lagi. Ini tidak membatalkan pembayaran yang sudah diproses.'}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button type="button" autoFocus className={secondary} disabled={busy} onClick={cancel}>Batal</button>
      <button type="button" className={`${paid ? 'bg-signal' : 'bg-danger'} min-h-11 rounded-[10px] px-4 text-sm font-bold text-void hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60`} disabled={busy} onClick={submit}>{deleting ? 'Hapus semua' : paid ? 'Tandai Lunas' : 'Nonaktifkan'}</button>
    </div>
  </dialog>
}

export default function App() {
  const [data, setData] = useState<Data>(empty)
  const [ready, setReady] = useState(false)
  const [page, setPage] = useState<Page>('Tagihan')
  const [selected, setSelected] = useState<string>()
  const [replace, setReplace] = useState(false)
  const [amount, setAmount] = useState('')
  const [duration, setDuration] = useState(15)
  const [filter, setFilter] = useState<typeof filters[number]>('SEMUA')
  const [now, setNow] = useState(Date.now)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState<Confirm>()
  const channel = useRef<BroadcastChannel | null>(null)

  useEffect(() => {
    let mounted = true
    const hydrate = () => {
      setNow(Date.now())
      void localData().then(result => {
        if (mounted) { setData(result); setReady(true) }
      }).catch(error => { if (mounted) setError(message(error)) })
    }
    hydrate()
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    const sync = serverMode ? window.setInterval(() => { if (!document.hidden) hydrate() }, 10000) : undefined
    window.addEventListener('focus', hydrate)
    document.addEventListener('visibilitychange', hydrate)
    const updates = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('DaziNotFound:local')
    if (updates) updates.onmessage = hydrate
    channel.current = updates
    return () => {
      mounted = false
      channel.current = null
      updates?.close()
      window.clearInterval(interval)
      window.clearInterval(sync)
      window.removeEventListener('focus', hydrate)
      document.removeEventListener('visibilitychange', hydrate)
    }
  }, [])

  async function mutate(change: (current: Data) => Data, after: (result: Data) => void) {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await localData(change)
      setNow(Date.now())
      setData(result)
      channel.current?.postMessage('updated')
      after(result)
    } catch (error) {
      setError(message(error))
      setConfirm(undefined)
    } finally { locked.current = false; setBusy(false) }
  }

  function navigate(next: Page) {
    if (locked.current) return
    setPage(next)
    setSelected(undefined)
    setReplace(false)
    setError('')
    setNotice('')
  }
  function show(id: string) {
    navigate('Tagihan')
    setNow(Date.now())
    setSelected(id)
  }
  async function save(source: Source) {
    await mutate(current => ({ ...current, source }), () => {
      setPage(replace ? 'Setelan' : 'Tagihan')
      setReplace(false)
      setNotice('QRIS statis berhasil disimpan.')
    })
  }
  function generate() {
    void mutate(current => {
      if (!current.source) throw new Error('Upload QRIS statis dulu, ya.')
      let id: string
      do { id = `DZ${Array.from(crypto.getRandomValues(new Uint8Array(11)), b => b.toString(16).padStart(2, '0')).join('').toUpperCase()}` }
      while (current.bills.some(bill => bill.id === id))
      const created = Date.now()
      const payload = makeDynamic(current.source, Number(amount), id)
      QRCode.create(payload, { errorCorrectionLevel: 'M' })
      return { ...current, bills: [{ id, amount: Number(amount), payload, created, expires: created + duration * 60_000 }, ...current.bills] }
    }, result => setSelected(result.bills[0].id))
  }
  function applyConfirm() {
    if (!confirm) return
    const request = confirm
    void mutate(current => {
      if (request.action === 'delete') return { ...current, bills: [] }
      const bill = current.bills.find(item => item.id === request.bill.id)
      if (!bill || (statusOf(bill, Date.now()) !== 'AKTIF' && !(request.action === 'LUNAS' && statusOf(bill, Date.now()) === 'EXPIRED'))) throw new Error('Tagihan ini sudah tidak aktif.')
      return { ...current, bills: current.bills.map(item => item.id === bill.id ? { ...item, closed: request.action } : item) }
    }, () => {
      setConfirm(undefined)
      if (request.action === 'delete') setNotice('Riwayat sudah dihapus.')
      if (request.action === 'LUNAS') setNotice('Tagihan sudah ditandai lunas.')
      if (request.action === 'NONAKTIF') setNotice('Tagihan sudah dinonaktifkan.')
    })
  }
  const bill = data.bills.find(item => item.id === selected)
  const currentStatus = bill && statusOf(bill, now)
  const setup = ready && page === 'Tagihan' && !data.source
  const recent = data.bills.find(item => statusOf(item, now) === 'AKTIF')
  const shown = data.bills.filter(item => filter === 'SEMUA' || statusOf(item, now) === filter)
  const seconds = bill ? Math.max(0, Math.ceil((bill.expires - now) / 1000)) : 0
  const countdown = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const inputInvalid = !!amount && Number(amount) > 10_000_000

  return <div className="relative isolate flex min-h-dvh flex-col">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_29%,#132a2b70,transparent_48%),linear-gradient(#31465927_1px,transparent_1px),linear-gradient(90deg,#31465927_1px,transparent_1px)] bg-size-[100%_100%,32px_32px,32px_32px]" />
    <header className="border-b border-line bg-[#0b0f14]/95">
      <div className="mx-auto flex min-h-[72px] max-w-[1120px] items-center justify-between gap-2 px-4 sm:px-8">
        <button type="button" onClick={() => navigate('Tagihan')} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md text-left sm:gap-3" aria-label="DaziNotFound, buka Tagihan">
          <span className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-signal/28 bg-signal/10 text-signal"><Terminal size={21} /></span>
          <span className="min-w-0">
            <span className="block animate-[glitch_11s_infinite] text-base leading-tight font-bold tracking-[-.065em] sm:text-[19px]">Dazi<span className="text-signal">NotFound</span></span>
            <span className="mt-0.5 hidden text-sm text-muted sm:block">Kasir QRIS</span>
          </span>
        </button>
        <span className="flex shrink-0 items-center gap-2 rounded-full border border-signal/20 bg-signal/8 px-2.5 py-1.5 text-xs tracking-wide text-signal sm:px-3">
          <span className="size-1.5 rounded-full bg-signal shadow-[0_0_8px_#39f5a575]" aria-hidden="true" /> MODE LOKAL
        </span>
      </div>
    </header>

    <main className="mx-auto w-full max-w-[644px] flex-1 px-4 pt-7 pb-28 sm:px-6 sm:pt-9 sm:pb-30">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs tracking-[.07em] sm:mb-4">
        <span className="flex items-center gap-1.5 text-muted"><span className="text-signal">//</span> <span className="hidden min-[355px]:inline">KASIR</span><ChevronRight size={13} aria-hidden="true" /><span className="font-semibold text-ink">{setup ? 'SETUP' : page.toUpperCase()}</span></span>
        {setup ? <span className="text-muted">01 <span className="text-signal">/</span> 01</span> : ready && <span className="flex items-center gap-1.5 text-muted"><Database size={13} aria-hidden="true" /> LOKAL</span>}
      </div>

      {error && <p role="alert" className="mb-3 flex gap-2 rounded-[10px] border border-danger/35 bg-[#291722] p-3 text-sm text-[#ff9dbf]"><CircleAlert size={18} className="shrink-0" />{error}</p>}
      {notice && <p role="status" className="mb-3 flex gap-2 rounded-[10px] border border-signal/25 bg-[#142720] p-3 text-sm text-signal"><Check size={18} className="shrink-0" />{notice}</p>}

      {!ready ? <Window command="kasir.local" mode={error ? 'GAGAL' : 'BOOT'}>
        <div className="p-6"><Heading icon={<Database size={21} />} title={error ? 'Penyimpanan tidak terbuka' : 'Membuka penyimpanan lokal'} text={error ? 'Pastikan browser mengizinkan penyimpanan situs ini, lalu coba lagi.' : 'Sebentar, lagi menyiapkan kasir.'} />
          {error && <button type="button" className={`${secondary} mt-4`} onClick={() => window.location.reload()}>Coba lagi</button>}
        </div>
      </Window> : setup || (page === 'Setelan' && replace) ? <Setup key={replace ? 'replace' : 'setup'} replace={replace} busy={busy} save={save} cancel={() => setReplace(false)} /> :
        page === 'Tagihan' && bill && currentStatus ? <Window command="tagihan.qris" mode={currentStatus} live={currentStatus === 'AKTIF'}>
          <div className="p-4 sm:p-7">
            <button type="button" className={`${secondary} mb-4`} onClick={() => navigate('Tagihan')}><ArrowLeft size={16} /> Buat tagihan</button>
            <div className="text-center">
              <p className="text-sm text-muted">Nominal tagihan</p>
              <h1 className="mt-1 text-[clamp(1.65rem,8vw,2.6rem)] leading-tight font-bold tracking-[-.075em] text-signal">{rupiah(bill.amount)}</h1>
              <p className="mt-2 text-sm text-muted wrap-anywhere">ID: {bill.id}</p>
              {currentStatus === 'AKTIF' ? <>
                <div className="my-5"><Matrix payload={bill.payload} /></div>
                <div className="flex items-center justify-center gap-2 text-sm text-muted"><Clock3 size={17} className="text-signal" /> Sisa waktu <span role="timer" className="font-bold tabular-nums text-ink">{countdown}</span></div>
                <BillImageActions key={bill.id} bill={bill} busy={busy} />
                <p className="mt-4 flex items-start gap-2 rounded-[10px] border border-[#e6bc70]/25 bg-[#e6bc70]/8 p-3 text-left text-sm leading-relaxed text-[#f0cc89]"><CircleAlert size={17} className="mt-0.5 shrink-0" /> Cek mutasi DANA sebelum tandai lunas.</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <button type="button" className={primary} disabled={busy} onClick={() => setConfirm({ action: 'LUNAS', bill })}><Check size={17} />Tandai Lunas</button>
                  <button type="button" className={`${secondary} text-[#ff8db4]`} disabled={busy} onClick={() => setConfirm({ action: 'NONAKTIF', bill })}><X size={17} />Nonaktifkan</button>
                </div>
              </> : <div className="mt-6 rounded-terminal border border-line bg-void/50 p-6"><Badge status={currentStatus} /><p className="mt-3 text-sm text-muted">{currentStatus === 'EXPIRED' ? 'Masa aktif habis. Buat tagihan baru kalau masih diperlukan.' : 'QR tidak ditampilkan lagi untuk tagihan ini.'}</p>{currentStatus === 'EXPIRED' && <button type="button" className={`${primary} mt-4`} disabled={busy} onClick={() => setConfirm({ action: 'LUNAS', bill })}><Check size={17} />Uang sudah masuk, tandai lunas</button>}</div>}
            </div>
          </div>
        </Window> : page === 'Tagihan' ? <Window command="tagihan.qris" mode="SIAP" live>
          <div className="p-4 sm:p-7">
            <Heading icon={<ScanLine size={22} />} title="Buat Tagihan" text={`QRIS merchant: ${data.source?.merchant ?? ''}`} />
            <form className="mt-6" onSubmit={event => { event.preventDefault(); if (amount && !inputInvalid) generate() }}>
              <label htmlFor="amount" className="text-sm font-medium">Nominal tagihan</label>
              <div className="mt-2 flex items-center gap-2 rounded-terminal border border-line bg-void/65 px-3 focus-within:border-signal sm:px-4">
                <span aria-hidden="true" className="text-xl font-semibold text-signal">Rp</span>
                <input id="amount" inputMode="numeric" autoComplete="off" placeholder="0" aria-invalid={inputInvalid} aria-describedby={inputInvalid ? 'amount-error' : undefined}
                  className="min-h-[67px] w-full min-w-0 rounded-md bg-transparent py-2 text-[clamp(1.45rem,6vw,2.25rem)] font-bold tracking-[-.065em] text-ink placeholder:text-muted focus-visible:outline-none"
                  value={amount ? formatter.format(Number(amount)) : ''} onChange={event => {
                    const digits = event.target.value.replace(/\D/g, '').replace(/^0+/, '')
                    setAmount(digits.slice(0, 12))
                  }} />
              </div>
              {inputInvalid && <p id="amount-error" className="mt-2 text-sm text-[#ff8db4]">Maksimal Rp10.000.000 per tagihan.</p>}
              <div className="mt-2 grid grid-cols-4 gap-1.5 sm:gap-2">
                {[5000, 10000, 20000, 50000].map(value => <button type="button" key={value} className={`${secondary} px-1 ${Number(amount) === value ? 'border-signal/50 text-signal' : ''}`} aria-pressed={Number(amount) === value} onClick={() => setAmount(String(value))}>{value / 1000}rb</button>)}
              </div>
              <fieldset className="mt-5">
                <legend className="mb-2 flex items-center gap-2 text-sm font-medium"><Clock3 size={16} className="text-muted" /> Masa aktif</legend>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {[5, 15, 30].map(value => <label key={value} className="cursor-pointer">
                    <input type="radio" name="duration" className="peer sr-only" checked={duration === value} onChange={() => setDuration(value)} />
                    <span className={`${secondary} px-1 peer-checked:border-signal/50 peer-checked:bg-signal/10 peer-checked:text-signal peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal`}>{value} menit</span>
                  </label>)}
                </div>
              </fieldset>
              <button className={`${primary} mt-5`} disabled={busy || !amount || inputInvalid}><QrCode size={18} />{busy ? 'Lagi bikin QR…' : 'Generate QR'}</button>
            </form>
            {recent && <button type="button" className={`${secondary} mt-3 w-full`} onClick={() => show(recent.id)}>Lihat tagihan aktif terakhir <ArrowRight size={16} /></button>}
          </div>
        </Window> : page === 'Riwayat' ? <Window command="riwayat.log" mode="DATA LOKAL" live>
          <div className="p-4 sm:p-7">
            <Heading icon={<History size={22} />} title="Riwayat" text={`${data.bills.length} tagihan tersimpan di perangkat ini.`} />
            <div role="group" aria-label="Filter status" className="mt-5 flex flex-wrap gap-2">
              {filters.map(value => <button type="button" className={`${secondary} ${filter === value ? 'border-signal/55 bg-signal/10 text-signal' : 'text-muted'}`} key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'SEMUA' ? 'Semua' : value}</button>)}
            </div>
            {shown.length ? <ul className="mt-4 space-y-2">
              {shown.map(item => <li key={item.id}><button type="button" className="flex min-h-[70px] w-full flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-void/55 p-3 text-left hover:border-muted" onClick={() => show(item.id)}>
                <span className="min-w-0"><span className="block text-sm font-semibold">{rupiah(item.amount)}</span><span className="mt-1 block text-sm text-muted">{date.format(item.created)}</span></span>
                <span className="flex items-center gap-2"><Badge status={statusOf(item, now)} /><ChevronRight size={16} className="text-muted" /></span>
              </button></li>)}
            </ul> : <div className="mt-4 rounded-terminal border border-dashed border-line bg-void/40 px-3 py-8 text-center">
              <ReceiptText className="mx-auto mb-3 text-muted" size={25} /><p className="text-sm font-semibold">{filter === 'SEMUA' ? 'Belum ada tagihan' : 'Tidak ada tagihan dengan status ini'}</p>
              <p className="mt-2 text-sm text-muted">{filter === 'SEMUA' ? 'Tagihan yang kamu buat akan muncul di sini.' : 'Pilih filter lain untuk melihat tagihan.'}</p>
            </div>}
          </div>
        </Window> : <Window command="setelan.local" mode="DATA LOKAL" live>
          <div className="p-4 sm:p-7">
            <Heading icon={<Settings2 size={22} />} title="Setelan" text="Kelola QRIS statis dan data kasirmu." />
            <div className="mt-5 rounded-terminal border border-line bg-void/45 p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold"><QrCode size={17} className="text-signal" /> QRIS statis</h2>
              <p className="mt-2 text-sm text-muted wrap-anywhere">{data.source ? `Merchant: ${data.source.merchant}` : 'Belum ada QRIS yang tersimpan.'}</p>
              <button type="button" className={`${secondary} mt-3 text-signal`} onClick={() => { if (data.source) { setReplace(true); setError(''); setNotice('') } else navigate('Tagihan') }}>{data.source ? 'Ganti QR statis' : 'Setup QRIS'} <ArrowRight size={16} /></button>
            </div>
            <div className="mt-3 rounded-terminal border border-danger/23 bg-danger/5 p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold"><Trash2 size={17} className="text-danger" /> Hapus riwayat</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">Hapus semua tagihan dari perangkat ini. QRIS statis tetap tersimpan.</p>
              <button type="button" className={`${secondary} mt-3 border-danger/35 text-[#ff8db4]`} disabled={!data.bills.length || busy} onClick={() => setConfirm({ action: 'delete' })}>Hapus riwayat</button>
            </div>
          </div>
        </Window>}
      <div className="mt-4 flex items-start gap-3 rounded-terminal border border-line bg-[#10161e]/90 px-4 py-3.5 sm:mt-5">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-signal" />
        <div><p className="text-sm font-semibold">Data tetap di perangkat ini</p><p className="mt-1 text-sm leading-relaxed text-muted">Disimpan di browser. Tanpa akun, tanpa server.</p></div>
      </div>
      {setup && <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm text-muted"><LockKeyhole size={14} aria-hidden="true" /> Gambar QR tidak dikirim ke mana pun.</p>}
    </main>

    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-[#0d131b]/97 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <nav aria-label="Navigasi utama" className="mx-auto grid max-w-[644px] grid-cols-3 gap-1 px-3 py-2 sm:gap-2 sm:px-6">
        {navigation.map(({ label, icon: Icon }) => <button key={label} type="button" aria-current={page === label ? 'page' : undefined} onClick={() => navigate(label)}
          className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1.5 rounded-[10px] border px-1 text-sm font-medium transition-colors ${page === label ? 'border-signal/20 bg-signal/9 text-signal' : 'border-transparent text-muted hover:bg-panel hover:text-ink'}`}>
          {page === label && <span aria-hidden="true" className="absolute top-[-9px] h-0.5 w-8 rounded-full bg-signal shadow-[0_0_8px_#39f5a5aa]" />}
          <Icon size={19} aria-hidden="true" />{label}
        </button>)}
      </nav>
    </div>
    {confirm && <Confirmation value={confirm} busy={busy} cancel={() => setConfirm(undefined)} submit={applyConfirm} />}
  </div>
}
