# Ondina — Sistema de Diseño del Frontend

> Referencia visual y de estilos para el frontend (`frontend/`). Toda nueva UI
> debe respetar estos colores, tipografías, espacios y componentes para mantener
> la coherencia con lo existente.

Stack de estilos: **Tailwind CSS v4** (configurado vía `@tailwindcss/vite`),
sin archivo `tailwind.config.js`. Los design tokens viven en
`frontend/src/index.css` bajo el bloque `@theme`.

---

## 1. Paleta de colores

### 1.1 Marca (azul agua) — `brand`

Tomada del logo de Ondina (frontend-better, 2026-12-19). Reemplaza la escala D2,
que se veía apagada junto al logo. Contrastes WCAG medidos:

| Token            | Hex       | Uso típico                                        | Contraste |
| ---------------- | --------- | -------------------------------------------------- | --------- |
| `brand-50`       | `#eef7fd` | fondo de acciones terciarias en hover, ubicación activa | — |
| `brand-100`      | `#d8eefb` | `active:` de botones claros, insignias             | — |
| `brand-200`      | `#b3ddf6` | borde de la fila de ubicación activa               | — |
| `brand-300`      | `#7fc4ee` | borde punteado de «Agregar otro …»                 | — |
| `brand-400`      | `#43a6e0` | borde en hover de tarjetas-enlace                  | — |
| `brand-500`      | `#1a8bd0` | decorativo                                          | — |
| `brand-600`      | `#0b72b8` | **botón primario**, íconos de acceso, foco, interruptor activo | blanco 5,11:1; sobre `fondo` 4,57:1 |
| `brand-700`      | `#0a5e99` | hover del primario, **nav activa**, texto de enlaces y botones claros | blanco 6,83:1 |
| `brand-800`      | `#0c4c7a` | `active:` del primario, texto sobre `brand-50`     | sobre `brand-50` 8,31:1 |
| `brand-900`      | `#0c3d61` | **fondo del sidebar**                              | blanco 11,32:1; `slate-300` 7,62:1 |
| `brand-950`      | `#072a45` | reservado                                          | — |

### 1.1b Superficies

| Token          | Valor | Uso |
| -------------- | ----- | --- |
| `fondo`        | `#edf3f9` | fondo de página (`body`), campos de solo lectura |
| `linea`        | `#d3dde8` | borde de tarjetas, líneas de lista y accesos |
| `shadow-card`  | sombra azulada de 2 capas | tarjetas (`cardCls`), tarjetas-línea y accesos del inicio |

La tarjeta blanca casi no contrasta con el fondo (1,12:1): la separan el borde
`linea` y `shadow-card`, nunca solo el color. Las superficies quedan neutras; el
azul se reserva para acciones, selección y lo que importa (regla de `unslop`).

### 1.2 Neutros — `slate`

Base para textos, fondos, bordes y tablas.

| Token     | Uso                                                  |
| --------- | ---------------------------------------------------- |
| `slate-100` | badges, encabezados de tabla (el fondo de página es `fondo`) |
| `slate-200` | bordes de tarjetas y dividers (`border-slate-200`)  |
| `slate-300` | bordes de inputs (`border-slate-300`), bordes dashed |
| `slate-400` | **no usar para texto** (2,63:1 sobre blanco); sólo iconos/decorativos |
| `slate-600` | texto secundario y encabezados de tabla (6,92:1 sobre `slate-100`) |
| `slate-500` | sólo iconos decorativos y placeholders; **no usar como texto** (4,35:1 sobre `slate-100`) |
| `slate-700` | labels de formulario                                 |
| `slate-900` | títulos y texto principal                           |
| `slate-950` | overlays de modal (`bg-slate-950/60`)               |

### 1.3 Semánticos por rol (Dashboard)

Cada rol tiene un badge con fondo + texto:

| Rol            | Clase                                   |
| -------------- | --------------------------------------- |
| `vendedor`     | `bg-sky-100 text-sky-700`                |
| `bodega`       | `bg-amber-100 text-amber-800`           |
| `produccion`   | `bg-violet-100 text-violet-700`          |
| `administrador`| `bg-emerald-100 text-emerald-700`       |

