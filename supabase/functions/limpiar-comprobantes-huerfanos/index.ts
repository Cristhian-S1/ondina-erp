// Deletes expense receipts that no expense points at (security audit #21, OND-7c8).
// Called nightly by pg_cron with the shared x-cron-secret header; no user can call it.
import { createClient } from 'npm:@supabase/supabase-js@2'

const BUCKET = 'comprobantes-gastos'

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET')
  if (!secret || req.headers.get('x-cron-secret') !== secret) {
    return new Response('forbidden', { status: 403 })
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const { data, error } = await db.rpc('comprobantes_huerfanos', { p_horas: 24 })
  if (error) return Response.json({ error: error.message }, { status: 500 })

  const names = (data ?? []).map((row: { name: string }) => row.name)
  let borrados = 0
  for (let i = 0; i < names.length; i += 100) {
    const { data: removed, error: removeError } = await db.storage.from(BUCKET).remove(names.slice(i, i + 100))
    if (removeError) return Response.json({ huerfanos: names.length, borrados, error: removeError.message }, { status: 500 })
    borrados += removed?.length ?? 0
  }
  return Response.json({ huerfanos: names.length, borrados })
})
