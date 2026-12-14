# Reparto del Sprint 2 entre 3 trabajadores (archivo temporal)

> Archivo temporal de coordinación, creado el 2026-10-21. No lo commitees; bórralo cuando el reparto esté acordado. El plan completo con opciones por etapa está en [`docs/status/sprint-2/`](docs/status/sprint-2/README.md).

## Criterio del reparto

Cada trabajador tiene **un área de archivos propia**, para que las ramas casi no choquen:

| Trabajador | Área | Carpetas principales | Etapas del plan |
| --- | --- | --- | --- |
| **T1 — Administración y Auth** (@Laoch-11) | Usuarios, catálogo, comisiones, anulaciones | `frontend/src/domains/administracion/` (`Administracion.tsx`, `Auditoria.tsx`), Edge Functions de usuarios | E2, E3, E6 |
| **T2 — Ventas y clientes** (@CRISTIAN-HC27) | Gasto con foto + WhatsApp, historial de clientes, reportes | `frontend/src/domains/ventas/`, `administracion/pages/Reportes.tsx` | E1 (ventas), E4, E7, E9 |
| **T3 — Bodega, plataforma y GPS** (@Cristhian-S1) | Ajustes y mermas de bodega, UX móvil, CI/CD, backups, headers, mapa | `frontend/src/domains/bodega/`, `.github/`, `frontend/vercel.json`, `administracion/pages/Ubicaciones.tsx` | E5, E8, E10 |

## Asignación de issues

### T1 — Administración y Auth

