// #171: CORS limited to the origins in ALLOWED_ORIGINS (comma-separated, set per project).
// An entry may hold one '*' standing for a run of [a-z0-9-] inside a single DNS label,
// e.g. https://ondina-*-<team>.vercel.app for Vercel previews. Unset or empty allows no origin.
const base = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}

const aPatron = (entrada: string) =>
  new RegExp('^' + entrada.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')).join('[a-z0-9-]+') + '$')

export function origenPermitido(origen: string | null, lista: string | undefined): boolean {
  if (!origen || !lista) return false
  return lista.split(',').map((e) => e.trim()).filter(Boolean)
    .some((e) => (e.split('*').length <= 2) && aPatron(e).test(origen))
}

export function cabecerasCors(origen: string | null, lista: string | undefined): Record<string, string> {
  return origenPermitido(origen, lista) ? { ...base, 'Access-Control-Allow-Origin': origen! } : { ...base }
}
