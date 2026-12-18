// Leaked password check without the Pro plan: HaveIBeenPwned range API with k-anonymity.
// Only the first 5 hex chars of the SHA-1 leave the browser; the password never does.
// Mirrors supabase/functions/admin-usuarios/filtradas.ts; keep both in step. Here it only guides the
// user: the reset flow calls Supabase Auth from the browser, so this check can be bypassed.

export const MSG_FILTRADA = 'Esta contraseña aparece en filtraciones de datos conocidas. Elige otra.'

// true when HIBP lists the password; false when it does not, or when HIBP fails
// (fail-open: an outage must not block creating users or changing passwords).
export async function contrasenaFiltrada(password: string, pedir: typeof fetch = fetch): Promise<boolean> {
  const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  try {
    const res = await pedir(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) return false
    const sufijo = hex.slice(5)
    // Padding lines carry count 0 and are not real leaks.
    return (await res.text()).split('\n').some((l) => {
      const [s, n] = l.trim().split(':')
      return s === sufijo && Number(n) > 0
    })
  } catch {
    return false
  }
}
