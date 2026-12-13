# T3 — Respuestas y plan de cierre (2026-11-05)

Documento de trabajo para decidir los pendientes de T3. Fecha de verificación: 2026-11-05. No se ejecutó ningún cambio: todo lo marcado como "lo hago yo" espera tu visto bueno.

Leyenda: **[Yo]** lo puedo hacer en `feature/T3` sin tocar `develop` ni proveedores · **[Tú]** requiere tu cuenta de dueño (GitHub, Vercel, Supabase) o una decisión de negocio · **[Equipo]** afecta a T1/T2, avisar antes.

---

## 1. Respuestas a tus dudas

### 1.1 OND-w76.10.1 (P3) — seguimiento menor de HU-29

Son dos hallazgos no bloqueantes de la última revisión de seguridad:

1. **Falta un test (LOW).** El trigger que valida devoluciones (`a_validar_devolucion_mermas_hu29`) exige rol bodega o administrador. Si alguien borrara esa condición, ningún test fallaría. Solución: un caso pgTAP con un vendedor y uno de producción que intenten insertar una devolución y deban recibir `42501`.
2. **Caracteres invisibles (INFO).** `private.motivo_merma_vacio` ya rechaza espacios, U+00A0, U+200B, U+2060 y U+FEFF. No cubre U+200C (ZWNJ), U+200D (ZWJ), U+00AD (guion suave), U+3164 (relleno hangul) ni U+2800 (braille vacío). Un motivo formado solo por esos caracteres se vería vacío.

**Propuesta [Yo]:** una migración nueva (no editar las ya publicadas en `origin/feature/T3`) que reemplace la función con la lista ampliada, más los tests de ambos puntos. Requiere Docker para `supabase test db`. Unos 30–45 minutos. Al terminar cierro OND-w76.10.1 en Beads.

### 1.2 #39 — Despliegue unificado (OND-get)

**Hecho en `feature/T3`:** recibos de publicación (paso 1) y la regla de que ningún publicador despliega sin que el CI y el chequeo de seguridad del mismo commit estén en verde (paso 2). El paso 3, promover el artefacto ya probado en lugar de recompilar, quedó diferido con la decisión documentada en `docs/engineering/deployment.md`.

**Lo que falta es tuyo [Tú]**, y no requiere código:

1. **Checks obligatorios.** Hoy `main` y `develop` exigen solo "Lint + typecheck + build + test" y "Validar migraciones Supabase". Faltan "Secret scan + self-test" y "Dependency review (runtime high)". **[Equipo]**: afecta los PR de T1 y T2. Ambos checks ya corren en sus PR, así que no los bloquea salvo que fallen. Por web: Settings → Branches → regla de `develop` (y de `main`) → *Require status checks* → agregar los dos. Por terminal:
   ```bash
   for b in develop main; do
     gh api -X POST repos/Cristhian-S1/ondina-erp/branches/$b/protection/required_status_checks/contexts \
       -f 'contexts[]=Secret scan + self-test' -f 'contexts[]=Dependency review (runtime high)'
   done
   ```
2. **Bypass de administradores.** Hoy `enforce_admins=false` y el environment `production` permite que quien lanza el despliegue lo apruebe. Decide si lo aceptas, porque son tres personas y exigir revisor ajeno puede trabar. Mi recomendación: activar `enforce_admins` en `main` y dejarlo así en `develop`.
3. **Vercel.** Revisa en el proyecto que *Root Directory* sea `frontend` y que el despliegue automático por Git esté apagado. `frontend/vercel.json` ya lo apaga, así que es solo confirmarlo.
4. **Ensayo.** Después del merge, lanza un despliegue a preview desde Actions sobre un commit verde y luego un rollback manual. Yo te preparo el paso a paso y registro la evidencia.
5. **Decisión del paso 3.** Te recomiendo cerrar #39 aceptando "recompilar el SHA exacto verificado" como suficiente para un equipo de tres. La promoción de artefactos quedaría en un issue P3 aparte.

### 1.3 #41 — Backups

**Dato clave:** la organización Ondina de Supabase está en plan **Free**, verificado hoy. Free no tiene backups automáticos ni PITR. Todo respaldo es un `pg_dump` manual.

