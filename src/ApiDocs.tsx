import { useState } from 'react'
import { Check, CircleAlert, Copy, Download, KeyRound, Terminal } from 'lucide-react'

const base = 'https://vzlswhvnegbnnjagizdl.supabase.co/functions/v1/api'
const auth = 'Authorization: Bearer API_KEY'
const body = '{"amount":10000,"minutes":5}'
const endpoints = [
  { method: 'POST', path: '/bills', description: 'Buat tagihan. Respons: 201 Created.' },
  { method: 'GET', path: '/bills', description: 'Ambil semua riwayat tagihan.' },
  { method: 'GET', path: '/bills/:id', description: 'Ambil detail dan status tagihan.' },
  { method: 'GET', path: '/bills/:id/qr', description: 'Ambil gambar PNG. Hanya untuk tagihan AKTIF.' },
  { method: 'GET', path: '/bills/:id/card', description: 'Ambil gambar PNG berdesain (QR, nominal, masa berlaku). Hanya untuk tagihan AKTIF.' },
  { method: 'POST', path: '/bills/:id/paid', description: 'Tandai lunas. Tagihan harus AKTIF atau EXPIRED.' },
  { method: 'POST', path: '/bills/:id/disable', description: 'Nonaktifkan tagihan. Hanya untuk tagihan AKTIF.' },
  { method: 'GET', path: '/health', description: 'Cek server. Tidak perlu API key.' },
]
const errors = [
  [400, 'Input salah'],
  [401, 'API key salah'],
  [404, 'Data tidak ditemukan'],
  [409, 'Konflik atau QR statis belum diunggah'],
  [410, 'QR tidak aktif'],
  [500, 'Kesalahan server'],
] as const
const examples = [
  { label: 'curl', code: `curl --request POST \\\n  '${base}/bills' \\\n  --header '${auth}' \\\n  --header 'Content-Type: application/json' \\\n  --data '${body}'` },
  { label: 'Node.js', code: `// Node.js 18+ (simpan sebagai .mjs)\nconst apiKey = process.env.API_KEY;\nif (!apiKey) throw new Error('Set API_KEY di environment');\n\nconst baseUrl = '${base}';\nconst response = await fetch(baseUrl + '/bills', {\n  method: 'POST',\n  headers: {\n    Authorization: 'Bearer ' + apiKey,\n    'Content-Type': 'application/json',\n  },\n  body: JSON.stringify({ amount: 10000, minutes: 5 }),\n});\n\nconst result = await response.json();\nif (response.status !== 201) {\n  throw new Error(result.error || \`HTTP \${response.status}\`);\n}\nconsole.log(result);` },
]
const fields = [
  ['id', 'ID transaksi.'],
  ['amount', 'Nominal dalam rupiah.'],
  ['payload', 'Isi payload QRIS.'],
  ['created', 'Waktu pembuatan, dalam milidetik Unix.'],
  ['expires', 'Batas waktu, dalam milidetik Unix.'],
  ['status', 'AKTIF, LUNAS, NONAKTIF, atau EXPIRED.'],
] as const

// Halaman ini tidak pernah memegang API key asli, jadi export selalu tersensor
const censored = (text: string) => text.replaceAll('Bearer API_KEY', 'Bearer ********')

function exportDocs() {
  const block = (lang: string, code: string) => '```' + lang + '\n' + censored(code) + '\n```'
  const text = [
    '# Dokumentasi API DaziNotFound',
    `Base URL: ${base}`,
    'Header (semua endpoint kecuali /health):',
    block('', auth),
    'API key disensor. Isi dengan nilai BOT_API_KEY milikmu.',
    '## Endpoint',
    ['| Method | Path | Keterangan |', '|---|---|---|', ...endpoints.map(e => `| ${e.method} | ${e.path} | ${e.description} |`)].join('\n'),
    '## Body POST /bills',
    block('json', body),
    'amount: wajib, 1 sampai 10000000. minutes: 1 sampai 1440, default 5.',
    '## Respons tagihan',
    fields.map(([name, info]) => `- ${name}: ${info}`).join('\n'),
    '## Kode error',
    'Bentuk: `{"error":"pesan"}`',
    errors.map(([code, info]) => `- ${code}: ${info}`).join('\n'),
    '## Contoh',
    ...examples.map(e => `### ${e.label}\n\n${block(e.label === 'curl' ? 'bash' : 'js', e.code)}`),
    '## Catatan',
    'Tidak ada deteksi pembayaran otomatis. Cek mutasi DANA sebelum menandai lunas.',
  ].join('\n\n')
  const url = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/markdown' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'dazinotfound-api.md'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'error'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopyState('done')
    } catch {
      setCopyState('error')
    }
  }

  return <div className="min-w-0 rounded-terminal border border-line bg-void">
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-2 border-b border-line px-3 sm:px-4">
      <span className="flex min-h-8 items-center gap-2 text-sm text-muted"><Terminal size={15} aria-hidden="true" />{label}</span>
      <button type="button" onClick={() => void copy()} aria-label={`Salin ${label}`} className="inline-flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-medium text-signal hover:bg-signal/10">
        {copyState === 'done' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {copyState === 'done' ? 'Tersalin' : 'Salin'}
      </button>
    </div>
    <pre className="p-3 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere text-ink sm:p-4"><code>{code}</code></pre>
    <p role="status" className={copyState === 'error' ? 'px-3 pb-3 text-sm text-[#ff9dbf] sm:px-4' : 'sr-only'}>
      {copyState === 'done' ? `${label} sudah disalin.` : copyState === 'error' ? 'Tidak bisa menyalin otomatis. Pilih dan salin kode secara manual.' : ''}
    </p>
  </div>
}

