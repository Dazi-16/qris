import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { hasSession, login } from './auth'
import { API } from './config'
import { serverMode } from './local'

const field = 'min-h-12 w-full rounded-[14px] border border-line bg-void px-3 text-ink'

export default function Shell({ children }: { children: ReactNode }) {
  const [logged, setLogged] = useState(!serverMode || hasSession())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const [warning, setWarning] = useState('')

  useEffect(() => {
    if (!serverMode) return
    const ping = () => fetch(`${API}/health`).then(async res => {
      if (!res.ok) throw new Error()
      const idle = Date.now() - Date.parse((await res.json()).lastPing)
      setWarning(idle > 2 * 86_400_000 ? 'Keep-alive mati lebih dari 2 hari. Cek bot atau GitHub Actions, kalau tidak Supabase bisa ke-pause.' : '')
    }).catch(() => setWarning('Server tidak merespons. Cek internet, atau Resume project di dashboard Supabase.'))
    void ping()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await login(String(form.get('email')), String(form.get('password')))
      setLogged(true)
    } catch (reason) {
      const text = reason instanceof Error ? reason.message : ''
      setError(/invalid login/i.test(text) ? 'Email atau password salah' : 'Gagal masuk. Cek koneksi lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    {warning && <p role="alert" className="bg-[#FF4D8D] p-3 text-center text-sm text-[#0B0F14]">{warning}</p>}
    {logged ? children : <main className="grid min-h-dvh place-items-center bg-void p-5">
      <form onSubmit={submit} className="grid w-full max-w-sm gap-4 rounded-[14px] border border-line bg-panel p-6">
        <div className="text-center">
          <p aria-hidden="true" className="text-7xl font-bold text-danger" style={{ animation: 'glitch 3s infinite' }}>404</p>
          <h1 className="text-2xl font-bold text-ink">Dazi<span className="text-signal">NotFound</span></h1>
          <p className="mt-1 text-sm text-muted">Akses khusus pemilik</p>
        </div>
        <label className="grid gap-1 text-sm text-muted">Email
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="grid gap-1 text-sm text-muted">Password
          <span className="relative">
            <input className={`${field} pr-12`} name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" required />
            <button type="button" aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setVisible(!visible)} className="absolute right-0 top-0 grid h-12 w-12 place-items-center">
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        <button disabled={busy} className="min-h-12 rounded-[14px] bg-signal font-bold text-void disabled:opacity-60">{busy ? 'Memeriksa…' : 'Masuk'}</button>
        {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
      </form>
    </main>}
  </>
}