### 1.4 Estados

- Error / alerta: `errorBlockCls` (`bg-red-50 text-red-700`, 5,87:1), `errorTextCls` bajo campos (`text-red-700`), `inputErrorCls` en el borde del input, `bg-red-600` hover `bg-red-700` (`btnDanger`, sólo acciones destructivas irreversibles) y `btnDangerOutline` (borde y texto `red-700`) para "Quitar" en tarjetas móviles.
- Advertencia (devoluciones producto): badge `bg-amber-100 text-amber-800`; punto de estado `bg-amber-600`.
- Éxito / devoluciones envase: badge `bg-emerald-100 text-emerald-700`; punto de estado `bg-emerald-600`.
- Contrastes de estos pares: `D2-contrastes.txt` (todos AA salvo estados `disabled`).

---

## 2. Tipografía

- Familia: **Figtree** variable (OFL-1.1), autoalojada con
  `@fontsource-variable/figtree` (importada en `main.tsx`, definida en
  `--font-sans` de `index.css`). Sin Google Fonts ni peticiones externas. Se eligió
  por legible, cálida y con buen peso en pantallas de celular: la fuente del
  sistema se veía apagada.
- Pesas: `font-normal` (cuerpo), `font-medium` (labels), `font-semibold` (botones,
  títulos de sección y **todos los h1**). Sin `font-bold`: la jerarquía sale del
  tamaño y el color. Única excepción: el nombre «Ondina» del sidebar.
- Tamaños: `text-xs` (badges, metadatos), `text-sm` (cuerpo general, inputs,
  botones), `text-base` (títulos de sección y de tarjeta), `text-lg` (títulos de modal),
  `text-2xl` (h1 de página).
- **Sin mayúsculas con espaciado ancho** (`uppercase tracking-wide`), tampoco en
  cabeceras de tabla: etiquetas y cabeceras van en tipo oración,
  `text-sm font-medium text-slate-600` (frontend-unslop, 2026-12-18).
- **Sin emojis** en la interfaz, ni como ícono ni como adorno.
- Metadatos en una línea se separan con comas, no con puntos medios (`·`).
- Localización de números/fechas: usa `lib/format.ts` (`formatMiles`,
  `parseMiles`, `fmtFechaHora`, es-CL). `fmtFecha` de `lib/ui.ts` está
  obsoleto (`@deprecated`); no lo uses en código nuevo.

### Body

```css
body { @apply bg-fondo text-slate-900 antialiased; }
```

---

## 3. Espaciado, radios y sombras

- Radios: `rounded-lg` (inputs, botones, badges, pills de tabs), `rounded-2xl`
  (tarjetas, modales, avatar, logo), `rounded-full` (avatar del header, badges
  redondos, puntos de estado), `rounded-xl` (logo en sidebar).
- Padding de tarjetas/secciones: `px-5 py-4` en cabeceras, `px-5 py-8` en
  estados vacíos, `p-6` en tarjetas de Dashboard, `p-8` en Login.
- Padding de página: `main` usa `p-4 sm:p-6`.
- Sombra: `shadow-card` (tarjetas y accesos), `shadow-sm` (botones), `shadow-lg` (Login), `shadow-xl` (modal),
  `shadow` (hover de social links).
- Borde de superficies: `border border-linea`; divisores internos `border-slate-200`.

---

## 4. Layout y navegación

### 4.1 Estructura (`DashboardLayout.tsx`)

- Contenedor raíz: `flex min-h-svh`.
- **Sidebar** fijo a la izquierda, `w-64` (`lg:w-16` colapsado), fondo `bg-brand-900`,
  texto `text-slate-300`/`text-white`, border `border-brand-800`. En móvil:
  `fixed` con overlay `bg-slate-950/60`.
- **Header** sticky `top-0 z-20 h-16 bg-white/90 backdrop-blur`, border inferior
  `border-slate-200`. Contiene el botón de menú, **el título de la pantalla actual**
  (solo bajo 1024 px, donde el menú está oculto) y nombre y rol del usuario desde
  `sm:`. Sin avatar de iniciales ni campana.
