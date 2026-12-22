---
paths: ["bd/**", "supabase/**"]
---

# Supabase

Read `docs/engineering/database.md` and the Supabase/Postgres skills. Separate SQL design, migration history and deployed state; confirm the target environment before writes.
Keep RLS/grants, identity/role/sucursal authorization, stock and audit invariants. Run production `supabase db push` only under the gates in `AGENTS.md`: explicit user approval, after the same migration passes on ondina-dev, a production backup and a dry run.
