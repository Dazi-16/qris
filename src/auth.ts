import { PUBLISHABLE_KEY, SUPABASE_URL } from './config'

let access: { token: string; until: number } | undefined
export const hasSession = () => Boolean(localStorage.getItem('dazi-refresh'))
export function logout() {
  access = undefined
  localStorage.removeItem('dazi-refresh')
  location.reload()
}
async function grant(type: 'password' | 'refresh_token', body: object) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${type}`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await res.json()
  if (!res.ok) throw Object.assign(new Error(result.msg ?? result.error_description ?? 'Login gagal'), { status: res.status })
  localStorage.setItem('dazi-refresh', result.refresh_token)
  access = { token: result.access_token, until: Date.now() + (result.expires_in - 60) * 1000 }
}
export const login = (email: string, password: string) => grant('password', { email, password })
let refreshing: Promise<void> | undefined
export async function token() {
  if (!access || Date.now() > access.until) {
    refreshing ??= grant('refresh_token', { refresh_token: localStorage.getItem('dazi-refresh') })
      .catch(error => { if (error.status === 400 || error.status === 401) logout(); throw error })
      .finally(() => { refreshing = undefined })
    await refreshing
  }
  return access!.token
}