| Criterio | Estado | Quién |
| --- | --- | --- |
| 41.1 Qué se respalda | Cumplido (`docs/engineering/backups.md`) | — |
| 41.2 Restauración aislada con flujos críticos | Hay restauraciones del 13 y 14-10 con conteos, pero falta probar RLS y flujos sobre lo restaurado | [Yo] + [Tú] |
| 41.3 RPO/RTO medidos | No hay tiempos medidos ni metas ratificadas | [Tú] decide, [Yo] mido |
| 41.4 Custodia cifrada fuera del sitio | Sin custodio, sin destino cifrado | [Tú] |
| 41.5 Runbook que otra persona pueda seguir | Falta recuperar código y Beads, y una plantilla de evidencia | [Yo] escribe, [Equipo] ensaya |

**Cómo cerrarla:**

1. **Decide [Tú]:**
   - RPO ≤ 24 h con respaldo manual diario en días hábiles, o semanal si el volumen es bajo.
   - RTO ≤ 4 h.
   - Un custodio y un suplente, por ejemplo tú y alguien de T1 o T2.
   - Destino cifrado: un archivo cifrado con `age` o `gpg` subido a una carpeta privada de Google Drive sirve y no cuesta nada.
2. **Sesión de respaldo y ensayo, combinada con el `db push`** (ver 2.3):
   - **[Tú]** ejecutas los tres dumps del proyecto remoto con tu sesión de Supabase CLI, porque necesitan la contraseña de la base:
     ```bash
     supabase db dump --linked -f roles.sql --role-only
     supabase db dump --linked -f schema.sql
     supabase db dump --linked -f data.sql --data-only --use-copy
     ```
   - **[Yo]** restauro en el Supabase local aislado, tomando la hora de inicio y fin, y corro conteos, pgTAP y un recorrido de RLS y stock sobre la copia. Así queda medido el RTO real.
   - **[Tú]** cifras y subes los dumps al destino elegido. Los dumps no se commitean nunca.
3. **[Yo]** extiendo el runbook con la recuperación del código (refs y lockfiles), un export y restauración de Beads, contactos y una plantilla de evidencia.
4. **[Equipo]** Una segunda persona ensaya el runbook. Después cierras.

Si más adelante contratan Pro (USD 25 al mes más uso), se activan los backups gestionados y la protección de contraseñas de 2.4. El runbook ya tiene esa sección.

### 1.4 #46 — Cadena de CI (OND-o5g)

Lo del repositorio está completo: escaneo de secretos con autoprueba, revisión de dependencias, actions fijadas por SHA, permisos mínimos y Dependabot. **Lo que falta [Tú]:**

1. **Los mismos dos checks obligatorios de 1.2.** Una sola acción cierra ambas cosas.
2. **Mover los secretos de Vercel al ámbito correcto.** Hoy `VERCEL_TOKEN`, `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID` son secretos del repositorio, visibles para cualquier workflow. Hay que crearlos como secretos de los environments `development` y `production` (Settings → Environments → cada uno → *Add secret*), probar un despliegue y recién entonces borrar los del repositorio. Lo ideal es generar un token nuevo, limitado al equipo o proyecto, al crearlos.
3. **Criterio 46.5** ("revocar una credencial expuesta real"): no se puede demostrar sin un incidente real, y no hay que fabricarlo. Ciérralo con la nota "procedimiento documentado en `docs/engineering/security.md`; no hubo exposición real".

### 1.5 #54 — Observabilidad (OND-5a4)

No es solo dar el visto bueno. El código está hecho y en `main`: correlación de errores con versión, entorno y operación, eventos sin datos personales y un monitor programado (`health.yml`). Pero **varios criterios piden cosas que solo tú puedes configurar**, y además **encontré un problema activo**:

- **El monitor falla desde el 29-10.** Hay 29 ejecuciones fallidas seguidas con "Supabase Auth HTTP 000", y el incidente #103 está abierto con 28 comentarios automáticos. Desde aquí el mismo endpoint responde 200 en 0,4 s, y las variables `SUPABASE_URL` y `SUPABASE_ANON_KEY` están bien. HTTP 000 significa que la conexión falla desde los runners de GitHub, no que la app esté caída. **[Yo]** puedo diagnosticarlo: agregar el código de error de `curl`, reintentos y forzar IPv4. Además el workflow comenta en cada fallo, lo que genera ruido; conviene limitarlo a un comentario por día.
- **[Tú] Identidad de monitoreo.** Faltan los secretos `MONITOR_EMAIL` y `MONITOR_PASSWORD`. Ningún rol de la app es de solo lectura. Recomiendo un usuario dedicado con rol vendedor en una sucursal ficticia "Monitoreo", sin stock: si la clave se filtra, no puede mover mercadería real. La alternativa es un rol `monitor` nuevo en la base, que es más trabajo.
- **[Tú] Responsable y canal.** Define quién recibe las alertas: las notificaciones de GitHub de issues con etiqueta `incidente` las reciben quienes hacen watch del repo. Define también un suplente y el horario de respuesta.
- **[Tú] Ensayo controlado.** Con tu autorización se fuerza un fallo, alguien confirma que le llegó el aviso (hora, run, issue) y luego se verifica la recuperación.

