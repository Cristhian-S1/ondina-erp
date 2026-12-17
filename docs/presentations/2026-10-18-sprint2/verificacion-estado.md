# Verificación de estado de las HU — Ondina

**Base verificada:** `develop` `edaa424` (2026-10-18). Matriz previa revisada: `docs/status/user-stories.md` (baseline `059172a`, 2026-10-13). `main` local: `83426ea` (merge PR #94, 2026-10-16); según el encargo, producción se desplegó el 2026-10-17.
**Fuentes:** `docs/product/stories/*.md`, `docs/product/requirements.md`, `docs/product/context.md`, código en `frontend/src/domains/` y `supabase/migrations/`, GitHub (issues, PRs y milestones al 2026-10-18) y Beads (epics `OND-5gi`, `OND-w76`, `OND-c07`).
**Alcance:** evidencia de repositorio; no es verificación en vivo de la base remota ni aceptación de producción. El documento cliente y los diagramas los reconstruye otro worker a partir de este archivo.
**Estados:** Completada · Completada con observaciones (entregada, con asuntos abiertos) · Parcial (algo entregado, alcance incompleto) · Pendiente Sprint 2 · Retirada.
**Rutas abreviadas:** código relativo a `frontend/src/domains/`; migraciones: `baseline`=20261013000000, `harden`=20261013181647, `b3`=20261013184049, `b4`=20261013193000.

## 1. Tabla maestra (HU-01 … HU-31)

| HU | Título | Módulo | Rol | Estado | Evidencia | Cambio vs documento antiguo |
| --- | --- | --- | --- | --- | --- | --- |
| HU-01 | Registrar venta | Vendedor | Vendedor | Completada | `ventas/index.tsx:40-44,79`; `ventas/pages/RegistrarVenta.tsx`; RPC `registrar_venta` con `p_idempotency_key` (`b3:567`); #1 cerrada | Se elimina el criterio de sincronización offline (RNF-01 acotado 2026-10-13); precio unitario libre ratificado (RB-3); descuento = monto CLP único, cupones por cliente fuera de alcance |
| HU-02 | Registrar cliente | Vendedor | Vendedor / Administrador | Completada | `ventas/index.tsx:46-50,80`; `ventas/pages/Clientes.tsx:11,186` (modal `RegistrarCliente.tsx`); #2 y #72 cerradas (merge `9dbcef0`) | Sin cambio de criterios; la observación #72 (ámbito por sucursal/vendedor) quedó cerrada el 2026-10-13 |
| HU-03 | Consultar carga asignada | Vendedor | Vendedor | Completada | `ventas/index.tsx:52-56,81`; `ventas/pages/Carga.tsx`; #5 y #49 cerradas | Se elimina el criterio "disponible aun sin conexión" (offline acotado) |
| HU-04 | Consultar clientes de la ruta | Vendedor | Vendedor | Completada | `ventas/index.tsx:46-50,80`; `ventas/pages/Clientes.tsx`; #4 y #49 cerradas | Solo cierre de observaciones; criterios vigentes |
| HU-05 | Consultar bidones vacíos | Vendedor | Vendedor | Pendiente Sprint 2 | Sin pantalla en `ventas/index.tsx`; #6 abierta (ratificación); Beads `OND-w76.14` | La UI que existió fue retirada; el documento antiguo la presenta como entregada y hoy no está disponible |
| HU-06 | Generar boleta o factura | Vendedor | Vendedor | Pendiente Sprint 2 | Sin UI; solo campos SQL de diseño (`baseline:1339-1348`, `folio_documento`); #68 abierta | Alcance de boletas/facturas aún por definir: no prometer folio ni emisión |
| HU-07 | Registrar gasto extra | Vendedor | Vendedor | Completada con observaciones | `ventas/index.tsx:58-62`; `ventas/pages/Gastos.tsx:75` ("En esta versión no se adjuntan comprobantes"); #3 cerrada; #69 abierta | El comprobante (foto) sigue sin implementar (#69, Storage privado); la especificación vigente ya no cita HU-18 sino HU-14 |
| HU-08 | Visualizar ranking de vendedores | Vendedor | Vendedor / Administrador | Completada | `ventas/index.tsx:70-74,84`; `ventas/pages/RankingVendedores.tsx`; #19, #27, #34 y #35 cerradas; D-COM-1 y D-TZ-1 (`database.md:36-54`) | Ranking pasa a neto de descuento (RB-19) y fechas en America/Santiago (D-TZ-1) |
| HU-09 | Visualizar mi comisión | Vendedor | Vendedor | Completada | `ventas/index.tsx:64-68,83`; `ventas/pages/MiComision.tsx`; #18, #27, #34 y #35 cerradas; D-COM-1 | Comisión según la regla vigente al instante de la venta; base neta con descuento prorrateado |
| HU-10 | Gestionar usuarios | Administración | Administrador | Pendiente Sprint 2 | `administracion/pages/Administracion.tsx:1-10` (solo `ModulePage`); #58 abierta (P1) | Sigue sin implementación; prioridad P1 del Sprint 2 |
| HU-11 | Consultar historial del cliente | Administración | Administrador | Pendiente Sprint 2 | Sin UI; `v_historial_cliente` solo diseño SQL; #59 abierta | Sin cambios |
| HU-12 | Recibir alertas de clientes inactivos | Administración | Administrador | Pendiente Sprint 2 | Sin UI; diseño de vista; #60 abierta | Sin cambios |
| HU-13 | Modificar registros con trazabilidad | Administración | Administrador | Parcial | Corrección/actualización de devoluciones por admin en `bodega/pages/Devoluciones.tsx:207-229`; RPC `corregir_devolucion` (`b3:889`); `administracion/pages/Auditoria.tsx:1-10` placeholder; #61 abierta | Sigue parcial: falta UI general de corrección/anulación y auditoría consultable |
| HU-14 | Visualizar reportes de ventas | Administración | Administrador | Pendiente Sprint 2 | `administracion/pages/Reportes.tsx:1-10` (solo `ModulePage`); #62 abierta | Sin cambios |
| HU-15 | Configurar comisiones | Administración | Administrador | Pendiente Sprint 2 | Sin UI de configuración; reglas versionadas ya existen en BD (D-COM-1); #63 abierta | La BD ya soporta versionado histórico; falta la administración desde la aplicación |
| HU-16 | Monitorear vendedores en terreno | Administración | Administrador | Pendiente Sprint 2 | `administracion/pages/Ubicaciones.tsx:1-10` (solo `ModulePage`); #64 abierta | Requiere decisión de privacidad: no se reactiva GPS sin decisión comercial (`OND-w76`) |
| HU-17 | Gestionar catálogo de productos | Administración | Administrador | Pendiente Sprint 2 | `administracion/pages/Administracion.tsx` placeholder; catálogo se lee en ventas/bodega; #65 abierta | Sin cambios |
| HU-18 | Cerrar jornada | Administración | Administrador | Retirada | `context.md:50`; `stories/README.md:13` (retirada 2026-08-01) | Retirada: no presentarla como entregada ni pendiente |
| HU-19 | Consultar envases vacíos disponibles | Producción | Producción | Completada | `produccion/index.tsx:18,26`; `produccion/pages/Produccion.tsx:225`; #16 cerrada | Sin cambios |
| HU-20 | Registrar producción | Producción | Producción | Completada | `produccion/index.tsx:17,25`; `Produccion.tsx:174`; #14 cerrada | Sin cambios |
| HU-21 | Consultar historial de producción | Producción | Producción | Completada | `produccion/index.tsx:19,27`; `Produccion.tsx:233`; #15 cerrada | Sin cambios |
| HU-22 | Visualizar indicadores de producción | Producción | Producción | Completada | `produccion/index.tsx:20,28`; `Produccion.tsx:234`; #13 cerrada | Sin cambios |
| HU-23 | Registrar incidencias | Producción | Producción | Completada | `produccion/index.tsx:21,29`; `Produccion.tsx:131-145,187`; tabla `incidencias_produccion` (`b3:885,1010`); #12 y #70 cerradas (2026-10-13); D-INC-1 | Incidencia = registro descriptivo, sin mover stock; mermas separadas en formulario propio; el texto antiguo asocia incidencias a "la fabricación o el stock" |
| HU-24 | Consultar stock | Bodega | Bodega / Despacho | Completada | `bodega/index.tsx:31,36`; `bodega/pages/Stock.tsx`; #9, #48 y #49 cerradas; publicación Realtime (`b4:41-43`) | Observaciones de Realtime y estados cerradas el 2026-10-13 |
| HU-25 | Registrar despacho | Bodega | Bodega / Despacho | Completada | `bodega/index.tsx:19-23,34`; `bodega/pages/Despachos.tsx`; RPC `crear_despacho` idempotente (`b3:889`); #7, #42 y #49 cerradas | Sin cambios de criterios; despacho con idempotencia y validación en servidor |
| HU-26 | Modificar despacho dentro de la ventana | Bodega | Bodega / Despacho | Parcial | Reglas del servidor (`baseline:450-455`; `harden:245-252`, clave `ventana_ajuste_minutos`); sin UI de ajuste; #66 abierta | Decisión vigente: ventana configurable 10-20 min, 15 por defecto, solo sumar; falta la UI |
| HU-27 | Registrar devolución de productos | Bodega | Bodega / Despacho | Completada | `bodega/index.tsx:25-30,35`; `bodega/pages/Devoluciones.tsx`; RPC conjunta `registrar_devolucion` (`b3:769`); #8 cerrada; #33 (`OND-rnd`) y #42 cerradas | Devolución de productos+envases atómica (una sola transacción); referencia a HU-18 sustituida por el cuadre vigente |
| HU-28 | Registrar devolución de envases | Bodega | Bodega / Despacho | Completada | Misma página y RPC que HU-27 (`b3:758-769`); #10, #33 y #42 cerradas | Igual que HU-27 |
| HU-29 | Registrar mermas | Bodega | Bodega / Despacho | Parcial | Merma de producción existe (`Produccion.tsx:147-165`, `registrarMerma`); flujo bodega/despacho ausente; #67 abierta | D-INC-1 separó incidencias de mermas; falta el flujo de merma/cuadre de bodega |
| HU-30 | Registrar operaciones sin conexión | Transversal | Todos (operativos) | Retirada | `context.md:50`; `stories/README.md:13`; RNF-01 acotado (`requirements.md:43,71`) | Retirada: ya no se promete captura offline completa con sincronización |
| HU-31 | Ingresar al sistema con credenciales y rol | Transversal | Todos | Completada con observaciones | `pages/Login.tsx`; `App.tsx:59-60` (`/recuperar`, `/restablecer`); `pages/SolicitarRecuperacion.tsx`, `pages/Restablecer.tsx`; PR #90 (2026-10-16); #11 y #36 cerradas; #44 abierta | Se agrega recuperación de contraseña (no estaba en el documento antiguo); queda abierto #44 (checklist del panel Supabase: límites y MFA según decisión) |

## 2. Contradicciones del documento antiguo con decisiones vigentes

1. **Offline (HU-01, HU-03, HU-30).** El documento antiguo promete "se almacena localmente y se sincroniza automáticamente al recuperar internet" y "disponible aun sin conexión". Vigente: RNF-01 quedó acotado el 2026-10-13 — "los formularios de venta no enviados se conservan localmente por usuario, se avisa claramente cuando una operación no fue guardada y nada se registra dos veces. La captura completa sin conexión con sincronización automática queda aplazada" (`requirements.md:43,71`); HU-30 retirada el 2026-08-01 y "no reintroducir … sin una historia nueva" (`context.md:50`).
2. **Cierre de jornada (HU-18).** Retirada el 2026-08-01 (`stories/README.md:13`). Las referencias antiguas "cuadre … (HU-18)" ya no aplican: HU-07 se consolida en reportes de administración (HU-14); HU-27/28 hablan del cuadre entre despachado, vendido y devuelto; HU-29, del cuadre de movimientos del día (`docs/product/stories/`).
3. **Cupones y descuentos (HU-01).** Antiguo: "aplicar cupones o descuentos sobre el total". Decisión 2026-10-13: "Un monto en CLP por venta, ≥ 0 y nunca mayor que la suma de las líneas; … Los cupones con reglas por cliente quedan fuera del alcance actual" (`context.md:44`).
4. **Precio unitario libre (RB-3).** Ratificado que HU-01 admite precios unitarios distintos al estándar; "Comparing against `productos.precio_base` would contradict HU-01, so a price-deviation control needs a new story" (`database.md:173-175`). El documento cliente no debe sugerir validación contra catálogo.
5. **Comisiones (D-COM-1).** "Cada venta usa la regla vigente en el instante de la venta… cambiar o crear reglas nunca reescribe resultados pasados" (`context.md:45`; detalle en `database.md:36-47`); el ranking es neto de descuento (RB-19, `database.md:179-182`).
6. **Incidencias vs mermas (D-INC-1).** "Una incidencia es descriptiva y no mueve stock; una merma es una pérdida cuantificada que descuenta stock. Producción ofrece ambas por separado" (`context.md:47`; `database.md:55-64`). El documento debe presentarlas separadas (el texto antiguo las mezclaba).
7. **Ventana de ajuste (HU-26).** Decisión: configurable entre 10 y 20 minutos, 15 por defecto, aplicada siempre por el servidor y solo para sumar (`context.md:48`). Nota: `requirements.md` RF-13 aún dice "10 a 15" — usar la decisión; RNF-15 ya dice 10-20.
8. **HU-05 y HU-06**: no presentarlas como disponibles. HU-05 tiene la UI retirada y ratificación abierta (#6); HU-06 tiene el alcance por definir antes de integrar (#68).
9. **HU-31**: el documento antiguo no incluye recuperación de contraseña; hoy existe como capacidad entregada (PR #90, rutas `/recuperar` y `/restablecer`), dentro del alcance de #44.

## 3. Discrepancias en `docs/status/user-stories.md` (matriz 2026-10-13)

1. **Encabezado/baseline (línea 3):** la base `059172a` quedó atrás; hoy `develop` está en `edaa424` con #74, #84, #87–#93 y #95–#96 integrados.
2. **Resumen del sprint (línea 8):** dice "16 de 17 con observaciones abiertas". Tras el cierre masivo del 2026-10-13 (epic `OND-5gi`, 9/10 completo) solo conservan observaciones abiertas **HU-07 (#69) y HU-31 (#44)**. Los "13 ítems pendientes del Sprint 2" siguen correctos.
3. **HU-02:** "Open follow-up #72" → **cerrada** 2026-10-13 (merge `9dbcef0`). Pasa a Completada.
4. **HU-03/HU-04:** "#49" → **cerrada** (A3, merge `283bddf`). Pasan a Completada.
5. **HU-07:** "#35" → **cerrada** (B3); única observación vigente: #69.
6. **HU-08/HU-09:** "#27, #34, #35" → **cerradas** (B2 `ea519c8`, B3 `a885647`); D-COM-1/D-TZ-1 implementadas (`database.md:36-54`); ranking neto (RB-19).
7. **HU-23:** fila "Partial … #70 abierta" → **#70 cerrada** 2026-10-13: incidencias separadas de mermas (D-INC-1) y publicadas por RLS (`Produccion.tsx:131-145`; `b3:1010`). Debe pasar a Completada.
8. **HU-24:** "#48, #49" → **cerradas**; publicación Realtime de `mermas` (`b4:41-43`).
9. **HU-25:** "#42, #49" → **cerradas**; `crear_despacho` idempotente (`b3:889`).
10. **HU-27/HU-28:** "#33, #42" → **cerradas**; #33 (`OND-rnd`) "Resuelto en producción (G1, 2026-10-13)"; RPC conjunta `registrar_devolucion` (`b3:769`).
11. **HU-31:** "#36" → **cerrada** (B5, recorridos por rol); "#44" sigue **abierta** pero con alcance menor (checklist del panel Supabase; recuperación ya entregada en #90).
12. **Nota † (#37, línea 63):** "#37" → **cerrada** (A1, merge `9dbcef0`); la nota aplica a HU-19..HU-23 y quedó obsoleta.
13. **Trabajo transversal (línea 70):** #28, #29, #30, #31, #32, #40 y #43 → **cerradas** 2026-10-13; solo **#41** permanece abierta (decisión 2026-10-14: backups gestionados/PITR requieren plan Pro; procedimiento manual documentado en `docs/engineering/backups.md`, PR #88).

## 4. Plan Sprint 2

Milestone GitHub **"Sprint 2"** ("Historias de usuario pendientes para el segundo sprint"): 13 issues abiertas. En Beads, la epic **`OND-w76`** (1/14 completo) mantiene un hijo por issue. Los ítems del hito **"Estabilización post-Sprint 1"** no son HU del Sprint 2 (`OND-5gi`), pero condicionan la entrega.

### Vendedor / Ventas

| Issue | HU | Prioridad | Alcance |
| --- | --- | --- | --- |
| #6 | HU-05 | P3 | Ratificar la consulta de bidones vacíos de la ruta (hoy sin UI) |
| #68 | HU-06 | P3 | Definir el alcance de boletas y facturas antes de integrar |
| #69 | HU-07 | P3 | Ratificar comprobantes y diseñar Storage privado (cierra la observación de HU-07) |

### Bodega

| Issue | HU | Prioridad | Alcance |
| --- | --- | --- | --- |
| #66 | HU-26 | P2 | Ajustes aditivos dentro de la ventana (reglas SQL ya existen; falta UI) |
| #67 | HU-29 | P2 | Registro y cuadre de mermas de bodega |

### Administración

| Issue | HU | Prioridad | Alcance |
| --- | --- | --- | --- |
| #58 | HU-10 | P1 | Alta, roles y desactivación de usuarios |
| #59 | HU-11 | P2 | Historial de compras por cliente |
| #60 | HU-12 | P2 | Alertas de clientes inactivos |
| #61 | HU-13 | P2 | Completar corrección y anulación con trazabilidad |
| #62 | HU-14 | P2 | Reportes y exportaciones autorizadas |
| #63 | HU-15 | P2 | Administrar reglas de comisión versionadas (UI) |
| #64 | HU-16 | P3 | Definir e implementar GPS con privacidad y límites |
| #65 | HU-17 | P2 | Catálogo con desactivación e historia |

### Producción

Sin HU pendientes: HU-19 a HU-23 están completadas y HU-23 cerró su separación incidencias/mermas (#70, D-INC-1).

### Transversal (estabilización abierta; condicionan el sprint)

| Ítem | Estado del avance | Alcance |
| --- | --- | --- |
| #41 / `OND-5gi.10` | Documentación entregada (#88); decisión 2026-10-14 | Backups gestionados/PITR requieren plan Pro; procedimiento manual con `supabase db dump` vigente |
| #44 / `OND-d40` | Recuperación entregada (#90, 2026-10-16) | Checklist del panel Supabase: límites de abuso, redirects, MFA según decisión |
| #39 / `OND-get` | Avance integrado (#91: publicación unificada en Actions) | Verificación y cierre del issue |
| #46 | Avance integrado (#87: endurecimiento de CI, secret scanning, Dependabot) | Verificación y cierre del issue |
| #54 | Avance integrado (#89: `health.yml`, observabilidad) | Verificación y cierre del issue |
| #86 + `OND-c07.23`, `OND-c07.24` | Pendientes de UX móvil (N-01 "Desconocido" en Stock; N-02 historial de producción; RPC `vendedores_historial_sucursal`; bug del menú móvil) | Pulido posterior al barrido frontend-ux (#84) |

**Dependencias documentadas:** la epic `OND-w76` exige fijar alcance con negocio antes de implementar, usar RPC transaccional e idempotencia y Storage privado si se reactiva HU-07; no reactivar offline, GPS ni documentos sin decisión comercial. #6, #68 y #69 son en sí ratificaciones previas. `OND-4qp` (que bloqueaba HU-29, HU-06, HU-07, HU-16 y HU-26) está cerrada desde 2026-10-13.
**Orden sugerido (propuesto; solo lo anterior está documentado):** 1) #58 (P1, base de usuarios y roles); 2) #61 (corrección/trazabilidad); 3) #65 (catálogo); 4) #59 y #60 (clientes); 5) #63 → #62 (comisiones y reportes); 6) #66 y #67 (bodega); 7) #68/#69/#6 (definiciones de ventas, en paralelo desde el inicio; su implementación depende de la decisión); 8) #64 (GPS, último, requiere decisión de privacidad).

## 5. Mapa por módulo (para diagramas)

Roles por módulo según `index.tsx` de cada dominio: Ventas `['vendedor','administrador']`; Bodega `['bodega','administrador']`; Producción `['produccion','administrador']`. El administrador puede ver los tres módulos; la visibilidad no reemplaza RLS/grants.

### Vendedor / Ventas

| HU | Pantalla (ruta → archivo) | Estado |
| --- | --- | --- |
| HU-01 | `/ventas/registrar` → `ventas/pages/RegistrarVenta.tsx` (+ resumen `/ventas` → `Ventas.tsx`) | Completada |
| HU-02 | `/clientes` → `ventas/pages/Clientes.tsx` (modal `RegistrarCliente.tsx`) | Completada |
| HU-03 | `/carga` → `ventas/pages/Carga.tsx` | Completada |
| HU-04 | `/clientes` → `ventas/pages/Clientes.tsx` | Completada |
| HU-05 | sin pantalla | Pendiente Sprint 2 |
| HU-06 | sin pantalla | Pendiente Sprint 2 |
| HU-07 | `/gastos` → `ventas/pages/Gastos.tsx` | Completada con observaciones |
| HU-08 | `/ranking-vendedores` → `ventas/pages/RankingVendedores.tsx` | Completada |
| HU-09 | `/mi-comision` → `ventas/pages/MiComision.tsx` | Completada |

### Bodega / Despacho

| HU | Pantalla (ruta → archivo) | Estado |
| --- | --- | --- |
| HU-24 | `/stock` → `bodega/pages/Stock.tsx` | Completada |
| HU-25 | `/despachos` → `bodega/pages/Despachos.tsx` | Completada |
| HU-26 | sin pantalla de ajuste (reglas en servidor) | Parcial |
| HU-27 | `/devoluciones` → `bodega/pages/Devoluciones.tsx` | Completada |
| HU-28 | `/devoluciones` → `bodega/pages/Devoluciones.tsx` | Completada |
| HU-29 | merma de producción en `produccion/pages/Produccion.tsx`; sin flujo de bodega | Parcial |

### Producción

| HU | Pantalla (ruta → archivo) | Estado |
| --- | --- | --- |
| HU-19 | `/produccion/envases` → `produccion/pages/Produccion.tsx:225` | Completada |
| HU-20 | `/produccion/registrar` → `Produccion.tsx:174` | Completada |
| HU-21 | `/produccion/historial` → `Produccion.tsx:233` | Completada |
| HU-22 | `/produccion/indicadores` → `Produccion.tsx:234` | Completada |
| HU-23 | `/produccion/incidencias` → `Produccion.tsx:131-145,187` | Completada |

## 6. Conteos

| Estado | HU | Total |
| --- | --- | --- |
| Completada | HU-01, 02, 03, 04, 08, 09, 19, 20, 21, 22, 23, 24, 25, 27, 28 | 15 |
| Completada con observaciones | HU-07, HU-31 | 2 |
| Parcial | HU-13, HU-26, HU-29 | 3 |
| Pendiente Sprint 2 | HU-05, 06, 10, 11, 12, 14, 15, 16, 17 | 9 |
| Retirada | HU-18, HU-30 | 2 |
| **Total** | | **31** |

Las 31 filas cubren HU-01…HU-31 (29 historias vigentes + 2 retiradas). De las vigentes, 17 quedan entregadas (15 completas + 2 con observaciones) y 12 pendientes para Sprint 2 (9 sin entrega + 3 parciales). El milestone "Sprint 2" contiene 13 issues: las 12 historias pendientes más el comprobante de HU-07 (#69), que figura como observación de una historia ya entregada.
