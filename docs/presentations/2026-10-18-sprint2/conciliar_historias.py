"""Reconcile every status against the verified master table, without editing sources."""
from pathlib import Path
import importlib.util,re,json,hashlib,collections
BASE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('builder',BASE/'generar_entrega.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
d=m.load_stories();raw=(BASE/'verificacion-estado.md').read_text()
rows=[]
master=raw.split('## 1. Tabla maestra')[1].split('## 2.')[0]
for line in master.splitlines():
    if re.match(r'\| HU-\d\d \|',line):
        cells=[x.strip() for x in line.strip('|').split('|')];rows.append(cells)
assert len(rows)==31
current={
1:'La pantalla Registrar venta permite registrar cliente, productos, cantidades, precios libres, medio de pago, descuento en pesos y observaciones. Los reintentos de registro están protegidos contra duplicados.',
2:'La pantalla Clientes permite crear clientes mediante un formulario. La revisión cerró la observación sobre el ámbito por vendedor y sucursal.',
3:'La pantalla Carga muestra los productos y cantidades asignados al vendedor y su disponibilidad.',
4:'La pantalla Clientes muestra la cartera asociada al vendedor. Las observaciones de actualización y estados de consulta quedaron cerradas.',
5:'La consulta de bidones vacíos no tiene pantalla disponible para el vendedor. Su alcance debe ratificarse antes de implementar.',
6:'No existe una pantalla de emisión de boletas o facturas. Los campos de diseño no constituyen una función entregada; el alcance documental debe definirse antes de integrar.',
7:'La pantalla Gastos registra los gastos de la jornada. En esta versión no permite adjuntar fotos ni otros comprobantes.',
8:'La pantalla Ranking de vendedores calcula el desempeño sobre ventas netas del descuento, con periodos según America/Santiago.',
9:'La pantalla Mi comisión consulta la comisión con reglas históricas: cada venta utiliza la regla vigente al vender y su monto neto después del descuento proporcional.',
10:'La sección de Administración todavía no dispone de un formulario operativo de gestión de usuarios. Es la prioridad más alta dentro del Sprint 2.',
11:'No existe una pantalla administrativa para consultar el historial completo del cliente.',
12:'No existe una pantalla administrativa con alertas y listado de clientes inactivos.',
13:'El administrador puede corregir devoluciones desde Bodega. La corrección general de registros, su anulación y la consulta de auditoría todavía no están disponibles como flujo completo.',
14:'La sección Reportes todavía no dispone del reporte de ventas requerido por esta historia.',
15:'Las reglas de comisión ya conservan su vigencia histórica, pero todavía no existe un formulario administrativo para configurarlas.',
16:'La sección Ubicaciones todavía no dispone de monitoreo GPS. Su activación requiere una decisión comercial y de privacidad.',
17:'Ventas y Bodega consultan el catálogo existente, pero falta una pantalla administrativa para mantenerlo.',
18:'Retirada del alcance el 2026-08-01. No se ofrece como función entregada ni como pendiente del Sprint 2. La necesidad queda registrada en los RF/RNF.',
19:'La pantalla Envases de Producción consulta los envases vacíos disponibles para planificar el envasado.',
20:'La pantalla Registrar producción permite registrar agua o hielo y sus cantidades, con efecto sobre las existencias.',
21:'La pantalla Historial permite consultar los registros de producción y filtrar la información.',
22:'La pantalla Indicadores presenta resultados de producción a partir de los registros existentes.',
23:'La pantalla Incidencias registra eventos descriptivos sin mover stock. Las mermas de producción tienen un formulario separado para las pérdidas cuantificadas.',
24:'La pantalla Stock consulta productos y envases. Las observaciones sobre actualización en tiempo real y estados de consulta quedaron cerradas en la revisión.',
25:'La pantalla Despachos registra la carga de un vendedor. El registro comprueba las cantidades disponibles y evita duplicar el despacho ante reintentos.',
26:'Ya existen reglas para la ventana de ajuste, pero falta la pantalla que permita al despachador agregar productos a un despacho registrado.',
27:'La pantalla Devoluciones registra los productos que vuelven. Productos y envases se guardan juntos como una sola operación completa para evitar registros a medias.',
28:'La pantalla Devoluciones registra los envases que vuelven, asociados al vendedor y su jornada, junto con los productos de la devolución.',
29:'Producción cuenta con un registro de mermas. Todavía falta el flujo específico de Bodega y Despacho y su cuadre de movimientos del día.',
30:'Retirada del alcance el 2026-08-01. La captura completa sin conexión y su sincronización automática no forman parte de la entrega vigente; la necesidad permanece registrada en RNF-01.',
31:'El acceso por credenciales y rol está implementado, incluida la recuperación y el restablecimiento de contraseña. Permanece una revisión de configuración de protección de acceso.'}
remaining={
1:'Sin pendiente específico de la historia en la verificación. Se mantiene la revisión transversal de operación.',
2:'Sin pendiente específico de la historia en la verificación.',3:'Sin pendiente específico de la historia; no se incluye consulta sin conexión.',4:'Sin pendiente específico de la historia en la verificación.',
5:'Ratificar la consulta y sus datos con el negocio; luego implementar la pantalla para el vendedor (Sprint 2).',
6:'Acordar el alcance de boletas y facturas antes de implementar cualquier integración, emisión o folio (Sprint 2).',
7:'Ratificar el respaldo requerido y completar la carga de comprobantes con acceso privado para usuarios autorizados (Sprint 2).',
8:'Sin pendiente específico de la historia en la verificación.',9:'Sin pendiente específico de la historia en la verificación.',
10:'Implementar el alta, la modificación, los roles y la desactivación de usuarios conservando el historial (Sprint 2, prioridad alta).',
11:'Implementar la pantalla de historial de compras del cliente y sus consultas autorizadas (Sprint 2).',
12:'Implementar las alertas, su periodo configurable y la consulta de clientes inactivos (Sprint 2).',
13:'Completar la corrección y anulación general con trazabilidad y un historial de cambios consultable (Sprint 2).',
14:'Implementar reportes y exportaciones para los usuarios autorizados, con filtros y periodos de negocio (Sprint 2).',
15:'Implementar la pantalla de reglas versionadas, con vigencias, validaciones y conservación del resultado histórico (Sprint 2).',
16:'Definir con el negocio la privacidad y los límites de seguimiento; implementar GPS solo después de esa decisión (Sprint 2).',
17:'Implementar la mantención del catálogo, la desactivación y la conservación de la historia (Sprint 2).',
18:'No corresponde implementar en el alcance vigente. Cualquier reincorporación requiere una nueva decisión.',
19:'Sin pendiente específico de la historia. Hay un ajuste de presentación móvil de Bodega pendiente, ajeno a esta HU.',
20:'Sin pendiente específico de la historia en la verificación.',
21:'Sin pendiente funcional de la HU; queda un ajuste de presentación móvil del historial dentro del pulido transversal.',
22:'Sin pendiente específico de la historia en la verificación.',23:'Sin pendiente específico de la historia; se mantiene la separación entre incidencias y mermas.',
24:'Sin pendiente funcional de la HU; queda un ajuste de presentación de un nombre en Stock dentro del pulido móvil transversal.',
25:'Sin pendiente específico de la historia en la verificación.',
26:'Implementar la pantalla de ajuste aditivo y verificar la ventana de 10 a 20 minutos, con 15 minutos por defecto (Sprint 2).',
27:'Sin pendiente específico de la historia en la verificación.',28:'Sin pendiente específico de la historia en la verificación.',
29:'Implementar el registro y cuadre de mermas específico para Bodega y Despacho (Sprint 2).',
30:'No corresponde implementar captura completa sin conexión. Una eventual reincorporación requiere una historia y una decisión nuevas.',
31:'Completar la revisión de límites de abuso, destinos permitidos de recuperación y autenticación adicional, según la decisión de seguridad. La recuperación de contraseña ya está entregada.'}
for cells in rows:
    hu,title,module,role,status,evidence,change=cells
    n=int(hu[3:]);assert status in m.STATES
    d[n].update(status=status,current=current[n],remaining=remaining[n],source_status=status,source_change=change)
# Retired stories have no individual numbered RF reference in the retained old source.
d[18]['title']='Cerrar jornada';d[30]['title']='Registrar operaciones sin conexión'
d[18]['refs']='RF/RNF históricos de cierre diario (sin referencia individual numerada conservada)'
d[30]['role']='Todos los roles operativos'
d[1]['criteria'][1]='El precio unitario puede ser distinto del precio de catálogo. '+d[1]['criteria'][1]
d[19]['remaining']='Sin pendiente específico de la historia en la verificación.'
# Preserve agreed scope instead of promising an undefined tax-document integration.
d[6]['description']='Como vendedor, quiero contar con el documento de venta que se acuerde para boletas y facturas, para entregar al cliente el respaldo definido por el negocio.'
d[6]['criteria']=['Antes de implementar, se debe acordar con el negocio el alcance de boletas y facturas y los requisitos de la integración.','El alcance aprobado debe precisar los datos del documento, su vinculación con la venta y su consulta posterior.','No se compromete emisión tributaria, folio ni una forma de entrega mientras esa definición esté pendiente.']
d[7]['criteria']=[('El gasto se considera como egreso de la jornada y en la consolidación de reportes de administración (HU-14), sin exigir el cierre automático retirado HU-18.' if 'HU-18' in c else c) for c in d[7]['criteria']]
d[7]['criteria'].append('Los comprobantes, cuando se entregue esa capacidad, deben quedar restringidos a los usuarios autorizados.')
d[1]['criteria'].append('Los formularios de venta no enviados se conservan localmente por usuario. El sistema avisa cuando la venta no se guardó y permite reintentar sin duplicarla; esto no equivale a captura completa sin conexión.')
d[16]['criteria'].insert(0,'La implementación queda condicionada a una decisión comercial que defina privacidad y límites del seguimiento GPS; no se activa por defecto.')
d[27]['criteria']=[('La devolución permite cuadrar lo despachado, vendido y devuelto de la jornada; no implica un cierre automático.' if 'HU-18' in c else c) for c in d[27]['criteria']]
d[27]['criteria'].append('Los productos y envases de una misma devolución se guardan en una sola operación: se completa todo o no se registra el movimiento. Un reintento no genera duplicados.')
d[28]['criteria'].append('Los productos y envases de una misma devolución se guardan juntos como una sola operación y un reintento no duplica el registro.')
d[29]['criteria']=[('La merma se asocia a la jornada correspondiente y al cuadre de sus movimientos del día, sin reactivar HU-18.' if 'HU-18' in c else c) for c in d[29]['criteria']]
d[31]['criteria'].append('Dado un usuario que necesita recuperar su acceso, cuando solicita el enlace de recuperación y establece una nueva contraseña válida, entonces puede volver a ingresar con sus credenciales.')
(BASE/'historias-conciliadas.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
record={'date':'2026-10-18','verification_source':'verificacion-estado.md','verification_sha256':hashlib.sha256((BASE/'verificacion-estado.md').read_bytes()).hexdigest(),'source_story_count':len(rows),'counts':dict(collections.Counter(v['status'] for v in d.values())),'retained_old_source_count':29,'retired_added':[18,30],'source_scope':'Repository evidence, not live production acceptance','sprint2_items':13,'sprint2_stories':12,'sprint2_extra':'HU-07 receipt follow-up','planned_sequence':'No proposed sequence represented as a documented dependency'}
(BASE/'conciliacion.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(record,ensure_ascii=False))