- **Main** `mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6`: tope de 1280 px para que
  formularios y tablas no se estiren en pantallas de 1920.
- El contenedor tiene padding lateral que se ajusta al colapso del
  sidebar (`lg:pl-64` / `lg:pl-16`), sin animar el padding.
- El sidebar solo anima `transform` (abrir y cerrar en móvil), 200 ms `ease-out`,
  con `motion-reduce:transition-none`. Nunca `transition-all` ni animar ancho o
  padding. El fondo oscuro del drawer es un `<button>` con `aria-hidden` y
  `tabIndex={-1}`: Escape y «Cerrar menú» siguen siendo la vía accesible.

### 4.2 Nav

- Item: `rounded-lg py-2.5 px-4 text-sm gap-3`. Activo `bg-brand-700 text-white shadow-[inset_4px_0_0_#fff]` (barra blanca de 4 px);
  inactivo `text-slate-300 hover:bg-brand-800 hover:text-white`.
- Icono del item: `h-5 w-5 shrink-0`.
- Las rutas se definen por `DomainModule` (ver `types/module.ts`); el header de
  nav filtra por rol del perfil.
- **Grupos por área**: cada `DomainModule` tiene `titulo` (Ventas, Bodega,
  Producción, Administración). Si el rol ve más de un dominio, el menú muestra el
  título del grupo (`text-xs font-medium text-slate-300`, tipo oración) y separa
  los grupos con `space-y-4`. Con un solo dominio no hay títulos.
- Cada `NavItem` lleva `descripcion`: una línea, sin punto final, que dice qué se
  hace en la pantalla. La usa el inicio.
- Una pantalla aún no construida lleva `proximamente: true`: el menú la marca
  «Próximamente» y el inicio no la ofrece.

### 4.3 Inicio (`pages/Dashboard.tsx`)

El inicio de cada rol es lo más directo posible: qué hago ahora y a dónde voy.

- Sin saludo: h1 «Inicio» y debajo «{Nombre Apellido}, {rol}» (reemplaza la antigua
  tarjeta «Tu cuenta»).
- La tarea diaria del rol va primero como botón primario grande (`min-h-14`, ancho
  completo en móvil): vendedor «Registrar venta», bodega «Despachos», producción
  «Registrar producción». Administración no tiene una sola tarea: ve sus accesos.
- Vendedor: bajo el botón principal va «Mi carga de hoy» (`ResumenCarga`, con
  «Ver todo»). Lo que el inicio ya muestra no se repite como acceso
  (`YA_EN_INICIO`: el vendedor no ve el acceso «Mi carga»).
- Accesos: cuadrícula de **2 columnas en celular** (3 desde `xl`), cada uno con
  ícono `text-brand-600` arriba y nombre; la `descripcion` aparece desde `sm:`.
  Agrupados por área cuando el rol ve más de una.
- Cada acceso del menú tiene un ícono **distinto**: dos pantallas con el mismo
  ícono se confunden en la cuadrícula.
- **Administración** (Ley de Hick): botón principal «Ventas del día», cuatro
  accesos frecuentes (`FRECUENTES`: Reportes, Stock, Clientes y alertas, Usuarios)
  y el resto plegado en «Todas las secciones» (`<details>`, cerrado por defecto),
  agrupado por área. Ningún acceso aparece dos veces.

### 4.4 Logout

Botón al pie del sidebar, `hover:bg-red-500/10 hover:text-red-400`.

---

## 5. Componentes base

Definidos como **constantes de clases** en `frontend/src/lib/ui.ts` para
reutilizar sin repetir Tailwind. Úsalos siempre que aplique.

