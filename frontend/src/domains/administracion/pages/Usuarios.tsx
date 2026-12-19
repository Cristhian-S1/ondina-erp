import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../../context/auth-context'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import SucursalSelector from '../../../components/SucursalSelector'
import { obtenerSucursales } from '../../../lib/catalog'
import { btnPrimary, btnSecondary, cardCls, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import type { Role } from '../../../types'
import type { Usuario } from '../api'
import { useUsuarios } from '../hooks/useAdministracion'

const ROLES: { valor: Role; etiqueta: string }[] = [
  { valor: 'vendedor', etiqueta: 'Vendedor' },
  { valor: 'bodega', etiqueta: 'Bodega' },
  { valor: 'produccion', etiqueta: 'Producción' },
  { valor: 'administrador', etiqueta: 'Administrador' },
  { valor: 'dueno', etiqueta: 'Dueño (solo lectura)' },
]
const etiquetaRol = (r: Role) => ROLES.find((x) => x.valor === r)?.etiqueta ?? r

// Mirrors the Auth password policy in supabase/config.toml; the server checks it again.
const passwordValida = (p: string) => p.length >= 10 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)
const AYUDA_PASSWORD = 'Al menos 10 caracteres, con mayúsculas, minúsculas y números.'

type Gestion = ReturnType<typeof useUsuarios>

function FormularioUsuario({ usuario, gestion, esGlobal, sucursalPropia, onClose }: {
  usuario: Usuario | 'nuevo'; gestion: Gestion; esGlobal: boolean; sucursalPropia: string | null; onClose: () => void
}) {
  const inicial = usuario === 'nuevo' ? null : usuario
  const [form, setForm] = useState({
    nombres: inicial?.nombres ?? '', apellidos: inicial?.apellidos ?? '', rut: inicial?.rut ?? '',
    telefono: inicial?.telefono ?? '', rol: inicial?.rol ?? 'vendedor' as Role,
    sucursal: inicial ? inicial.sucursal_id ?? '' : sucursalPropia ?? '', email: '', password: '',
  })
  const mutacion = inicial ? gestion.actualizar : gestion.crear
  const sucursalOk = form.rol === 'dueno' ? !form.sucursal : form.rol === 'administrador' || !!form.sucursal
  const valido = !!form.nombres.trim() && !!form.apellidos.trim() && sucursalOk
    && (!!inicial || (/^\S+@\S+\.\S+$/.test(form.email.trim()) && passwordValida(form.password)))
  const set = (campo: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [campo]: e.target.value })

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!valido) return
    const datos = { nombres: form.nombres, apellidos: form.apellidos, rut: form.rut, telefono: form.telefono, rol: form.rol, sucursal_id: form.sucursal || null }
    if (inicial) gestion.actualizar.mutate({ id: inicial.id, datos }, { onSuccess: onClose })
    else gestion.crear.mutate({ ...datos, email: form.email, password: form.password }, { onSuccess: onClose })
  }

  return (
    <form className="space-y-4" onSubmit={enviar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>Nombres<input className={inputCls} value={form.nombres} maxLength={80} onChange={set('nombres')} /></label>
        <label className={labelCls}>Apellidos<input className={inputCls} value={form.apellidos} maxLength={80} onChange={set('apellidos')} /></label>
        <label className={labelCls}>RUT (opcional)<input className={inputCls} value={form.rut} maxLength={20} onChange={set('rut')} /></label>
        <label className={labelCls}>Teléfono (opcional)<input className={inputCls} value={form.telefono} maxLength={20} inputMode="tel" onChange={set('telefono')} /></label>
        <label className={labelCls}>Rol
          <select className={inputCls} value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as Role, sucursal: e.target.value === 'dueno' ? '' : form.sucursal })}>
            {ROLES.filter((r) => esGlobal || (r.valor !== 'administrador' && r.valor !== 'dueno')).map((r) => <option key={r.valor} value={r.valor}>{r.etiqueta}</option>)}
          </select>
        </label>
        {esGlobal && form.rol !== 'dueno' && <SucursalSelector value={form.sucursal} onChange={(id) => setForm({ ...form, sucursal: id })} />}
      </div>
      {form.rol === 'dueno' && <p className="text-xs text-slate-600">El dueño ve reportes y clientes de todas las sucursales, sin poder modificar nada.</p>}
      {esGlobal && form.rol === 'administrador' && !form.sucursal && <p className="text-xs text-slate-600">Sin sucursal = administración general (ve y gestiona todas las sucursales).</p>}
      {!inicial && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>Correo de acceso<input className={inputCls} type="email" autoComplete="off" value={form.email} onChange={set('email')} /></label>
          <label className={labelCls}>Contraseña inicial
            <input className={inputCls} type="text" autoComplete="new-password" value={form.password} onChange={set('password')} aria-describedby="ayuda-password" />
            <span id="ayuda-password" className="text-xs font-normal text-slate-500">{AYUDA_PASSWORD}</span>
          </label>
        </div>
      )}
      {mutacion.error && <p role="alert" className={errorBlockCls}>{mutacion.error.message}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={btnSecondary} onClick={onClose}>Cancelar</button>
        <button type="submit" className={btnPrimary} disabled={!valido || mutacion.isPending}>{mutacion.isPending ? 'Guardando...' : inicial ? 'Guardar cambios' : 'Crear usuario'}</button>
      </div>
    </form>
  )
}

