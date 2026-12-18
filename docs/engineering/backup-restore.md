# Backup and restore (production)

Production (`ondina-erp`, ref `rhivlzwtobhiguzmkiat`) is on the Supabase **Free** plan: it has no downloadable or point-in-time backups, so Ondina keeps its own. Issue #41.

## What is backed up

| Item | Where | Notes |
|---|---|---|
| Roles, schema, data (all schemas, including `auth` users) | `backup-db.yml`, nightly 04:15 Chile | Encrypted artifact, kept 30 days |
| Code, migrations, Edge Functions | Git (`develop`, `main`) | Redeploy from Git |
| Beads | `bd dolt push` remote | |
| Storage files (`comprobantes-gastos`) | **Not backed up** | A DB dump holds object rows, not files. Add an S3-protocol copy before receipts become legal evidence. |
| Vault secrets, Edge Function secrets | **Not restorable** | Vault values are encrypted with a per-project key; recreate them (see `database.md`, Scheduled jobs). |

Targets agreed for now: **RPO 24 h** (one nightly dump) and **RTO 1 h** (new project + restore + redeploy).

## Nightly job

`.github/workflows/backup-db.yml` runs in the `backups` environment (branch `main` only) with secret `SUPABASE_DB_URL`: a **session pooler** URL for the dedicated role `respaldo_lector` (login, `pg_read_all_data`, `BYPASSRLS`, read-only transactions, 3 connections), never `postgres`. That role cannot `SET ROLE postgres`, so the job takes the `pg_dump` script the CLI prints with `--dry-run`, drops the `--role "postgres"` line and runs it with the `postgres:17` image pinned by digest, in a read-only container with all capabilities dropped and `no-new-privileges` (#169). That container sees the database URL and the unencrypted dump, so the image is never pulled by a mutable tag. To update it, run `docker buildx imagetools inspect postgres:17`, replace the digest in `imagen=` in the workflow, and confirm a manual run of the job plus the restore drill below; Dependabot does not track images started with `docker run`. It dumps roles, schema and data, encrypts the tarball with a random AES-256 key, encrypts that key with the RSA-4096 public key in `.github/backup-public-key.pem`, and uploads both files as an artifact. Artifacts are visible to repository collaborators but useless without the private key.

The private key (`ondina-respaldos-llave-privada.pem`) and its passphrase live **outside GitHub** with the project owner. Losing them makes every backup unreadable; leaking them exposes customer data.

To rotate the role password, run `alter role respaldo_lector password '<new>'` as `postgres` and store the new URL with `gh secret set SUPABASE_DB_URL --env backups`.

## Restore

1. Download the artifact (`respaldo-ondina-<run>`) from the workflow run and decrypt:
   ```bash
   openssl pkeyutl -decrypt -inkey ondina-respaldos-llave-privada.pem -pkeyopt rsa_padding_mode:oaep \
     -in ondina-prod-<fecha>.key.enc -out clave.bin            # asks for the passphrase
   openssl enc -d -aes-256-cbc -pbkdf2 -in ondina-prod-<fecha>.tar.gz.enc -pass file:clave.bin | tar -xz
   rm clave.bin
   ```
2. Create a new Supabase project (or a local stack for a drill) and load, in order, `roles.sql`, `schema.sql`, then `data.sql` with triggers off:
   ```bash
   psql "$NEW_DB_URL" -f roles.sql
   psql "$NEW_DB_URL" -f schema.sql
   psql "$NEW_DB_URL" -c "set session_replication_role = replica" -f data.sql
   ```
3. Recreate Vault and Edge Function secrets and deploy `limpiar-comprobantes-huerfanos` (`database.md`, Scheduled jobs).
4. Point Vercel `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (Production) at the new project and redeploy `main`.
5. Check: log in as a seller, open Ventas, and compare row counts with the dump.

## Drill record

- **2026-12-15**: restored the production dump taken that day into an isolated local stack. Load time 2 s. Counts matched production (43 ventas, 72 detalles, 11 gastos, 19 despachos, 102 auditoría, 11 Auth users), with 35 RLS policies, 10 `security_invoker` views and no orphan rows. A seller session saw only their own 36 sales and their own profile.