### 1.6 #64 — HU-16 GPS y la Ley 21.719

No soy abogado: esto resume la ley y la doctrina publicada para que el negocio decida con información. Antes de capturar datos reales conviene que alguien con formación legal lo revise.

**Lo que dice la ley (vigente desde el 2026-12-01):**

- **Art. 16 sexies.** La geolocalización se puede tratar con las bases normales de los arts. 12 y 13. Hay que informar al trabajador de forma *clara, suficiente y oportuna*:
  - qué datos de ubicación se toman;
  - para qué;
  - por cuánto tiempo;
  - si se comparten con terceros.
- **Base de licitud.** La doctrina (Viollier y Contreras, UANDES 2026; Dirección del Trabajo) desaconseja el **consentimiento**, porque el trabajador puede retirarlo. Recomienda la **ejecución del contrato** (art. 13 c), con una condición: si el dato se usa para otra cosa, como evaluar desempeño, esa base deja de valer. El **interés legítimo** (art. 13 d) es posible, pero exige una prueba de necesidad y proporcionalidad.
- **Art. 14 ter.** Hay que publicar una **política de tratamiento de datos** con:
  - el responsable y su contacto;
  - qué datos se tratan y para qué;
  - la base de licitud;
  - el plazo de conservación;
  - las medidas de seguridad;
  - los derechos de acceso, rectificación, supresión, oposición y portabilidad.
- **Art. 15 ter.** Exige una **evaluación de impacto** cuando hay alto riesgo. El monitoreo de trabajadores es un caso típico: conviene hacer una breve y archivarla.
- **Lado laboral.** La DT acepta GPS para vendedores en terreno si no se vuelve vigilancia y queda en el **Reglamento Interno** (ORD 148/2022). Rechazó seguir rutas de un trabajador exento de jornada por el art. 22 (ORD 1547/2017). La doctrina recomienda además un **anexo de contrato** donde el trabajador declare que fue informado.

**Lo que me falta para implementarla (decisiones de negocio):**

1. **Finalidad exacta.** Por ejemplo, "coordinar reparto y seguridad del vendedor durante la jornada". No sirve "controlar desempeño".
2. **Solo el último punto, o historial.** Recomiendo solo el último punto: es lo mínimo necesario.
3. **Horario y frecuencia.** Solo en jornada y con la app abierta. El navegador no permite seguimiento en segundo plano.
4. **Plazo de conservación.** Por ejemplo, borrar a los 30 días, o sobrescribir si es solo el último punto.
5. **Quién ve.** Administradores de la sucursal.
6. **Contrato de los vendedores.** Si alguno está exento por el art. 22, no se le puede seguir.
7. **Quién redacta y firma** el aviso, la política, el anexo y la actualización del Reglamento Interno.

Con eso implemento según E8, opción A (Leaflet y OpenStreetMap, sin costo), en unos 4 a 5,5 días:

- captura visible solo en jornada;
- pantalla útil si se niega el permiso;
- RLS solo para administradores, con pgTAP;
- borrado programado;
- cambio de `Permissions-Policy` y CSP;
- coordenadas sintéticas en los tests y nunca en logs.

**Hoy no hay riesgo legal:** la pantalla es un placeholder, `Permissions-Policy: geolocation=()` bloquea la geolocalización y no se captura nada. Si el negocio no lo necesita, lo correcto es **cerrar #64 por decisión**, sin declararla implementada.

### 1.7 Protección contra contraseñas filtradas

**No se puede activar en el plan actual.** La documentación oficial dice: *"Leaked password protection is available on the Pro Plan and above"*, y la organización está en Free. Tampoco la activaría yo sin tu autorización: es un ajuste del proveedor.

Alternativa gratuita **[Tú]**, con T1 como dueño del login:

- En Dashboard → Authentication → Sign In / Providers → Email, sube la longitud mínima de contraseña a 10–12 caracteres.
- En el mismo lugar, exige dígitos, minúsculas, mayúsculas y símbolos.

