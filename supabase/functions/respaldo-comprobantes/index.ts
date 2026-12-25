// Signs short read-only links to receipt photos for the nightly backup (.github/workflows/backup-db.yml),
// so the job never holds a key that could change or delete files. Only the shared secret can call it.
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const secret = Deno.env.get('RESPALDO_SECRET')
  if (!secret || req.headers.get('x-respaldo-secret') !== secret) return new Response('forbidden', { status: 403 })

  const nombres: unknown = await req.json().catch(() => null)
  if (!Array.isArray(nombres) || nombres.length === 0 || nombres.length > 200 || !nombres.every((n) => typeof n === 'string')) {
    return Response.json({ error: 'invalid names' }, { status: 400 })
  }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const { data, error } = await db.storage.from('comprobantes-gastos').createSignedUrls(nombres, 900)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data.filter((f) => f.signedUrl).map((f) => ({ path: f.path, url: f.signedUrl })))
})