| Orden | Issue | Beads | Historia | Esfuerzo | Nota |
| --- | --- | --- | --- | --- | --- |
| 1 | [#58](https://github.com/Cristhian-S1/ondina-erp/issues/58) | OND-w76.1 | HU-10 usuarios (P1) | 5–7 d | Antes, decidir: invitación o contraseña inicial, y admin de sucursal vs global |
| 2 | [#44](https://github.com/Cristhian-S1/ondina-erp/issues/44) | OND-d40 | Auth: recuperación y sesiones | [sin estimar] | Misma área de Auth que HU-10 |
| 3 | [#65](https://github.com/Cristhian-S1/ondina-erp/issues/65) | OND-w76.8 | HU-17 catálogo | 3–4 d | |
| 4 | [#63](https://github.com/Cristhian-S1/ondina-erp/issues/63) | OND-w76.6 | HU-15 reglas de comisión | 3–4 d | Lo necesita T2 para HU-14 |
| 5 | [#61](https://github.com/Cristhian-S1/ondina-erp/issues/61) | OND-w76.4 | HU-13 anulación con trazabilidad | 3–4 d | Acordar con T2 cómo se anula un gasto |

### T2 — Ventas y clientes

| Orden | Issue | Beads | Historia | Esfuerzo | Nota |
| --- | --- | --- | --- | --- | --- |
| 1 | [#6](https://github.com/Cristhian-S1/ondina-erp/issues/6), [#68](https://github.com/Cristhian-S1/ondina-erp/issues/68) | OND-w76.14, OND-w76.11 | HU-05, HU-06 | decisión | Solo dejar la decisión registrada; no implementar sin aprobación |
| 2 | [#69](https://github.com/Cristhian-S1/ondina-erp/issues/69) + [#99](https://github.com/Cristhian-S1/ondina-erp/issues/99) | OND-w76.12 | HU-07 foto de gasto + WhatsApp | 3–4.5 d | #69 es la decisión; #99 es la implementación |
| 3 | [#59](https://github.com/Cristhian-S1/ondina-erp/issues/59) | OND-w76.2 | HU-11 historial de cliente | ~4 d | |
| 4 | [#60](https://github.com/Cristhian-S1/ondina-erp/issues/60) | OND-w76.3 | HU-12 clientes inactivos | ~2 d | Bloqueada por HU-11 |
| 5 | [#62](https://github.com/Cristhian-S1/ondina-erp/issues/62) | OND-w76.5 | HU-14 reportes | 4–5 d | Al final: necesita HU-15 y HU-13 de T1 |

### T3 — Bodega, plataforma y GPS

| Orden | Issue | Beads | Historia | Esfuerzo | Nota |
| --- | --- | --- | --- | --- | --- |
| 1 | [#41](https://github.com/Cristhian-S1/ondina-erp/issues/41) | OND-5gi.10 | Backup y ensayo de recuperación | [sin estimar] | **Desbloquea las migraciones remotas de todos** |
| 2 | [#66](https://github.com/Cristhian-S1/ondina-erp/issues/66) | OND-w76.9 | HU-26 ajustes de despacho | 3–4 d | |
| 3 | [#67](https://github.com/Cristhian-S1/ondina-erp/issues/67) | OND-w76.10 | HU-29 mermas de bodega | 4–5 d | |
| 4 | [#86](https://github.com/Cristhian-S1/ondina-erp/issues/86) + OND-c07.23, OND-c07.24 | — | UX móvil de bodega | [sin estimar] | Toca `Despachos.tsx` y `Devoluciones.tsx`, igual que HU-26/29 |
| 5 | [#39](https://github.com/Cristhian-S1/ondina-erp/issues/39), [#46](https://github.com/Cristhian-S1/ondina-erp/issues/46), [#54](https://github.com/Cristhian-S1/ondina-erp/issues/54) | OND-get, OND-o5g, OND-5a4 | CI/CD y observabilidad | [sin estimar] | #46 y #54 están `in_progress` en Beads: confirmar quién los tiene antes de tomarlos |
| 6 | [#64](https://github.com/Cristhian-S1/ondina-erp/issues/64) | OND-w76.7 | HU-16 mapa/GPS | 4–5.5 d | Solo si negocio y legal lo aprueban (Ley 21.719, vigente desde 2026-12-01) |

## Reglas de convivencia entre los 3

1. **Ramas:** cada trabajador trabaja en su rama desde `develop` actualizado (`feat/admin-…`, `feat/ventas-…`, `feat/bodega-…`). Hace rebase sobre `develop` antes de abrir PR.
2. **Migraciones:** siempre en archivos **nuevos** con timestamp en `supabase/migrations/`. Nunca se edita una migración existente. Tras cada rebase hay que correr `supabase db reset` y `supabase test db`.
3. **Tipos generados:** `frontend/src/types/database-generated.types.ts` no se fusiona a mano. Se **regenera** desde la base local después del rebase.
4. **Archivos compartidos:** se avisa al grupo antes de tocarlos.
   - `frontend/src/lib/**`, `frontend/src/components/**`, `package.json` y `package-lock.json`.
   - `administracion/index.tsx`: lo administra T1.
   - `administracion/api.ts`: lo crea T1. T2 y T3 añaden sus funciones al final, en una sección marcada (`// --- HU-14 ---`, `// --- HU-16 ---`).
5. **Headers (`frontend/vercel.json`):** solo T3 lo edita. T2 le pide el cambio de CSP de E7 (`img-src` con `blob:` y el host de Supabase).
6. **Dependencias entre trabajadores:**
   - T2 empieza HU-14 después de HU-15 y HU-13 de T1.
   - T1 y T2 acuerdan la regla de anulación de gastos antes de HU-13.
   - Ninguna migración va a la base remota antes de que T3 cierre #41.
7. **Prohibido sin aprobación humana:** `supabase db push`, despliegues, push, PRs, cerrar o comentar issues, crear secretos o cuentas (Meta/WhatsApp, Vercel, Supabase) y añadir dependencias.

---

## Prompts para el agente de cada trabajador

Cada trabajador copia **su** bloque y lo pega como primer mensaje en Claude Code u OpenCode, abierto en la raíz del repositorio.

### Prompt T1 — Administración y Auth

````markdown
## Context (carry forward)
- Repo: Ondina ERP (water distribution, Chile). React/Vite/TypeScript in `frontend/`, Supabase backend in `supabase/`. Read `AGENTS.md` and `CLAUDE.md` first and follow them.
- Plan with options and acceptance criteria per stage: `docs/status/sprint-2/`. Your stages: `e02-user-administration.md`, `e03-catalog-and-commission-rules.md`, `e06-corrections-and-cancellation.md`.
- Facts already verified (do not re-investigate):
  - After the B2 hardening, `perfiles`, `productos`, `tipos_empaque`, `reglas_comision` and `configuracion` have no write grants for `authenticated`, so every admin write needs a new RPC.
  - `perfiles` and the catalog tables are not audited.
  - `auditoria` has no SELECT grant (`supabase/tests/002_security.test.sql:81` asserts it).
  - `public.corregir_devolucion` is the reference RPC pattern: admin + sucursal check, mandatory reason via `ondina.motivo`, idempotency key, row locks.
- Stock movements, cancellation compensation and audit live in the database. NEVER reimplement them in the frontend.
- Two teammates work in parallel. T2 owns `frontend/src/domains/ventas/**` and `administracion/pages/Reportes.tsx`. T3 owns `frontend/src/domains/bodega/**`, `.github/**`, `frontend/vercel.json` and `administracion/pages/Ubicaciones.tsx`.

## Goal
Implement, one at a time and in this order, the issues assigned to me:
1. #58 HU-10 (Beads OND-w76.1).
2. #44 (OND-d40).
3. #65 HU-17 (OND-w76.8).
4. #63 HU-15 (OND-w76.6).
5. #61 HU-13 (OND-w76.4).

Use the recommended option in each stage file unless I choose another.

## Scope — files you MAY write
- `frontend/src/domains/administracion/**` except `pages/Reportes.tsx` and `pages/Ubicaciones.tsx`. You own `administracion/index.tsx` and create `administracion/api.ts`.
- New files in `supabase/migrations/`, plus `supabase/tests/**` and `supabase/functions/**` (the HU-10 user Edge Function).
- `frontend/src/types/database-generated.types.ts`, only by regenerating it from the local database, never by hand.
- Everything else is read-only. Ask me before touching `frontend/src/lib/**`, `frontend/src/components/**` or `supabase/config.toml`.

## Constraints
- Start each issue by running `bd show <id>` and `gh issue view <n>`. Read its stage file. Inspect the relevant code with `graphify query "<question>"` (when `graphify-out/graph.json` exists) before reading files.
- Admin writes go through `security definer` RPCs with `set search_path = ''`, an explicit check of role, sucursal and `activo`, and a mandatory reason. Revoke execute from `public` and `anon`.
- The secret/service key lives ONLY in Edge Function secrets. NEVER in `VITE_*`, `frontend/`, logs or Git.
- Every new rule gets a pgTAP test, including the denied cases (other sucursal, other role, `anon`, last admin).
- Prefer invite over passwords for HU-10, and keep roles in `perfiles`. Do not add custom JWT claims.
- Follow `docs/engineering/frontend.md` (tables become cards below 640 px; es-CL formatting via `src/lib/format.ts`). Zod v4 with `z.input`/`z.output`.
- Only make the changes each issue requires: no extra refactors, features or abstractions.

## Stop and ask me before
- Answering the open decisions in E2: invite only vs. initial password, what a branch admin may do, and the last-admin rule.
- Editing an existing migration, or any remote action (`supabase db push`, function deploy, `supabase secrets set`).
- Adding or upgrading dependencies, or deleting files.
- Push, opening a PR, or closing or commenting on issues.
- Editing a file owned by T2 or T3.
- Running a validation command that fails twice for a reason outside the issue.

## Done (per issue)
- Every acceptance checkbox in the stage file passes, with evidence.
- `supabase db reset` and `supabase test db` pass locally.
- From `frontend/`: `npm run lint`, `npm run build` and `npm run test` pass.
- `grep -rniE "service_role|sb_secret" frontend/src` returns nothing.
- A local commit on my branch `feat/admin-<issue>` (no push).

## Report (in Spanish, after each issue)
✅ What was completed. Changed files. Commands run with their results. Decisions taken. Open questions. Anything T2 or T3 must know (new RPCs, new types).
````

### Prompt T2 — Ventas y clientes

````markdown
## Context (carry forward)
- Repo: Ondina ERP (water distribution, Chile). React/Vite/TypeScript in `frontend/`, Supabase backend in `supabase/`. Read `AGENTS.md` and `CLAUDE.md` first and follow them.
- Plan with options and acceptance criteria per stage: `docs/status/sprint-2/`. Your stages: `e01-preparation-and-decisions.md` (HU-05/HU-06 rows), `e07-gasto-receipt-whatsapp.md`, `e04-customers.md`, `e09-reports-and-closeout.md`.
- Facts already verified (do not re-investigate):
  - **Gastos (HU-07):** `ventas/api.ts` inserts `gastos_extras` with `comprobante_url: null`. `gastos_extras` has no UPDATE policy, so the receipt cannot be attached after insert. No Storage bucket exists. The historical `storage.objects` policies are unsafe and must not be reused.
  - **Headers:** the CSP `img-src 'self' data:` blocks `blob:` previews and signed-URL images.
  - **Views:** `v_historial_cliente`, `v_clientes_inactivos` and the report views are granted only to `service_role`.
  - **WhatsApp limitation:** automatic sending without user action is impossible from the seller's WhatsApp. Web Share and `wa.me` need the user to confirm. Only the Cloud API from a business number can send automatically, and that is out of scope this sprint.
- Stock movements, cancellation compensation and audit live in the database. NEVER reimplement them in the frontend.
- Two teammates work in parallel. T1 owns `frontend/src/domains/administracion/**` except `pages/Reportes.tsx`, and creates `administracion/api.ts`. T3 owns `frontend/src/domains/bodega/**`, `.github/**` and `frontend/vercel.json`.

## Goal
Work, one at a time and in this order, on the items assigned to me:
1. **Decisions only, no code:** HU-05 (#6, OND-w76.14) and HU-06 (#68, OND-w76.11). Draft a decision note with options for me to approve.
2. #69 HU-07 (OND-w76.12) decision, then #99: expense receipt photo plus a "Enviar por WhatsApp" button. #99 holds the acceptance criteria.
   - Store the photo in private Storage: client-generated `gasto_id`, upload to `{sucursal_id}/{vendedor_id}/{gasto_id}.jpg`, then insert the row with the object path.
   - Re-encode the photo on a canvas to JPEG with a max side of ~1600 px, which strips EXIF/GPS.
   - The button calls `navigator.canShare`/`navigator.share({ files })` on the click. Fall back to `wa.me/?text=` with the expense summary only.
3. #59 HU-11 (OND-w76.2).
4. #60 HU-12 (OND-w76.3), only after HU-11 is accepted.
5. #62 HU-14 (OND-w76.5), only after T1 delivers HU-15 and HU-13.

## Scope — files you MAY write
- `frontend/src/domains/ventas/**` and `frontend/src/domains/administracion/pages/Reportes.tsx`.
- Append-only, in a marked section (`// --- HU-14 ---`), at the end of `frontend/src/domains/administracion/api.ts`.
- New files in `supabase/migrations/` and `supabase/tests/**`.
- `frontend/src/types/database-generated.types.ts`, only by regenerating it from the local database.
- NOT `frontend/vercel.json`: write the exact CSP change you need and I will pass it to T3.

## Constraints
- Start each issue by running `bd show <id>` and `gh issue view <n>`. Read its stage file. Inspect the code with `graphify query "<question>"` (when `graphify-out/graph.json` exists) before reading files.
- **Storage:** private bucket, JPEG/PNG only, ≤ 5 MB. Policies on `storage.objects` allow INSERT and SELECT only, scoped by `storage.foldername(name)` to sucursal and seller. No UPDATE or DELETE, because a seller must never modify a registered expense. Admins view receipts with `createSignedUrl` (≤ 300 s). Store the path, never a public URL.
- **Data access:** for HU-11, HU-12 and HU-14 use `security invoker` RPCs. Do not open the views to `authenticated`.
- **Dates:** use America/Santiago for day boundaries.
- **CSV:** export with formula-injection escaping and keep numbers numeric.
- **UI:** the WhatsApp button appears after the expense is saved and tells the user they must confirm the send in WhatsApp.
- **Test data:** use synthetic test images only. NEVER real receipts or supplier data.
- Follow `docs/engineering/frontend.md`. Zod v4 with `z.input`/`z.output`. No new dependency for image compression: use canvas.
- Only make the changes each issue requires.

## Stop and ask me before
- Coding HU-05 or HU-06, or choosing the WhatsApp mode (Web Share vs. Cloud API), the receipt retention or the bucket name.
- Editing an existing migration, or any remote action (`supabase db push`, deploy, secrets, Meta/WhatsApp accounts).
- Adding dependencies or deleting files.
- Push, opening a PR, or closing or commenting on issues.
- Editing a file owned by T1 or T3.
- Starting HU-14 before T1's HU-15 and HU-13 are merged.

## Done (per issue)
- Every acceptance checkbox in the stage file passes, with evidence. For HU-07 that includes a test that the stored JPEG has no EXIF segment, and denial tests for another seller, another sucursal and `anon`.
- `supabase db reset` and `supabase test db` pass locally.
- From `frontend/`: `npm run lint`, `npm run build` and `npm run test` pass.
- HU-07 only: a manual check on Android Chrome and iOS Safari at 375/412 px, recorded in Beads.
- A local commit on my branch `feat/ventas-<issue>` (no push).

## Report (in Spanish, after each issue)
✅ What was completed. Changed files. Commands run with their results. Decisions taken. Open questions. The CSP change for T3, if any.
````

### Prompt T3 — Bodega, plataforma y GPS

````markdown
## Context (carry forward)
- Repo: Ondina ERP (water distribution, Chile). React/Vite/TypeScript in `frontend/`, Supabase backend in `supabase/`. Read `AGENTS.md` and `CLAUDE.md` first and follow them, plus `docs/engineering/{database,deployment,security,observability,backups}.md` as each task needs.
- Plan with options and acceptance criteria per stage: `docs/status/sprint-2/`. Your stages: `e10-platform-carry-over.md`, `e05-bodega-adjustments-and-losses.md`, `e08-map-and-gps.md`.
- Facts already verified (do not re-investigate):
  - **Dispatch window:** the trigger `public.trg_despacho_detalle_insert` enforces the adjustment window, configured by `configuracion.ventana_ajuste_minutos` (default 15; the story requires 10–20).
  - **Losses:** `public.mermas` supports `despacho_id`, a mandatory reason and `anulado`. The triggers `trg_merma_insert` and `trg_merma_anular` own the stock effect.
  - **Bodega frontend:** the pages call the RPCs `crear_despacho`, `registrar_devolucion` and `corregir_devolucion`.
  - **Headers:** `frontend/vercel.json` sends `Permissions-Policy: geolocation=()`, which blocks GPS for the whole site.
  - **Web limit:** a web page cannot track location in the background.
- Stock movements, cancellation compensation and audit live in the database. NEVER reimplement stock arithmetic in the frontend.
- Two teammates work in parallel. T1 owns `frontend/src/domains/administracion/**` (except `Reportes.tsx` and `Ubicaciones.tsx`). T2 owns `frontend/src/domains/ventas/**` and `Reportes.tsx`. T2 will hand you a CSP change for `vercel.json` (`img-src` plus `blob:` and the Supabase host); apply it in its own commit.

## Goal
Work, one at a time and in this order, on the items assigned to me:
1. #41 (Beads OND-5gi.10): backup verification and recovery rehearsal. Prepare the procedure and the evidence template. Provider actions are mine to execute.
2. #66 HU-26 (OND-w76.9): RPC `ajustar_despacho` with an idempotency key, additive only, plus the bodega UI.
3. #67 HU-29 (OND-w76.10): idempotent loss RPC plus a daily reconciliation view and the UI.
4. #86 and Beads OND-c07.23, OND-c07.24: mobile UX residue in bodega.
5. #39 (OND-get), then #46 (OND-o5g) and #54 (OND-5a4). #46 and #54 are `in_progress` in Beads: confirm with me who owns them before touching them.
6. #64 HU-16 (OND-w76.7): only after business and legal approval. Use plain Leaflet with OSM tiles, a configurable tile URL and foreground-only capture.

## Scope — files you MAY write
- `frontend/src/domains/bodega/**`, `frontend/src/domains/administracion/pages/Ubicaciones.tsx`, and append-only in a marked section (`// --- HU-16 ---`) of `administracion/api.ts`.
- New files in `supabase/migrations/` and `supabase/tests/**`.
- `.github/**`, `frontend/vercel.json` (you are its only writer) and `frontend/tests/integration/**`.
- `frontend/src/types/database-generated.types.ts`, only by regenerating it from the local database.
- Ask me before touching `frontend/src/lib/**`, `frontend/src/components/**`, `package.json` or `package-lock.json`.

## Constraints
- Start each issue by running `bd show <id>` and `gh issue view <n>`. Read its stage file. Inspect the code with `graphify query "<question>"` (when `graphify-out/graph.json` exists) before reading files.
- **Database authority:** the adjustment window and stock effects are evaluated only in the database; the UI shows the remaining time as a hint only. Add a check that keeps `ventana_ajuste_minutos` between 10 and 20 if none exists.
- **Bodega RPCs:** reuse the idempotency, lock and reason pattern of `corregir_devolucion`.
- **Mobile checks:** 375, 412×915, 768 and 1280 px, as #86 requires.
- **CI/CD:** no secrets in Git; workflow changes must pass the existing CI. Production deploys, provider settings and secrets are human actions: prepare the steps, do not execute them.
- **GPS:** never log coordinates. Tests use synthetic coordinates. Do not promise background tracking in the UI.
- Only make the changes each issue requires.

## Stop and ask me before
- Any remote action: `supabase db push`, restoring a backup, deploying, changing Vercel, Supabase or GitHub settings, creating secrets.
- Editing an existing migration, adding dependencies or deleting files.
- Push, opening a PR, or closing or commenting on issues.
- Starting HU-16, or changing `Permissions-Policy` (needs the legal/business decision).
- Editing a file owned by T1 or T2.
- Running a validation command that fails twice for a reason outside the issue.

## Done (per issue)
- Every acceptance checkbox in the stage file passes, with evidence. For #41: a dated rehearsal record in Beads (duration and data check).
- `supabase db reset` and `supabase test db` pass locally.
- From `frontend/`: `npm run lint`, `npm run build` and `npm run test` pass.
- For CI changes: the workflow run passes on the branch, after I authorize the push.
- A local commit on my branch `feat/bodega-<issue>` or `chore/ci-<issue>` (no push).

## Report (in Spanish, after each issue)
✅ What was completed. Changed files. Commands run with their results. Decisions taken. Open questions. Anything T1 or T2 must know: header changes, new RPCs, and when #41 is closed, because that unblocks everyone's remote migrations.
````

---

🎯 **Destino:** Claude Code y OpenCode. Los prompts usan secciones Markdown planas (contexto, objetivo, alcance, restricciones, paradas, hecho) y comandos de shell (`bd`, `gh`, `codegraph explore`), que ambos clientes interpretan igual.

> Estos prompts son para agentes con acceso real al sistema. Antes de pegarlos, revisa los límites de alcance, las acciones prohibidas y las condiciones de parada, y confirma que las rutas coinciden con tu copia del repositorio.