Los usuarios existentes siguen entrando, pero Supabase les avisa que su contraseña es débil y la cambiarán al renovarla. Si contratan Pro, se activa la protección en el mismo panel.

### 1.8 PRs de Dependabot — orden

| Orden | PR | Qué cambia | Estado |
| --- | --- | --- | --- |
| 1 | **#104** → `develop` | `supabase/setup-cli` 3.0.1 → 3.1.0, una línea de `ci.yml` | Checks en verde, listo para merge |
| 2 | **#105** → `develop` | 13 actualizaciones menores (supabase-js 2.118, React 19.3.1, Vite 8.3.5, Vitest 5.0.5, ESLint…) | Checks en verde, listo para merge |
| 3 | PR `feature/T3` → `develop` | ver 2.1 | No toca `package.json` ni el lockfile. En `ci.yml` cambia otras líneas, así que no debería haber conflicto |
| 4 | **#102** (undici) | apunta a **`main`** | No lo aceptes ahí |

- **Por qué #102 no va a `main`:** es una actualización de seguridad, y Dependabot siempre las dirige a la rama por defecto, ignorando `target-branch: develop`. Hacer merge directo a `main` salta tu flujo `develop` → `main`.
- **Qué hacer con #102:** ciérralo, y yo hago el mismo cambio (solo el lockfile, `undici` 8.11.2 → 8.12.3) en `feature/T3`. Así entra con el PR de T3. Es una dependencia de desarrollo y no afecta producción.
- **[Equipo]:** #104 y #105 tocan `develop`. Avisa a T1 y T2 que tendrán que actualizar su rama.

### 1.9 ¿OND-o5g y OND-5a4 son las issues #46 y #54?

**Sí.** Beads es el registro local del proyecto y cada tarea guarda su issue de GitHub en el campo `External`:

| Beads | GitHub | Estado Beads |
| --- | --- | --- |
| OND-get | #39 | in_progress |
| OND-uxi / OND-5gi.10 | #41 | uxi diferida por costo (14-10); 5gi.10 es la compuerta G1 del 13-10 |
| OND-o5g | #46 | in_progress, sin asignado |
| OND-5a4 | #54 | in_progress, sin asignado |
| OND-w76.7 | #64 | — |

Al cerrar el issue en GitHub se cierra también la tarea en Beads. **[Yo]** les pongo asignado `Cristhian-S1` si quieres.

---

## 2. Tus seis puntos

### 2.1 Abrir PR `feature/T3` → `develop` [Yo, con tu OK]