| Constante       | Uso                                                            |
| ---------------- | -------------------------------------------------------------- |
| `labelCls`       | `block text-sm font-medium text-slate-700`                    |
| `inputCls`       | inputs/selects: borde slate-300, foco `brand-600` con ring     |
| `btnPrimary`     | una acción principal por pantalla: fondo `brand-600`, hover `brand-700`, `active:` `brand-800` |
| `btnSecondary`   | alternativa junto al primario: borde `brand-600`, fondo blanco, texto `brand-700` |
| `btnTertiary`    | acción menor con aspecto de enlace (Actualizar lista, Ver todo): sin borde, texto `brand-700` |
| `btnAgregarLinea`| «Agregar otro …» en listas repetibles: ancho completo, borde punteado `brand-300`, **al final de la lista** |
| `btnQuitarLinea` | «Quitar» una línea: ícono `TrashIcon` + texto `red-700`, sin borde, **arriba a la derecha de la tarjeta**; nombre accesible «Quitar {producto}» |
| `btnDanger`      | fondo `red-600`, hover `red-700` (acciones irreversibles)      |
| `btnDangerOutline` | borde y texto `red-700` (Anular, Cancelar pedido): acciones destructivas que no son quitar una línea |
| `cardCls`        | `rounded-2xl border border-linea bg-white shadow-card`         |
| `thCls`          | cabecera de tabla: `text-sm font-medium text-slate-600`, tipo oración |
| `tdCls`          | celda: `text-sm text-slate-900`                                |
| `errorTextCls`   | texto de error de campo bajo un input (`text-xs text-red-700`) |
| `errorBlockCls`  | bloque de error de mutación (`bg-red-50 text-red-700`)         |
| `inputErrorCls`  | borde rojo para inputs inválidos                               |
| `soloNumeros`    | handler de teclado para restringir a dígitos                   |

Todos los botones comparten el mismo foco visible (`focus-visible:ring-2
ring-brand-600 ring-offset-2`) y un objetivo táctil mínimo de 44 px.

Las fechas se formatean con `lib/format.ts`; `fmtFecha` de `lib/ui.ts` está
obsoleto.

### Helper de catálogo (`lib/catalog.ts`)

`obtenerProductos`, `obtenerTiposEmpaque`, `obtenerSucursales`: queries a las
tablas maestras con `eq('activo', true)` y `order('nombre')`. Reúsalos en vez de
consultar directo.

---

## 6. Iconos

Iconos SVG propios en `frontend/src/components/icons.tsx` (stroke, `viewBox 0 0
24 24`, `strokeWidth=2`). Heredan de `IconProps = SVGProps<SVGSVGElement>`.

Disponibles: `DropletIcon`, `MenuIcon`, `BellIcon` (sin uso: la campana se retiró), `HomeIcon`, `UsersIcon`,
`ShoppingCartIcon`, `DollarIcon`, `TruckIcon`, `BoxIcon`, `AlertIcon`, `TrashIcon`, `PlusIcon`, `ClockIcon`, `ReceiptIcon`,
`FactoryIcon`, `BarChartIcon`, `MapPinIcon`, `SettingsIcon`, `ShieldIcon`,
`LogOutIcon`, `RecycleIcon`, `ClipboardListIcon`, `PlusCircleIcon`,
`RefreshIcon`, `ChevronDownIcon`, `ChevronUpIcon`, `TrophyIcon`, `PercentIcon`, `BidonIcon`,
`HieloIcon`, `CalendarIcon`, `ArchiveIcon`, `ScaleIcon`, `TrendingUpIcon`, `KeyIcon`,
`WrenchIcon`, `DownloadIcon`, `PrinterIcon`, `PencilIcon`.

Para nuevas necesidades, agrega un export siguiendo el mismo patrón `Svg`.

---

## 7. Patrones de UI existentes

### 7.1 Tabla (Stock, Despachos)

```tsx
<section className={cardCls}>
  <div className="border-b border-slate-100 px-5 py-4">
    <h2 className="text-base font-semibold text-slate-900">...</h2>
  </div>
  <div className="overflow-x-auto">
    <table className="w-full">
      <thead>
        <tr className="border-b border-slate-100 bg-slate-50">
          <th className={thCls}>...</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">...</tbody>
    </table>
  </div>
</section>
```

