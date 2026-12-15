# bd/ — historical design (do not run)

These SQL files are the original design of the schema, RLS policies, triggers and views. They are kept for reference only.

The schema in use is the migration chain in `supabase/migrations/` (baseline snapshot plus forward-only deltas), and production has all of it applied. The files here predate that chain's security hardening: running any of them, as their old headers suggest, would recreate views without `security_invoker` and policies without the sucursal scope.

Each `.sql` file starts with a block that raises an exception, so pasting one into the Supabase SQL Editor stops before it changes anything. Make schema changes as new migrations; see `docs/engineering/database.md`.