- `feature/T3` va 31 commits por delante y 0 por detrás de `develop`. Las puertas locales están en verde: lint, build y 1041 tests.
- Antes de abrirlo hago una revisión final con `/review-pr`.
- La descripción incluirá lo que cierra (#66, #67, parte de #39 y #86), las migraciones nuevas, la evidencia y lo que **no** hace: no aplica migraciones remotas.
- **[Equipo]**: conviene que T1 o T2 lo revise.

### 2.2 #41

Ver 1.3. Lo único que bloquea es tu decisión sobre RPO/RTO, el custodio y el destino. El ensayo se combina con 2.3.

### 2.3 `db push` de las 5 migraciones

Las migraciones pendientes en el remoto son:

- `20261025163734_r1_14_vendedores_historial`
- `20261025164905_hu26_ajustar_despacho`
- `20261025175810_hu26_ventana_ajuste`
- `20261025180901_hu29_mermas_bodega`
- `20261025223257_hu29_mermas_hardening`

Las puertas (`supabase/reconciliation.md`, "Later authorized production application") y quién hace cada una:

1. Merge del PR a `develop`, para que las migraciones queden en una rama revisada. **[Tú]**
2. Ventana sin escrituras, avisando a los usuarios, y respaldo completo: los tres dumps de 1.3. **[Tú]**
3. Restaurar ese respaldo en local, aplicar las 5 migraciones encima y verificar conteos, saldos, permisos y RLS. Esto es también el ensayo cronometrado de #41. **[Yo]**
4. En tu terminal, desde un checkout limpio del commit revisado. Ya no hace falta `repair`, porque se hizo el 13-10:
   ```bash
   supabase migration list --linked      # deben faltar exactamente esas 5
   supabase db push --linked --dry-run   # nunca --include-all ni --include-seed
   supabase db push --linked
   ```
5. Verificación con el MCP de Supabase: historial de migraciones, advisors, conteos y lectura desde la app. **[Yo]**

Si prefieres que yo ejecute los comandos de la CLI, dímelo explícitamente: usarían tu sesión de Supabase.

### 2.4 Ajustes de GitHub, Vercel y Supabase Auth

Resumen de 1.2, 1.4, 1.5 y 1.7, en orden:

1. Agregar los dos checks obligatorios. **[Tú]**
2. Decidir el bypass de administradores. **[Tú]**
3. Mover los secretos de Vercel a los environments. **[Tú]**
4. Crear el usuario de monitoreo y sus secretos `MONITOR_*`, y elegir responsable y canal. **[Tú]**
5. Endurecer la política de contraseñas, ya que la protección contra filtradas exige Pro. **[Tú]**
6. Arreglar el monitor HTTP 000. **[Yo]**

### 2.5 Cerrar #86

Después del merge, la cierro con un comentario que enlace los commits. Va con tu OK, según la regla de no cerrar sin merge en `develop`.

### 2.6 HU-16

Ver 1.6. Necesito las 7 decisiones o "descartar HU-16". La fecha límite práctica es antes del 2026-12-01 si se va a capturar algo.

---

## 3. Skills, worktrees y Graphify

### 3.1 Ajustes de skills [Yo, en `feature/T3`]

1. **`docs/orchestration/{README,roles,handoffs,setup}.md`:** cambiar "worktrees desde `origin/develop`" e "integrar a `develop`" por "la rama de integración del track (T3: `feature/T3`); `develop` solo por PR".
2. **Sincronizar `.agents/skills/orchestration` y `orca-cli`** con las versiones de usuario, que son más nuevas.
3. **`docs/skills.md`:** actualizar la referencia y la fecha.
4. **Reindexar CodeGraph** (`codegraph index`): el índice actual es de la v1.0.1.
5. **Agregar `.serena/` al `.gitignore`.** Aparece sin trackear en el repo y en dos worktrees.

`AGENTS.md` dice "start new integration work from `develop`". Lo cambio solo si quieres: también lo leen T1 y T2, así que ese cambio llegaría a `develop` por el PR.

### 3.2 Worktrees y workspaces

Revisé los **24 worktrees** de `~/orca/workspaces/ondina/t3-*`. Todos están limpios: solo tienen la caché `.serena/`, y **todos sus commits ya están en `feature/T3`**, verificado con `git cherry`. Ninguna rama `t3-*` está publicada en GitHub. Propuesta **[Yo]**:

- Borrar los 24 worktrees, incluido `t3-hu29-messages`, con `orca worktree rm` para que Orca no quede con registros huérfanos, y luego sus ramas locales `Cristhian-S1/t3-*`.
- Borrar `~/orca/workspaces/ondina/c3a-ventas/`: no es un repo, solo contiene la caché de Vite del 15-10.
- Borrar `~/orca/workspaces/ondina/hu29-hardening-review.md`: es el borrador de la revisión; la versión final está archivada en el repo.
- **No toco** los 3 stash (son de `develop` y `feature/ventas`, de antes de T3) ni otras ramas.

### 3.3 Graphify

**No lo agregué al proyecto.** No hay ningún archivo, configuración ni referencia a Graphify en el repo; lo verifiqué con grep. Solo lo ejecuté sobre copias en el scratchpad de esta sesión, y esas copias las borro. Está instalado **a nivel de tu usuario** (`uv tool`, paquete `graphifyy` 0.9.99), probablemente para otros proyectos. Si quieres quitarlo del todo: `uv tool uninstall graphifyy` **[Tú]**.

---

## 4. Qué necesito de ti para avanzar

Marca lo que apruebas:

- [ ] Hacer OND-w76.10.1 con la lista ampliada de caracteres (1.1).
- [ ] Ajustes de skills y docs, reindexar CodeGraph, `.serena/` al `.gitignore` (3.1). ¿Incluir `AGENTS.md`?
- [ ] Borrar worktrees, ramas y restos (3.2).
- [ ] Diagnosticar y arreglar el monitor HTTP 000 (1.5).
- [ ] Bump de undici en `feature/T3` y cerrar #102 (1.8).
- [ ] Extender el runbook de #41 (1.3, paso 3).
- [ ] Abrir el PR `feature/T3` → `develop` después de lo anterior (2.1).
- [ ] Decisiones de #41: RPO/RTO, custodio y destino.
- [ ] Decisiones de #39: bypass de administradores, cerrar con el paso 3 diferido.
- [ ] Decisiones de #64: las 7 preguntas, o descartar.
- [ ] Fecha para la sesión de respaldo, ensayo y `db push` (2.3).