function FormularioPassword({ usuario, gestion, onClose }: { usuario: Usuario; gestion: Gestion; onClose: () => void }) {
  const [clave, setClave] = useState('')
  const [listo, setListo] = useState(false)
  if (listo) return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">Contraseña cambiada. Entrégasela a {usuario.nombres} por un medio privado.</p>
      <div className="flex justify-end"><button type="button" className={btnPrimary} onClick={onClose}>Listo</button></div>
    </div>
  )
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (passwordValida(clave)) gestion.password.mutate({ id: usuario.id, clave }, { onSuccess: () => setListo(true) }) }}>
      <label className={labelCls}>Nueva contraseña
        <input className={inputCls} type="text" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} aria-describedby="ayuda-clave" />
        <span id="ayuda-clave" className="text-xs font-normal text-slate-500">{AYUDA_PASSWORD}</span>
      </label>
      {gestion.password.error && <p role="alert" className={errorBlockCls}>{gestion.password.error.message}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={btnSecondary} onClick={onClose}>Cancelar</button>
        <button type="submit" className={btnPrimary} disabled={!passwordValida(clave) || gestion.password.isPending}>{gestion.password.isPending ? 'Guardando...' : 'Cambiar contraseña'}</button>
      </div>
    </form>
  )
}

export default function Usuarios() {
  const { perfil } = useAuth()
  const esGlobal = !perfil?.sucursal_id
  const [filtroSucursal, setFiltroSucursal] = useState('')
  const gestion = useUsuarios(esGlobal ? filtroSucursal || undefined : undefined)
  const sucursales = useQuery({ queryKey: ['sucursales'], queryFn: obtenerSucursales })
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState<Usuario | 'nuevo' | null>(null)
  const [clave, setClave] = useState<Usuario | null>(null)
  const [estado, setEstado] = useState<Usuario | null>(null)
  const [aviso, setAviso] = useState('')

  const texto = busqueda.trim().toLowerCase()
  const lista = (gestion.lista.data ?? []).filter((u) => !texto || `${u.nombres} ${u.apellidos} ${u.email}`.toLowerCase().includes(texto))
  const nombreSucursal = (id: string | null) => id ? sucursales.data?.find((s) => s.id === id)?.nombre ?? 'Sucursal' : 'Todas (general)'

  function confirmarEstado() {
    if (!estado) return
    gestion.estado.mutate({ id: estado.id, activo: !estado.activo }, {
      onSuccess: (msg) => { setAviso(msg ?? ''); setEstado(null) },
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Usuarios</h1>
          <p className="mt-1 text-sm text-slate-600">
            {esGlobal ? 'Cuentas de todas las sucursales.' : 'Vendedores, bodega y producción de tu sucursal.'} Las cuentas no se borran: se desactivan y conservan su historial.
          </p>
        </div>
        <button type="button" className={btnPrimary} onClick={() => setEditando('nuevo')}>Nuevo usuario</button>
      </div>

      {aviso && <p role="status" className={errorBlockCls}>{aviso}</p>}

      <div className={`${cardCls} grid gap-4 p-4 sm:grid-cols-2`}>
        {esGlobal && <SucursalSelector value={filtroSucursal} onChange={setFiltroSucursal} />}
        <label className={labelCls}>Buscar<input className={inputCls} value={busqueda} placeholder="Nombre o correo" onChange={(e) => setBusqueda(e.target.value)} /></label>
      </div>

      {gestion.lista.isPending ? <EstadoVista variante="cargando" mensaje="Cargando usuarios..." />
        : gestion.lista.error ? <EstadoVista variante="error" mensaje={gestion.lista.error.message} onReintentar={() => void gestion.lista.refetch()} />
        : lista.length === 0 ? <EstadoVista variante="vacio" mensaje="No hay usuarios que coincidan." />
        : <ul className="grid gap-3 lg:grid-cols-2">{lista.map((u) => (
          <li key={u.id} className={`${cardCls} space-y-3 p-4 ${u.activo ? '' : 'border-dashed bg-slate-50!'}`}>
            <div>
              <p className="font-medium text-slate-900">{u.nombres} {u.apellidos}{u.id === perfil?.id ? ' (tú)' : ''}</p>
              <p className="break-all text-sm text-slate-600">{u.email}</p>
              <p className="text-sm text-slate-600">{etiquetaRol(u.rol)}, {nombreSucursal(u.sucursal_id)}{u.activo ? '' : ', inactivo'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnSecondary} onClick={() => setEditando(u)} aria-label={`Editar ${u.nombres} ${u.apellidos}`}>Editar</button>
              <button type="button" className={btnSecondary} onClick={() => { gestion.password.reset(); setClave(u) }} aria-label={`Cambiar contraseña de ${u.nombres} ${u.apellidos}`}>Contraseña</button>
              {u.id !== perfil?.id && (
                <button type="button" className={btnSecondary} onClick={() => { gestion.estado.reset(); setEstado(u) }}>{u.activo ? 'Desactivar' : 'Reactivar'}</button>
              )}
            </div>
          </li>))}</ul>}

      <Dialog open={!!editando} onClose={() => setEditando(null)} title={editando === 'nuevo' ? 'Nuevo usuario' : 'Editar usuario'}
        description={editando === 'nuevo' ? 'La persona entra con este correo y contraseña. No se envían correos.' : 'El correo de acceso no cambia.'}>
        {editando && <FormularioUsuario key={editando === 'nuevo' ? 'nuevo' : editando.id} usuario={editando} gestion={gestion}
          esGlobal={esGlobal} sucursalPropia={perfil?.sucursal_id ?? null} onClose={() => setEditando(null)} />}
      </Dialog>

      <Dialog open={!!clave} onClose={() => setClave(null)} title="Cambiar contraseña" description={clave ? `${clave.nombres} ${clave.apellidos}, ${clave.email}` : ''}>
        {clave && <FormularioPassword key={clave.id} usuario={clave} gestion={gestion} onClose={() => setClave(null)} />}
      </Dialog>

      <Dialog open={!!estado} onClose={() => setEstado(null)} title={estado?.activo ? 'Desactivar usuario' : 'Reactivar usuario'}
        description={estado?.activo
          ? 'No podrá iniciar sesión ni ver o registrar datos. Sus ventas, despachos y comisiones se conservan.'
          : 'Podrá volver a iniciar sesión con su contraseña actual.'}>
        {gestion.estado.error && <p role="alert" className={errorBlockCls}>{gestion.estado.error.message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={() => setEstado(null)}>Cancelar</button>
          <button type="button" className={btnPrimary} disabled={gestion.estado.isPending} onClick={confirmarEstado}>
            {gestion.estado.isPending ? 'Guardando...' : estado?.activo ? 'Desactivar' : 'Reactivar'}
          </button>
        </div>
      </Dialog>
    </div>
  )
}
