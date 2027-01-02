import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, Shield, Terminal } from 'lucide-react'

type LoginProps = {
  onSubmit: (email: string, password: string) => Promise<void>
  error: string
  busy: boolean
}

const brackets = [
  '-top-px -left-px rounded-tl-[14px] border-t border-l',
  '-top-px -right-px rounded-tr-[14px] border-t border-r',
  '-bottom-px -left-px rounded-bl-[14px] border-b border-l',
  '-right-px -bottom-px rounded-br-[14px] border-r border-b',
]
const field = 'flex min-h-12 items-center gap-3 rounded-[10px] border border-line bg-void/80 px-3 text-muted transition-[border-color,box-shadow] focus-within:border-signal/75 focus-within:shadow-[0_0_0_2px_#39f5a531,0_0_22px_#39f5a51a] focus-within:text-signal'
const input = 'min-h-12 w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus-visible:outline-none disabled:cursor-not-allowed'

function TerminalArtwork() {
  return <div aria-hidden="true" className="relative isolate flex min-h-[144px] min-w-0 flex-col items-center justify-center overflow-hidden rounded-terminal border border-line bg-[#0d171d]/55 px-3 py-5 md:min-h-[400px] md:px-6 md:py-10">
    <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,#39f5a521,transparent_62%),repeating-linear-gradient(0deg,#39f5a512_0px,#39f5a512_1px,transparent_1px,transparent_5px)] [mask-image:radial-gradient(ellipse_at_center,black_36%,transparent_80%)]" />
    <div className="absolute inset-2 -z-10 rounded-[10px] border border-dashed border-signal/17 md:inset-4" />
    <div className="absolute top-3 left-4 text-xs tracking-wide text-signal md:top-6 md:left-7">SYS / 04</div>
    <div className="absolute top-3 right-4 flex gap-1 md:top-6 md:right-7">{[0, 1, 2, 3, 4, 5, 6].map((mark) => <span key={mark} className={`h-3 w-0.5 ${mark === 2 || mark === 5 ? 'bg-danger/60' : 'bg-signal/40'}`} />)}</div>
    <div className="absolute bottom-4 left-7 hidden font-semibold text-signal/70 md:block">+</div>
    <div className="absolute right-4 bottom-3 text-xs tracking-wide text-muted md:right-7 md:bottom-6">[ AUTH ]</div>
    <div className="relative isolate pr-[.09em] pl-[.01em] text-[clamp(4rem,19vw,7rem)] leading-[.85] font-bold tracking-[-.11em] text-ink md:text-[clamp(6rem,14vw,13rem)]">
      <span className="absolute inset-0 -z-10 translate-x-1 translate-y-0.5 text-signal/70 [clip-path:inset(9%_0_23%)] motion-safe:animate-[login-glitch-green_5.8s_infinite]">404</span>
      <span className="absolute inset-0 -z-10 -translate-x-1 text-danger/90 [clip-path:inset(43%_0_27%)] motion-safe:animate-[login-glitch-pink_5.8s_infinite]">404</span>
      <span className="bg-linear-to-b from-ink via-[#d0f3e8] to-[#8fbab1] bg-clip-text text-transparent [filter:drop-shadow(0_0_24px_#39f5a532)]">404</span>
    </div>
    <p className="mt-3 text-xs font-semibold tracking-[.24em] text-signal md:mt-5 md:text-sm">// NOT FOUND</p>
    <div className="mt-6 hidden w-[72%] items-center gap-3 md:flex">
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-signal/45" /><span className="size-1.5 rotate-45 border border-signal/70" /><span className="h-px flex-1 bg-linear-to-l from-transparent to-signal/45" />
    </div>
  </div>
}

