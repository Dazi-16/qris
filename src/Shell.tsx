import { useEffect, useState, type ReactNode } from 'react'
import { hasSession, login } from './auth'
import { API } from './config'
import Login from './Login'
import { serverMode } from './local'

export default function Shell({ children }: { children: ReactNode }) {
  const [logged, setLogged] = useState(!serverMode || hasSession())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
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

  async function submit(email: string, password: string) {
    setBusy(true)
    setError('')
    try {
      await login(email, password)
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
    {logged ? children : <Login onSubmit={submit} error={error} busy={busy} />}
  </>
}