### 7.2 Lista con punto de color (Despachos)

```tsx
<span className={cls.colorDot} /> // h-2 w-2 rounded-full
<p className="truncate text-sm text-slate-900">{descripcion}</p>
<span className="shrink-0 text-xs text-slate-600">{fmtFechaHora(fecha)}</span>
```

### 7.3 Modal

```tsx
<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
  <div className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
    ...
  </div>
</div>
```

### 7.4 Tabs (Despachos)

```tsx
<div className="inline-flex rounded-lg bg-slate-100 p-1">
  <button className={activo ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-800'}>
```

### 7.5 Formulario repetible (líneas de despacho)

Regla única para ventas, despachos y ajustes:

- Cada línea es una tarjeta (bajo `@4xl` en ventas): cabecera con el nombre del
  producto y «Disponible: N» debajo; **Quitar** (`btnQuitarLinea`, con papelera)
  arriba a la derecha, lejos de los campos; al pie, el subtotal alineado a la derecha.
- **Agregar otro producto** (`btnAgregarLinea` + `PlusIcon`) va **después de la
  última línea**, donde aparecerá la nueva, nunca en la cabecera de la sección.
- Bajo 640 px cada línea es una tarjeta (ver 7.7).

### 7.6 Estado vacío y carga

Usa siempre `components/EstadoVista.tsx` (no repitas el marcado):

```tsx
<EstadoVista variante="cargando" mensaje="Cargando clientes..." />   // role="status"
<EstadoVista variante="vacio" mensaje="Aún no hay clientes." accion={<button .../>} />
<EstadoVista variante="error" mensaje={mensajeError(error)} onReintentar={() => void refetch()} /> // role="alert"
```

- El estado vacío no lleva borde propio: casi siempre vive dentro de una tarjeta y
  un recuadro dentro de otro se lee como ruido.

- Error inline de mutación: `<p className={errorBlockCls}>{error}</p>`.

### 7.7 Campos numéricos y de formulario

- **`components/InputNumerico.tsx`**: entero controlado con miles es-CL (usa
  `formatMiles`/`parseMiles`), `min`/`max`, botones «−» y «+» (en ese orden) que
  restan o suman 1, `error` enlazado por
  ARIA. `onChange` entrega `number | undefined`. Úsalo para cantidades y
  montos; no reimplementes el formato.
- **`components/CampoFormulario.tsx`**: etiqueta + control +
  mensaje de error con `id`/`aria-describedby`/`aria-invalid` ya conectados;
  entrega `className` con `inputCls`/`inputErrorCls` al render prop.

### 7.8 Tarjetas móviles (tabla → tarjeta)

- Bajo 640 px (1024 px en tablas anchas) **una tarjeta por línea/registro**;
  desde `sm:` (o `lg:`) vuelve la tabla.
- **Un único árbol de controles** (React Hook Form): se cambia sólo con CSS
  (`block sm:table-row`, `sr-only sm:not-sr-only`), nunca duplicando inputs
  entre móvil y escritorio.
- Ejemplos: `FilaProductoVenta.tsx`, `TablaProduccionResponsive.tsx`.
  Convención completa en `docs/engineering/frontend.md`.
- **Tarjeta sólo para líneas editables.** Una lista de lectura (Stock, Envases
  vacíos, Cuadre diario, Usuarios, Auditoría, Catálogo) es **una tarjeta con
  renglones** (`divide-y divide-linea`), nunca tarjetas dentro de una tarjeta.
- Acciones por renglón: `btnTertiary` (Editar, Contraseña) y `btnQuitarLinea`
  para la destructiva reversible (Desactivar, Cancelar pedido). Botones con borde
  repetidos en cada renglón tapan los datos.
- Cifras clave arriba a la derecha del renglón (`tabular-nums`); los movimientos
  secundarios en una fila de 4 columnas con etiqueta `text-xs`.

### 7.8b Acciones de vista y filtros

- **Actualizar** es `btnTertiary` con `RefreshIcon` (gira mientras carga, sin
  giro con `motion-reduce`), junto al título o a la cabecera de la lista.