export default function Login({ onSubmit, error, busy }: LoginProps) {
  const uid = useId()
  const [visible, setVisible] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    void onSubmit(String(fields.get('email') ?? '').trim(), String(fields.get('password') ?? '')).catch(() => {
      // The parent owns the submission error and supplies it through the error prop.
    })
  }

  return <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-void text-ink">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(#26313f70_1px,transparent_1px),linear-gradient(90deg,#26313f70_1px,transparent_1px)] bg-size-[34px_34px] [mask-image:radial-gradient(ellipse_at_center,black_52%,transparent_95%)]" />
      <div className="absolute -top-32 -left-28 size-[440px] rounded-full bg-[#1f9369]/25 blur-[105px]" />
      <div className="absolute -right-24 -bottom-38 size-[420px] rounded-full bg-[#bb316e]/23 blur-[105px]" />
      <div className="absolute inset-0 bg-[radial-gradient(#8293a64a_1px,transparent_1px)] bg-size-[8px_8px] [mask-image:radial-gradient(ellipse_at_bottom_right,black,transparent_44%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0px,transparent_4px,#0003_5px)]" />
    </div>
    <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-2 border-b border-line/80 px-4 py-3 sm:px-6 md:py-5 xl:px-10">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-[9px] border border-signal/35 bg-signal/10 text-signal sm:size-10"><Terminal size={20} aria-hidden="true" /></span>
        <p className="text-[clamp(.875rem,4vw,1.25rem)] font-bold tracking-[-.055em]">Dazi<span className="text-signal">NotFound</span><span aria-hidden="true" className="ml-1 inline-block h-[.8em] w-[.38em] translate-y-px bg-signal align-baseline motion-safe:animate-[login-cursor_1.2s_steps(1,end)_infinite]" /></p>
      </div>
      <span className="hidden items-center gap-2 rounded-full border border-signal/25 bg-void/80 px-3 py-1.5 text-xs font-medium tracking-wide text-signal min-[365px]:flex">
        <span className="size-1.5 rounded-full bg-signal shadow-[0_0_10px_#39f5a5]" aria-hidden="true" /> KONSOL PEMILIK
      </span>
    </header>

    <main className="mx-auto grid w-full max-w-[1120px] flex-1 content-center items-center gap-4 px-4 py-4 sm:px-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-8 md:py-10 xl:gap-14 xl:px-8">
      <TerminalArtwork />
      <section aria-labelledby={`${uid}-title`} className="relative min-w-0 rounded-terminal border border-signal/40 bg-panel shadow-[0_0_32px_#39f5a51a,0_20px_65px_#0006]">
        {brackets.map(position => <span key={position} aria-hidden="true" className={`pointer-events-none absolute z-10 size-4 border-signal ${position}`} />)}
        <div className="relative flex min-h-11 items-center justify-center rounded-t-terminal border-b border-line bg-[#10161e] px-4">
          <span aria-hidden="true" className="absolute left-4 flex gap-1.5">
            {['bg-danger', 'bg-[#e6bc70]', 'bg-signal'].map(color => <span key={color} className={`size-2 rounded-full ${color}`} />)}
          </span>
          <span className="text-sm text-muted">auth.sh</span>
          <LockKeyhole className="absolute right-4 text-muted" size={15} aria-hidden="true" />
        </div>
        <div className="p-4 sm:p-6 md:p-7">
          <p className="flex items-center gap-2 text-sm text-signal"><Shield size={16} aria-hidden="true" /> Akses khusus pemilik</p>
          <h1 id={`${uid}-title`} className="mt-1.5 text-[clamp(1.45rem,5vw,2rem)] leading-tight font-bold tracking-[-.065em]">Masuk ke kasir</h1>
          <div className="mt-3 space-y-0.5 rounded-[10px] border border-line bg-void/70 px-3 py-2.5 text-sm leading-relaxed sm:mt-4">
            <p className="text-signal"><span className="inline-block motion-safe:animate-[login-type_1.05s_steps(22,end)_both]">$ access --owner-only</span></p>
            <p className="text-muted motion-safe:animate-[login-reveal_1.12s_step-end_both]">menunggu kredensial...</p>
          </div>
          <form onSubmit={submit} aria-busy={busy} className="mt-3 space-y-3 sm:mt-4 sm:space-y-4">
            <div>
              <label htmlFor={`${uid}-email`} className="mb-1.5 block text-sm font-medium">Email</label>
              <div className={field}>
                <Mail size={17} className="shrink-0" aria-hidden="true" />
                <input className={input} id={`${uid}-email`} name="email" type="email" autoComplete="email" placeholder="nama@contoh.id" required disabled={busy} />
              </div>
            </div>
            <div>
              <label htmlFor={`${uid}-password`} className="mb-1.5 block text-sm font-medium">Password</label>
              <div className={`${field} pr-0.5`}>
                <LockKeyhole size={17} className="shrink-0" aria-hidden="true" />
                <input className={input} id={`${uid}-password`} name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Masukkan password" required disabled={busy} />
                <button type="button" aria-controls={`${uid}-password`} aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setVisible(value => !value)}
                  className="grid size-12 shrink-0 place-items-center rounded-lg text-muted outline-offset-[-4px] hover:bg-signal/10 hover:text-signal">
                  {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-signal px-3 py-2 text-sm font-bold text-void transition-colors hover:bg-[#72ffc1] disabled:cursor-wait disabled:bg-[#80cfae]">
              {busy ? <><LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden="true" /> Memeriksa…</> : <>Masuk <ArrowRight size={18} aria-hidden="true" /></>}
            </button>
            {error && <p role="alert" className="rounded-[10px] border border-danger/35 bg-danger/10 px-3 py-2.5 text-sm leading-relaxed wrap-anywhere text-[#ff9dbf]"><strong className="text-[#ff82ad]">ERROR:</strong> {error}</p>}
          </form>
        </div>
      </section>
    </main>
    <footer className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 border-t border-line/80 px-4 py-3 text-xs tracking-wide text-muted sm:px-6 md:py-4 xl:px-10">
      <span><span className="text-signal">//</span> DAZI TERMINAL</span>
      <span className="flex items-center gap-2"><span aria-hidden="true" className="h-px w-4 bg-danger/75" /> 01 / AUTH</span>
    </footer>
  </div>
}
