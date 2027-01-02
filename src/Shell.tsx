import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { hasSession, login, logout } from './auth'
import { API } from './config'
import { serverMode } from './local'

const field = 'w-full rounded-[14px] border border-[#26313F] bg-[#141B24] p-3 text-[#EAF2F8]'

export default function Shell({ children }: { children: ReactNode }) {
  const [logged, setLogged] = useState(!serverMode || hasSession())
  const [error, setError] = useState('')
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
    try {
      await login(String(form.get('email')), String(form.get('password')))
      setLogged(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Login gagal')
    }
  }

  return <>
    {warning && <p role="alert" className="bg-[#FF4D8D] p-3 text-center text-sm text-[#0B0F14]">{warning}</p>}
    {logged ? children : <form onSubmit={submit} className="mx-auto grid max-w-sm gap-3 p-6 pt-24">
      <h1 className="text-2xl font-bold text-[#EAF2F8]">Dazi<span className="text-[#39F5A5]">NotFound</span></h1>
      <input className={field} name="email" type="email" placeholder="Email" required />
      <input className={field} name="password" type="password" placeholder="Password" required />
      <button className="rounded-[14px] bg-[#39F5A5] p-3 font-bold text-[#0B0F14]">Masuk</button>
      {error && <p className="text-sm text-[#FF4D8D]">{error}</p>}
    </form>}
    {serverMode && logged && <button type="button" onClick={logout} className="fixed right-3 top-3 z-50 text-xs text-[#8293A6]">Keluar</button>}
  </>
}