- **Limpiar filtros** (terciario) aparece sólo cuando hay un filtro activo.
- Exportar/imprimir (Reportes) son terciarios con `DownloadIcon`/`PrinterIcon`.
- Rangos de fechas nativos en 2 columnas desde 390 px; con `InputFecha` (botón
  de calendario de 44 px) en 2 columnas sólo desde 400 px.
- En celular, el indicador principal ocupa el ancho y los secundarios van de a
  dos (Reportes).
- **Una acción, un botón por pantalla.** Si la cabecera ya tiene «Nuevo cliente»,
  el estado vacío no repite otro botón para lo mismo: su mensaje remite al de
  arriba («Agrégalos con «Nuevo cliente»»).
- Gráficos (Reportes, `GraficoIngresos.tsx`): SVG/CSS propio, sin librería; una
  serie en `brand-600` (validada con la skill dataviz), columnas con borde
  superior redondeado y 2 px de separación, máximo rotulado arriba y periodos
  extremos abajo, detalle al pasar el cursor. Los periodos sin ventas se dibujan
  en cero (`serie.ts`) para no comprimir el tiempo. La lista bajo el gráfico es
  la vista accesible, por eso el gráfico lleva `aria-hidden`. En vendedores y
  productos, una barra de proporción bajo cada renglón.
- Una tarjeta que sólo diría «no hay nada» junto a otra que ya lo dice se oculta
  (Devoluciones de esta página, detalle de devolución sin despachos).
- `<details>` usa siempre `ChevronDownIcon` que gira al abrir, sin el triángulo
  nativo (Inicio, Historial de reglas, campos cambiados de Auditoría).

### 7.9 Fila de estado con interruptor (Ubicación en ruta)

`CompartirUbicacion` aparece en todas las pantallas del vendedor, así que es una
sola fila compacta: ícono `MapPinIcon`, título y una línea de detalle, y un
interruptor (`role="switch"`, `aria-checked`, nombre «Compartir ubicación», área
táctil 44×56 px). Activa, la fila pasa a `bg-brand-50 border-brand-200`. Un
interruptor sirve para encender o apagar algo que sigue funcionando; para una
acción puntual se usa un botón.

### 7.10 Navegación de secciones en celular (Producción)

Bajo 1024 px, una fila deslizable horizontal (`overflow-x-auto`, sin saltos de
línea) de enlaces `rounded-lg`; activo `bg-brand-600 text-white`, inactivo
`border-linea bg-white`.

### 7.11 Paginación

La paginación compartida se documenta en `docs/engineering/frontend.md`.

---

### 7.12 Movimiento y respuesta

Tomado de «10 tips de diseño para mejor UI/UX» (reel revisado por el responsable,
2026-12-19), filtrado por las reglas de este documento:

- **Pulso al tocar**: todo botón de `lib/ui.ts` se hunde a `scale-[0.97]` durante
  150 ms (`active:`); deshabilitado no se mueve.
- **Logro**: «Venta registrada» abre con un check verde que entra con
  `animate-pulso` (450 ms) una sola vez.
- **Entrada suave**: cada pantalla entra con `animate-fundido` (160 ms, solo
  opacidad: un `transform` en el contenedor movería la barra fija de Confirmar
  venta). Los diálogos usan `animate-entrada` (opacidad + 6 px hacia arriba).
- **Agrandar lo importante**: en la barra fija de venta el total es `text-xl` y el
  botón `min-h-12 text-base`.
- **Respuesta en menos de 400 ms (Doherty)**: al enviar, el botón cambia de
  inmediato a «Registrando venta...»/«Guardando...» sin esperar al servidor.
- **Fitts y Hick**: la acción principal va abajo o a todo el ancho en celular, con
  objetivos de 44 px; el inicio muestra solo la tarea del día y los accesos.
- **No se aplica**: íconos con difuminado o brillo detrás (choca con la regla de
  íconos sin baldosa, §9) ni rebote propio al final del scroll (lo hace el sistema).
- Toda animación lleva su `motion-reduce:` equivalente.