export default function ApiDocs() {
  const section = 'min-w-0 rounded-terminal border border-line bg-panel p-4 sm:p-6'
  const title = 'text-lg font-bold tracking-tight'
  return <div className="space-y-4 sm:space-y-5">
    <button type="button" onClick={exportDocs} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-signal px-4 text-sm font-bold text-void"><Download size={17} aria-hidden="true" />Export dokumentasi (.md)</button>
    <section aria-labelledby="api-access" className={section}>
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-signal/25 bg-signal/10 text-signal"><KeyRound size={19} aria-hidden="true" /></span>
        <div><h2 id="api-access" className={title}>Koneksi & autentikasi</h2><p className="mt-1 text-sm leading-relaxed text-muted">Kirim header Authorization ke semua endpoint, kecuali <code className="text-ink">GET /health</code>. <code className="text-ink">API_KEY</code> hanya placeholder.</p></div>
      </div>
      <div className="space-y-3">
        <CodeBlock label="Base URL" code={base} />
        <CodeBlock label="Header Authorization" code={auth} />
      </div>
    </section>

    <section aria-labelledby="api-endpoints" className={section}>
      <h2 id="api-endpoints" className={title}>Endpoint</h2>
      <p className="mt-1 text-sm text-muted">Pakai ID transaksi sebagai <code className="text-ink">:id</code>.</p>
      <ul className="mt-4 divide-y divide-line rounded-terminal border border-line bg-void/50">
        {endpoints.map(({ method, path, description }) => <li key={`${method} ${path}`} className="grid items-center gap-2 px-3 py-3 sm:px-4 md:grid-cols-[15rem_minmax(0,1fr)]">
          <div className="flex items-center gap-2.5">
            <span className={`w-12 shrink-0 rounded-md border px-1 py-1 text-center text-xs font-bold ${method === 'GET' ? 'border-signal/25 bg-signal/10 text-signal' : 'border-[#e6bc70]/25 bg-[#e6bc70]/10 text-[#f0cc89]'}`}>{method}</span>
            <code className="text-sm font-semibold wrap-anywhere">{path}</code>
          </div>
          <p className="text-sm leading-relaxed text-muted">{description}</p>
        </li>)}
      </ul>
      <h3 className="mt-5 mb-2 text-sm font-semibold">Body untuk POST /bills</h3>
      <CodeBlock label="JSON request" code={body} />
      <dl className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
        <div><dt className="inline text-ink">amount</dt><dd className="inline"> — wajib, dari 1 sampai 10000000.</dd></div>
        <div><dt className="inline text-ink">minutes</dt><dd className="inline"> — dari 1 sampai 1440; default 5.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="api-examples" className={section}>
      <h2 id="api-examples" className={title}>Contoh buat tagihan</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Contoh di bawah membuat tagihan Rp10.000 dengan masa aktif 5 menit.</p>
      <div className="space-y-3">{examples.map(item => <CodeBlock key={item.label} {...item} />)}</div>
    </section>

    <section aria-labelledby="api-response" className={section}>
      <h2 id="api-response" className={title}>Respons tagihan</h2>
      <dl className="mt-3 divide-y divide-line">
        {fields.map(([name, description]) => <div key={name} className="grid gap-1 py-2.5 text-sm leading-relaxed sm:grid-cols-[7rem_minmax(0,1fr)]">
          <dt><code className="text-signal">{name}</code></dt><dd className="text-muted">{description}</dd>
        </div>)}
      </dl>
    </section>

    <section aria-labelledby="api-errors" className={section}>
      <h2 id="api-errors" className={`${title} mb-3`}>Kode error</h2>
      <CodeBlock label="JSON error" code={'{"error":"pesan"}'} />
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {errors.map(([code, description]) => <div key={code} className="flex items-start gap-3 rounded-[10px] border border-line bg-void/50 p-3 text-sm leading-relaxed">
          <dt className="font-bold text-[#ff8db4]">{code}</dt><dd className="text-muted">{description}</dd>
        </div>)}
      </dl>
    </section>
    <aside className="flex items-start gap-3 rounded-terminal border border-[#e6bc70]/25 bg-[#e6bc70]/8 p-4 text-sm leading-relaxed text-[#f0cc89]">
      <CircleAlert size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p><strong>Pembayaran dikonfirmasi manual.</strong> Tidak ada deteksi pembayaran otomatis. Cek mutasi DANA sebelum menandai lunas.</p>
    </aside>
  </div>
}