## 8. Convenciones

(Tomadas de `AGENTS.md` — obligatorias.)

- Componentes en **PascalCase**, hooks `useCamelCase`, utilidades `camelCase`,
  carpetas en **kebab-case**.
- **Mensajes al usuario en español.** Sin `console.log`, sin secretos en el
  repo, **sin emojis** (salvo petición explícita).
- TypeScript estricto: `noUnusedLocals`, `noUnusedParameters`,
  `erasableSyntaxOnly`, `verbatimModuleSyntax`. Importa tipos con
  **`import type`** cuando solo uses tipos.
- No agregues dependencias nuevas sin justificarlas en el PR.
- Los dominios viven en `frontend/src/domains/<dominio>/`; no saques la lógica
  de ahí. Accede a Supabase mediante el cliente de `lib/supabase.ts` y los
  servicios del dominio.
- Estados responsivos: mobile first; usa `sm:`/`lg:` para partir de 1 columna y
  abrir a tabla/grid en desktop.

---

## 9. Accesibilidad y toque

- Inputs con `<label>` visible o `sr-only` cuando el placeholder basta.
- Texto normal: contraste mínimo 4,5:1 (AA). No uses `slate-400` ni `slate-300`
  para texto; usa `slate-600` o más oscuro.
- `aria-label` en botones de icono (cerrar, alternar menú).
- `aria-hidden="true"` en iconos decorativos.
- Nunca un `<input type="file">` visible: su botón nativo sale en el idioma del
  navegador («Choose File»). Se oculta con `sr-only peer` y lo abre un `<label>`
  con `btnSecondary` y foco `peer-focus-visible:` (ver `Gastos.tsx`).
- Un filtro con una sola opción no es botón: se muestra como texto. Los botones
  de filtro (Hoy, Ayer, 7 días, Todo) usan `rounded-lg`, no `rounded-full`: un
  círculo con texto corto parece un avatar.
- Todo control con `focus:outline-none` lleva su reemplazo visible
  (`focus:ring-2 focus:ring-brand-600/30`); un cambio de color del borde no basta.
- Tablas que pasan a tarjetas: si no caben a 640 px (Cuadre diario, nueve
  columnas), la tarjeta se mantiene hasta `lg:`. En tabla, la etiqueta de cada
  fila queda `sr-only` porque el encabezado ya la nombra (`FilaProductoVenta`).
- Los conteos concuerdan en número: «1 registro», «2 registros».
- Toda animación tiene `motion-reduce:` (por ejemplo `motion-reduce:animate-none`).
- Íconos sin «baldosa» de color detrás (`rounded-xl bg-*` alrededor del ícono):
  el ícono va solo, en `text-brand-700` o el color del texto. Se mantienen los
  círculos con iniciales que identifican a una persona.
- Revisión automática: `npx unslop-anything detect frontend/src` (MIT). Los avisos
  `icon-tile` restantes en `lib/ui.ts` e `InputNumerico.tsx` son botones con
  borde, no baldosas, y el de `HistorialDespachos.tsx` es el círculo de iniciales;
  se aceptan (8 avisos al 2026-12-19). Referencias: `erkamyaman/unslop-anything` y
  `heydamir/unslop`.
- Objetivos táctiles de al menos 44 px (`min-h-11`), como en `inputCls` y los botones de `lib/ui.ts`.

---

## 10. Cómo extender

1. Revisa `lib/ui.ts` y `lib/catalog.ts` antes de crear clases nuevas.
2. Si necesitas un color no listado, defínelo en `@theme` de `index.css`, no
   uses un hex arbitrario.
3. Para nuevos iconos, agrega un `export function XxxIcon(props: IconProps)` en
   `components/icons.tsx`.
4. Respeta el patrón de `DomainModule` (ver `types/module.ts`) al añadir rutas.
5. Mantine ya no forma parte del proyecto: no importes `@mantine/*`.
6. Pruebas: Vitest + Testing Library con `vi.mock('@/lib/supabase')`, mensajes
   en español, patrón Arrange-Act-Assert.