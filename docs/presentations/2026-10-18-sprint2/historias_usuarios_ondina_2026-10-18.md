# Historias de usuario de Ondina

Estado del proyecto y plan Sprint 2

18-10-2026

![Logo de Ondina](../../../frontend/public/icon-512.png)

## Resumen ejecutivo

Ondina cuenta con funciones de ventas, bodega, producción y acceso por rol. La administración concentra buena parte del trabajo previsto para Sprint 2. Las funciones implementadas se presentan con sus límites actuales, para distinguir lo disponible de lo que todavía requiere completar o verificar.

Se conservan los 31 identificadores históricos: 29 historias siguen vigentes y 2 están retiradas. Completada: 15; Completada con observaciones: 2; Parcial: 3; Pendiente Sprint 2: 9; Retirada: 2. Estas categorías reflejan el estado de implementación revisado al 18-10-2026; no equivalen a una certificación de operación en producción.

Respecto del documento anterior, se elimina la promesa de operación completa sin conexión y de sincronización automática. La conectividad intermitente se atiende con mensajes claros y reintentos sin duplicar operaciones. HU-18 y HU-30 se conservan como retiradas desde el 01-08-2026; no se reintroduce el cierre diario automático.

El descuento de una venta es un monto en pesos chilenos. Las comisiones respetan la regla vigente al vender y el descuento proporcional de cada línea. La jornada se calcula según America/Santiago. Las incidencias descriptivas se separan de las mermas que sí reducen el stock.

Sprint 2 reúne 13 ítems: 12 historias por completar (9 pendientes y 3 parciales) más el respaldo de gastos de HU-07. Producción no tiene HU pendientes. La gestión de usuarios tiene prioridad alta; no hay fechas comprometidas ni una secuencia acordada entre módulos.

El acceso ya incluye recuperación y restablecimiento de contraseña. En esa área falta cerrar la revisión de configuración de protección; el comprobante de gastos es la otra observación que permanece abierta.

Cada ficha incluye rol, referencia de requerimiento, estado, capacidad actual, trabajo restante y criterios vigentes. En las historias pendientes, los criterios describen la entrega esperada; su inclusión no significa que la función ya esté disponible.

## Cómo leer los estados

- **Completada:** implementada según la revisión disponible.
- **Completada con observaciones:** disponible, con límites o verificaciones por cerrar.
- **Parcial:** existe una parte, pero faltan capacidades exigidas por la historia.
- **Pendiente Sprint 2:** entrega prevista, todavía incompleta o sin pantalla operativa.
- **Retirada:** fuera del alcance vigente; el identificador y la necesidad histórica se conservan.

## Diagramas de avance y plan

### Estado general de las historias

![Estado general de las historias](diagramas/estado-general.png)

### Alcance del Sprint 2

![Alcance del Sprint 2](diagramas/plan-sprint-2.png)

### Flujo del vendedor

![Flujo del vendedor](diagramas/modulo-vendedor.png)

### Flujo de bodega y despacho

![Flujo de bodega y despacho](diagramas/modulo-bodega.png)

### Flujo de producción

![Flujo de producción](diagramas/modulo-produccion.png)

## Ventas y clientes

### HU-01 Registrar venta

**Estado: Completada**

**Requerimiento asociado:** RF-01  
**Rol:** Vendedor

Como vendedor, quiero registrar una venta para un cliente con productos, cantidades, precios, medio de pago, un descuento total en pesos y observaciones, para respaldar lo vendido durante la ruta.

**Situación actual:** La pantalla Registrar venta permite registrar cliente, productos, cantidades, precios libres, medio de pago, descuento en pesos y observaciones. Los reintentos de registro están protegidos contra duplicados.

**Qué falta:** Sin pendiente específico de la historia en la verificación. Se mantiene la revisión transversal de operación.

**Criterios de aceptación vigentes**

- Dado que un vendedor autenticado, cuando selecciona un cliente, agrega al menos un producto con su cantidad y precio, indica el método de pago y confirma, entonces el sistema registra la venta almacenando automáticamente la fecha, hora y vendedor responsable (RNF-11, RNF-12).
- El precio unitario puede ser distinto del precio de catálogo. El descuento es un monto en pesos chilenos, igual o mayor que cero y nunca superior al subtotal de la venta. Los cupones con reglas por cliente quedan fuera del alcance actual.
- El sistema advierte y bloquea el registro si faltan campos obligatorios: cliente, al menos un producto con cantidad y método de pago (RNF-25).
- Al confirmarse, la venta descuenta automáticamente los productos de la carga asignada al vendedor.
- La venta queda disponible para la administración al guardarse correctamente. Con conectividad intermitente, se informa el resultado y se permite reintentar sin duplicar la operación; no se promete captura sin conexión ni sincronización automática.
- Una vez registrada, la venta no puede ser modificada ni eliminada por el vendedor; solo el administrador puede corregirla dejando trazabilidad (RNF-10, RNF-14).
- Los formularios de venta no enviados se conservan localmente por usuario. El sistema avisa cuando la venta no se guardó y permite reintentar sin duplicarla; esto no equivale a captura completa sin conexión.

### HU-02 Registrar cliente

**Estado: Completada**

**Requerimiento asociado:** RF-02  
**Rol:** Vendedor / Administrador

Como vendedor o administrador, quiero registrar nuevos clientes con sus datos de identificación y contacto, para mantener la cartera de clientes actualizada y disponible para las ventas en ruta.

**Situación actual:** La pantalla Clientes permite crear clientes mediante un formulario. La revisión cerró la observación sobre el ámbito por vendedor y sucursal.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un vendedor o administrador autenticado, cuando ingresa los datos del nuevo cliente y confirma, entonces el sistema crea la ficha del cliente y la deja disponible para asociar ventas.
- La ficha debe incluir al menos: nombre completo, contacto, dirección, número del local y tipo de cliente (mayorista, minorista u ocasional).
- El sistema valida que los campos obligatorios estén completos antes de guardar (RNF-25).
- El cliente registrado por un vendedor queda asociado a la ruta/cartera de ese vendedor.
- El vendedor no puede editar la ficha una vez registrada; solo el administrador puede modificarla (RNF-10).

### HU-03 Consultar carga asignada

**Estado: Completada**

**Requerimiento asociado:** RF-17  
**Rol:** Vendedor

Como vendedor, quiero consultar los productos y cantidades asignados a mi ruta, para conocer mi disponibilidad real antes y durante la jornada de venta.

**Situación actual:** La pantalla Carga muestra los productos y cantidades asignados al vendedor y su disponibilidad.

**Qué falta:** Sin pendiente específico de la historia; no se incluye consulta sin conexión.

**Criterios de aceptación vigentes**

- Dado un vendedor autenticado con un despacho registrado, cuando accede a su carga, entonces el sistema muestra el detalle de productos y cantidades cargadas, actualizado con las ventas ya realizadas.
- El vendedor solo puede visualizar su propia carga, no la de otros vendedores (RNF-08).
- La consulta requiere conexión. Si no se puede actualizar, se informa el problema; no se promete una copia disponible sin conexión.

### HU-04 Consultar clientes de la ruta

**Estado: Completada**

**Requerimiento asociado:** RF-18  
**Rol:** Vendedor

Como vendedor, quiero visualizar los clientes asociados a mi ruta, para planificar mis visitas y gestionar mi cartera sin acceder a clientes de otros vendedores.

**Situación actual:** La pantalla Clientes muestra la cartera asociada al vendedor. Las observaciones de actualización y estados de consulta quedaron cerradas.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un vendedor autenticado, cuando accede a su ruta, entonces el sistema muestra la lista de clientes asignados con sus datos principales (nombre, dirección, contacto).
- El vendedor solo visualiza los clientes de su propia cartera (RNF-08).
- La lista refleja de inmediato los clientes nuevos registrados por el vendedor.

### HU-05 Consultar bidones vacíos

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-19  
**Rol:** Vendedor

Como vendedor, quiero consultar la cantidad de bidones vacíos registrados durante mi ruta, para controlar los envases recuperados que debo devolver al finalizar la jornada.

**Situación actual:** La consulta de bidones vacíos no tiene pantalla disponible para el vendedor. Su alcance debe ratificarse antes de implementar.

**Qué falta:** Ratificar la consulta y sus datos con el negocio; luego implementar la pantalla para el vendedor (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un vendedor autenticado, cuando consulta los bidones vacíos, entonces el sistema muestra la cantidad acumulada durante su jornada.
- El contador es consistente con los envases registrados en las ventas y devoluciones de la ruta.
- El vendedor solo visualiza los envases de su propia ruta (RNF-08).

### HU-06 Generar boleta o factura

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-20  
**Rol:** Vendedor

Como vendedor, quiero contar con el documento de venta que se acuerde para boletas y facturas, para entregar al cliente el respaldo definido por el negocio.

**Situación actual:** No existe una pantalla de emisión de boletas o facturas. Los campos de diseño no constituyen una función entregada; el alcance documental debe definirse antes de integrar.

**Qué falta:** Acordar el alcance de boletas y facturas antes de implementar cualquier integración, emisión o folio (Sprint 2).

**Criterios de aceptación vigentes**

- Antes de implementar, se debe acordar con el negocio el alcance de boletas y facturas y los requisitos de la integración.
- El alcance aprobado debe precisar los datos del documento, su vinculación con la venta y su consulta posterior.
- No se compromete emisión tributaria, folio ni una forma de entrega mientras esa definición esté pendiente.

### HU-07 Registrar gasto extra

**Estado: Completada con observaciones**

**Requerimiento asociado:** RF-21  
**Rol:** Vendedor

Como vendedor, quiero registrar el monto y motivo de un gasto de la jornada y contar con su respaldo, para justificar los egresos sin mezclarlos con los ingresos de ventas.

**Situación actual:** La pantalla Gastos registra los gastos de la jornada. En esta versión no permite adjuntar fotos ni otros comprobantes.

**Qué falta:** Ratificar el respaldo requerido y completar la carga de comprobantes con acceso privado para usuarios autorizados (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un vendedor autenticado, cuando ingresa el monto, el motivo del gasto y adjunta la foto o documento de respaldo, cuando se entregue esa capacidad en Sprint 2, entonces el sistema registra el gasto asociado a su jornada con fecha y hora (RNF-11, RNF-12).
- El sistema permite adjuntar una imagen como comprobante (foto de boleta, vale de combustible u otro documento).
- El sistema advierte si falta el monto o el motivo del gasto (RNF-25).
- El gasto se considera como egreso de la jornada y en la consolidación de reportes de administración (HU-14), sin exigir el cierre automático retirado HU-18.
- El gasto no puede ser modificado ni eliminado por el vendedor una vez registrado (RNF-10, RNF-14).
- Los comprobantes, cuando se entregue esa capacidad, deben quedar restringidos a los usuarios autorizados.

### HU-08 Visualizar ranking de vendedores

**Estado: Completada**

**Requerimiento asociado:** RF-22  
**Rol:** Vendedor / Administrador

Como vendedor, quiero visualizar el ranking de vendedores según ventas o desempeño, para conocer mi posición dentro del equipo y fomentar la competencia interna.

**Situación actual:** La pantalla Ranking de vendedores calcula el desempeño sobre ventas netas del descuento, con periodos según America/Santiago.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un usuario autenticado, cuando accede al ranking, entonces el sistema muestra la lista ordenada de vendedores según sus ventas o desempeño del periodo seleccionado.
- El ranking se calcula automáticamente a partir de las ventas registradas en el sistema.
- El ranking muestra posiciones y resultados agregados, sin exponer el detalle de clientes ni de ventas individuales de otros vendedores (RNF-08).
- El desempeño utiliza montos netos después del descuento prorrateado por línea, con los periodos definidos según la hora de Chile continental (America/Santiago).

### HU-09 Visualizar mi comisión

**Estado: Completada**

**Requerimiento asociado:** RF-26  
**Rol:** Vendedor

Como vendedor, quiero que el sistema calcule y muestre automáticamente mi comisión durante la jornada, para conocer mi ganancia acumulada según lo vendido.

**Situación actual:** La pantalla Mi comisión consulta la comisión con reglas históricas: cada venta utiliza la regla vigente al vender y su monto neto después del descuento proporcional.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un vendedor autenticado con ventas registradas, cuando consulta su comisión, entonces el sistema muestra el monto calculado según las reglas de comisión vigentes por tipo de producto.
- El cálculo se actualiza automáticamente con cada venta registrada.
- El vendedor solo visualiza su propia comisión (RNF-08).
- Cada venta conserva la regla de comisión vigente al vender. La base es el monto neto por línea después del descuento prorrateado; una regla nueva no recalcula ventas anteriores.

## Administración

### HU-10 Gestionar usuarios

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-03  
**Rol:** Administrador

Como administrador, quiero crear, modificar, habilitar y deshabilitar usuarios, para controlar el acceso al sistema según el rol de cada trabajador.

**Situación actual:** La sección de Administración todavía no dispone de un formulario operativo de gestión de usuarios. Es la prioridad más alta dentro del Sprint 2.

**Qué falta:** Implementar el alta, la modificación, los roles y la desactivación de usuarios conservando el historial (Sprint 2, prioridad alta).

**Criterios de aceptación vigentes**

- Dado un administrador autenticado, cuando crea un usuario indicando nombre, credenciales y rol (Vendedor, Bodega/Despacho, Producción o Administrador), entonces el sistema habilita el acceso con las funcionalidades propias de ese rol (RNF-07, RNF-08).
- El administrador puede modificar datos, cambiar el rol y deshabilitar usuarios sin eliminarlos, conservando su historial de registros.
- Un usuario deshabilitado no puede ingresar al sistema, pero sus registros históricos se conservan (RNF-14).
- El sistema permite incorporar nuevos usuarios sin rediseño, soportando el crecimiento del equipo (de 4 a 6 vendedores el próximo año) (RNF-16).

### HU-11 Consultar historial del cliente

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-04  
**Rol:** Administrador

Como administrador, quiero consultar las ventas, visitas y movimientos históricos asociados a cada cliente, para conocer su comportamiento y respaldar decisiones comerciales.

**Situación actual:** No existe una pantalla administrativa para consultar el historial completo del cliente.

**Qué falta:** Implementar la pantalla de historial de compras del cliente y sus consultas autorizadas (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un administrador autenticado, cuando selecciona un cliente y accede a su historial, entonces el sistema muestra las ventas, visitas y movimientos registrados, ordenados por fecha.
- El historial incluye montos, productos, cantidades y el vendedor que atendió cada operación.
- El historial es de solo lectura; las correcciones se realizan sobre los registros originales mediante HU-13.

### HU-12 Recibir alertas de clientes inactivos

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-05  
**Rol:** Administrador

Como administrador, quiero recibir alertas de los clientes que no han comprado durante un periodo determinado, para contactarlos y averiguar el motivo de la inactividad (mal servicio, pérdida frente a la competencia, etc.).

**Situación actual:** No existe una pantalla administrativa con alertas y listado de clientes inactivos.

**Qué falta:** Implementar las alertas, su periodo configurable y la consulta de clientes inactivos (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un cliente que supera el periodo configurado sin compras, cuando el sistema detecta la inactividad, entonces genera una alerta visible para el administrador.
- El periodo de inactividad es configurable (por defecto, una semana) (RNF-26).
- La alerta identifica al cliente, su vendedor asignado y la fecha de su última compra.
- El administrador puede revisar el listado completo de clientes inactivos.

### HU-13 Modificar registros con trazabilidad

**Estado: Parcial**

**Requerimiento asociado:** RF-23  
**Rol:** Administrador

Como administrador, quiero corregir registros ingresados por otros usuarios (ventas, despachos, producción, gastos), dejando trazabilidad de cada modificación, para mantener la información confiable sin perder el historial de cambios.

**Situación actual:** El administrador puede corregir devoluciones desde Bodega. La corrección general de registros, su anulación y la consulta de auditoría todavía no están disponibles como flujo completo.

**Qué falta:** Completar la corrección y anulación general con trazabilidad y un historial de cambios consultable (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un administrador autenticado, cuando modifica un registro ya ingresado y confirma la corrección, entonces el sistema guarda el cambio conservando el valor anterior, el valor nuevo, la fecha/hora y el usuario que modificó (RNF-12, RNF-13).
- Ningún otro rol puede modificar registros cerrados; los intentos son bloqueados por el sistema (RNF-10).
- Los registros operacionales no se eliminan físicamente: solo se anulan o corrigen dejando trazabilidad (RNF-14).
- El historial de modificaciones de cada registro es consultable (RNF-13).

### HU-14 Visualizar reportes de ventas

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-24  
**Rol:** Administrador

Como administrador, quiero consultar reportes generales y detallados de ventas según parámetros como fecha, vendedor y producto, para monitorear los ingresos del negocio en tiempo real desde cualquier dispositivo.

**Situación actual:** La sección Reportes todavía no dispone del reporte de ventas requerido por esta historia.

**Qué falta:** Implementar reportes y exportaciones para los usuarios autorizados, con filtros y periodos de negocio (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un administrador autenticado, cuando selecciona los parámetros de consulta (rango de fechas, vendedor, producto), entonces el sistema muestra el reporte con totales y detalle de ventas (RNF-21).
- El reporte diario refleja los ingresos en tiempo real a medida que los vendedores registran ventas (RNF-03).
- Los reportes consolidan información diaria, semanal y mensual.
- El reporte es accesible desde computador, tablet o teléfono (RNF-05, RNF-24).

### HU-15 Configurar comisiones

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-25  
**Rol:** Administrador

Como administrador, quiero definir porcentajes, montos y reglas para el cálculo de comisiones, para ajustar los incentivos del equipo sin modificar el código del sistema.

**Situación actual:** Las reglas de comisión ya conservan su vigencia histórica, pero todavía no existe un formulario administrativo para configurarlas.

**Qué falta:** Implementar la pantalla de reglas versionadas, con vigencias, validaciones y conservación del resultado histórico (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un administrador autenticado, cuando modifica los porcentajes o montos de comisión (por ejemplo, por tipo de producto: bidón, hielo) y guarda, entonces el sistema aplica las nuevas reglas en los cálculos posteriores (RNF-26).
- Los cambios de configuración no requieren modificación de código ni redespliegue.
- Las comisiones calculadas con anterioridad conservan las reglas vigentes al momento de su cálculo.
- Los porcentajes van de 0 a 100 y las vigencias para un mismo tipo de producto no se superponen. El cambio se aplica a ventas futuras y conserva los resultados históricos.

### HU-16 Monitorear vendedores en terreno

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-27  
**Rol:** Administrador

Como administrador, quiero visualizar la ubicación de los vendedores mediante GPS durante la jornada, para supervisar la operación en tiempo real.

**Situación actual:** La sección Ubicaciones todavía no dispone de monitoreo GPS. Su activación requiere una decisión comercial y de privacidad.

**Qué falta:** Definir con el negocio la privacidad y los límites de seguimiento; implementar GPS solo después de esa decisión (Sprint 2).

**Criterios de aceptación vigentes**

- La implementación queda condicionada a una decisión comercial que defina privacidad y límites del seguimiento GPS; no se activa por defecto.
- Dado un administrador autenticado, cuando accede al monitoreo, entonces el sistema muestra en un mapa la última ubicación conocida de cada vendedor activo.
- La ubicación se actualiza periódicamente durante la jornada, cuando el dispositivo dispone de conexión.
- Solo el administrador tiene acceso a esta funcionalidad (RNF-08).

### HU-17 Gestionar catálogo de productos

**Estado: Pendiente Sprint 2**

**Requerimiento asociado:** RF-28  
**Rol:** Administrador

Como administrador, quiero mantener un catálogo único de productos (tipos de bidón, agua y hielo), para asegurar que todos los módulos registren operaciones con los mismos productos y precios base.

**Situación actual:** Ventas y Bodega consultan el catálogo existente, pero falta una pantalla administrativa para mantenerlo.

**Qué falta:** Implementar la mantención del catálogo, la desactivación y la conservación de la historia (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un administrador autenticado, cuando crea, edita o desactiva un producto del catálogo (nombre, tipo, precio base), entonces el cambio queda disponible para los módulos de ventas, despacho y producción.
- El catálogo es único y centralizado: todos los registros del sistema referencian productos del catálogo (RNF-29).
- Un producto con movimientos asociados no se elimina; solo puede desactivarse (RNF-14).

### HU-18 Cerrar jornada

**Estado: Retirada**

**Requerimiento asociado:** RF/RNF históricos de cierre diario (sin referencia individual numerada conservada)  
**Rol:** Administrador

Historia retirada del alcance el 2026-08-01. La necesidad de negocio permanece registrada en los RF/RNF; este documento conserva el identificador sin reactivar su entrega.

**Situación actual:** Retirada del alcance el 2026-08-01. No se ofrece como función entregada ni como pendiente del Sprint 2. La necesidad queda registrada en los RF/RNF.

**Qué falta:** No corresponde implementar en el alcance vigente. Cualquier reincorporación requiere una nueva decisión.

**Criterios de aceptación vigentes**

- No forma parte de los compromisos de entrega vigentes. Cualquier reincorporación requiere una nueva decisión de alcance.

## Producción

### HU-19 Consultar envases vacíos disponibles

**Estado: Completada**

**Requerimiento asociado:** RF-06  
**Rol:** Producción

Como encargado de producción, quiero conocer la cantidad de envases vacíos disponibles, para planificar la producción de agua según la capacidad real de envasado.

**Situación actual:** La pantalla Envases de Producción consulta los envases vacíos disponibles para planificar el envasado.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un usuario de producción autenticado, cuando accede a envases vacíos, entonces el sistema muestra la cantidad disponible actualizada.
- La cantidad se actualiza automáticamente con cada devolución de envases registrada y con cada registro de producción.

### HU-20 Registrar producción

**Estado: Completada**

**Requerimiento asociado:** RF-07  
**Rol:** Producción

Como encargado de producción, quiero registrar la producción de agua y hielo (incluyendo cada descarga de hielo de ~50 unidades), para que el stock de bodega aumente automáticamente y la administración vea en tiempo real cuánto se produce.

**Situación actual:** La pantalla Registrar producción permite registrar agua o hielo y sus cantidades, con efecto sobre las existencias.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un usuario de producción autenticado, cuando registra una producción indicando producto y cantidad (o una descarga de hielo), entonces el sistema suma automáticamente esas unidades al stock de bodega.
- Cada registro almacena fecha, hora y usuario responsable (RNF-11, RNF-12).
- La producción registrada se refleja en tiempo real para el administrador (RNF-03).
- El registro no puede ser modificado ni eliminado por producción una vez ingresado; solo el administrador puede corregirlo (RNF-10, RNF-14).

### HU-21 Consultar historial de producción

**Estado: Completada**

**Requerimiento asociado:** RF-08  
**Rol:** Producción

Como encargado de producción, quiero revisar los registros históricos de producción, para verificar lo fabricado en jornadas anteriores.

**Situación actual:** La pantalla Historial permite consultar los registros de producción y filtrar la información.

**Qué falta:** Sin pendiente funcional de la HU; queda un ajuste de presentación móvil del historial dentro del pulido transversal.

**Criterios de aceptación vigentes**

- Dado un usuario de producción autenticado, cuando accede al historial y filtra por fecha o producto, entonces el sistema muestra los registros de producción ordenados cronológicamente.
- El historial es de solo lectura para el rol producción (RNF-10).

### HU-22 Visualizar indicadores de producción

**Estado: Completada**

**Requerimiento asociado:** RF-09  
**Rol:** Producción

Como encargado de producción, quiero visualizar indicadores y reportes de producción, para evaluar el rendimiento de la fabricación y anticipar necesidades.

**Situación actual:** La pantalla Indicadores presenta resultados de producción a partir de los registros existentes.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un usuario de producción autenticado, cuando accede a los indicadores, entonces el sistema muestra métricas de producción (totales por periodo y por producto) calculadas a partir de los registros.
- Los indicadores se actualizan con cada nuevo registro de producción (RNF-03).

### HU-23 Registrar incidencias

**Estado: Completada**

**Requerimiento asociado:** RF-10  
**Rol:** Producción

Como encargado de producción, quiero registrar incidencias descriptivas por separado de las mermas, para dejar constancia de los problemas sin alterar existencias cuando no existe una pérdida de producto.

**Situación actual:** La pantalla Incidencias registra eventos descriptivos sin mover stock. Las mermas de producción tienen un formulario separado para las pérdidas cuantificadas.

**Qué falta:** Sin pendiente específico de la historia; se mantiene la separación entre incidencias y mermas.

**Criterios de aceptación vigentes**

- Dado un usuario de producción autenticado, cuando ingresa la descripción de la incidencia y confirma, entonces el sistema la registra con fecha, hora y responsable (RNF-11, RNF-12).
- Las incidencias quedan asociadas a la jornada de producción y son visibles para el administrador.
- Una incidencia describe un evento y no mueve stock. Una merma identifica producto, cantidad perdida y motivo, y descuenta existencias por un flujo separado.

## Bodega y despacho

### HU-24 Consultar stock

**Estado: Completada**

**Requerimiento asociado:** RF-11  
**Rol:** Bodega / Despacho

Como despachador, quiero consultar el stock disponible de productos y envases, para saber cuánto puedo asignar a cada vendedor, especialmente en temporada alta.

**Situación actual:** La pantalla Stock consulta productos y envases. Las observaciones sobre actualización en tiempo real y estados de consulta quedaron cerradas en la revisión.

**Qué falta:** Sin pendiente funcional de la HU; queda un ajuste de presentación de un nombre en Stock dentro del pulido móvil transversal.

**Criterios de aceptación vigentes**

- Dado un despachador autenticado, cuando accede al stock, entonces el sistema muestra las cantidades disponibles por producto y envase.
- El stock se actualiza automáticamente: suma con producción y devoluciones; resta con despachos y mermas (RNF-03).

### HU-25 Registrar despacho

**Estado: Completada**

**Requerimiento asociado:** RF-12  
**Rol:** Bodega / Despacho

Como despachador, quiero registrar los productos entregados a cada vendedor al comenzar su ruta, para que el stock se descuente automáticamente y quede constancia digital de la carga asignada.

**Situación actual:** La pantalla Despachos registra la carga de un vendedor. El registro comprueba las cantidades disponibles y evita duplicar el despacho ante reintentos.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un despachador autenticado, cuando selecciona el vendedor, indica productos y cantidades entregadas y confirma, entonces el sistema registra el despacho con fecha, hora de salida y responsable, y descuenta automáticamente las cantidades del stock de bodega (RNF-11, RNF-12).
- El sistema valida que las cantidades despachadas no superen el stock disponible (RNF-25).
- El despacho queda asignado como carga del vendedor, visible para él (HU-03).
- El despacho registrado no puede eliminarse; solo es ajustable dentro de la ventana de ajuste (HU-26) o corregible por el administrador (RNF-14).

### HU-26 Modificar despacho dentro de la ventana de ajuste

**Estado: Parcial**

**Requerimiento asociado:** RF-13, RNF-15  
**Rol:** Bodega / Despacho

Como despachador, quiero agregar productos a un despacho durante su ventana de ajuste, para registrar cargas de último minuto con trazabilidad.

**Situación actual:** Ya existen reglas para la ventana de ajuste, pero falta la pantalla que permita al despachador agregar productos a un despacho registrado.

**Qué falta:** Implementar la pantalla de ajuste aditivo y verificar la ventana de 10 a 20 minutos, con 15 minutos por defecto (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un despacho registrado dentro del plazo de ajuste, cuando el despachador agrega productos adicionales y confirma, entonces el sistema suma las cantidades al despacho y las descuenta del stock.
- La ventana es configurable entre 10 y 20 minutos, con 15 minutos por defecto. El servidor valida el plazo y rechaza ajustes fuera de la ventana.
- La ventana solo permite sumar productos; no se puede restar ni editar lo ya registrado.
- Cada ajuste queda registrado con fecha, hora y responsable (RNF-11, RNF-12, RNF-13).

### HU-27 Registrar devolución de productos

**Estado: Completada**

**Requerimiento asociado:** RF-14  
**Rol:** Bodega / Despacho

Como despachador, quiero registrar los productos no vendidos que el vendedor devuelve al finalizar la ruta, para reingresarlos al stock y cuadrar la jornada del vendedor.

**Situación actual:** La pantalla Devoluciones registra los productos que vuelven. Productos y envases se guardan juntos como una sola operación completa para evitar registros a medias.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un vendedor que finaliza su ruta, cuando el despachador registra los productos devueltos y confirma, entonces el sistema reingresa las cantidades al stock de bodega y las asocia a la jornada del vendedor.
- La devolución permite cuadrar lo despachado, vendido y devuelto de la jornada; no implica un cierre automático.
- Los productos y envases de una misma devolución se guardan en una sola operación: se completa todo o no se registra el movimiento. Un reintento no genera duplicados.

### HU-28 Registrar devolución de envases

**Estado: Completada**

**Requerimiento asociado:** RF-15  
**Rol:** Bodega / Despacho

Como despachador, quiero registrar los envases vacíos devueltos por cada vendedor, para mantener actualizado el inventario de envases disponibles para producción.

**Situación actual:** La pantalla Devoluciones registra los envases que vuelven, asociados al vendedor y su jornada, junto con los productos de la devolución.

**Qué falta:** Sin pendiente específico de la historia en la verificación.

**Criterios de aceptación vigentes**

- Dado un vendedor que finaliza su ruta, cuando el despachador registra los envases vacíos devueltos y confirma, entonces el sistema suma las cantidades al inventario de envases vacíos disponibles.
- La devolución queda asociada al vendedor y a su jornada, con fecha, hora y responsable (RNF-11, RNF-12).
- Los productos y envases de una misma devolución se guardan juntos como una sola operación y un reintento no duplica el registro.

### HU-29 Registrar mermas

**Estado: Parcial**

**Requerimiento asociado:** RF-16  
**Rol:** Bodega / Despacho

Como despachador, quiero registrar los productos dañados, perdidos o no aptos para la venta, para que el sistema refleje con precisión cuánto se vendió, cuánto se perdió y cuánto queda realmente en stock.

**Situación actual:** Producción cuenta con un registro de mermas. Todavía falta el flujo específico de Bodega y Despacho y su cuadre de movimientos del día.

**Qué falta:** Implementar el registro y cuadre de mermas específico para Bodega y Despacho (Sprint 2).

**Criterios de aceptación vigentes**

- Dado un despachador autenticado, cuando registra una merma indicando producto, cantidad y motivo, entonces el sistema descuenta las unidades del stock disponible sin reingresarlas.
- El motivo de la merma es obligatorio (por ejemplo: bidón roto, bolsa de hielo rota) (RNF-25).
- La merma se asocia a la jornada correspondiente y al cuadre de sus movimientos del día, sin reactivar HU-18.

## Autenticación

### HU-30 Registrar operaciones sin conexión

**Estado: Retirada**

**Requerimiento asociado:** RNF-01  
**Rol:** Todos los roles operativos

Historia retirada del alcance el 2026-08-01. La necesidad de negocio permanece registrada en los RF/RNF; este documento conserva el identificador sin reactivar su entrega.

**Situación actual:** Retirada del alcance el 2026-08-01. La captura completa sin conexión y su sincronización automática no forman parte de la entrega vigente; la necesidad permanece registrada en RNF-01.

**Qué falta:** No corresponde implementar captura completa sin conexión. Una eventual reincorporación requiere una historia y una decisión nuevas.

**Criterios de aceptación vigentes**

- No forma parte de los compromisos de entrega vigentes. Cualquier reincorporación requiere una nueva decisión de alcance.

### HU-31 Ingresar al sistema con credenciales y rol

**Estado: Completada con observaciones**

**Requerimiento asociado:** RNF-07, RNF-08  
**Rol:** Todos los roles

Como usuario, quiero ingresar al sistema con mis credenciales personales y acceder únicamente a las funciones de mi rol, para proteger la información del negocio y evitar manipulaciones.

**Situación actual:** El acceso por credenciales y rol está implementado, incluida la recuperación y el restablecimiento de contraseña. Permanece una revisión de configuración de protección de acceso.

**Qué falta:** Completar la revisión de límites de abuso, destinos permitidos de recuperación y autenticación adicional, según la decisión de seguridad. La recuperación de contraseña ya está entregada.

**Criterios de aceptación vigentes**

- Dado un usuario habilitado, cuando ingresa credenciales válidas, entonces el sistema le da acceso solo a las funcionalidades permitidas para su rol (Vendedor, Bodega/Despacho, Producción o Administrador).
- Dado un usuario con credenciales inválidas o deshabilitado, cuando intenta ingresar, entonces el sistema rechaza el acceso.
- Cada acción realizada queda asociada al usuario autenticado (RNF-12).
- Dado un usuario que necesita recuperar su acceso, cuando solicita el enlace de recuperación y establece una nueva contraseña válida, entonces puede volver a ingresar con sus credenciales.

## Base de la actualización

Documento original de historias, decisiones de producto ratificadas el 13-10-2026 y verificación del estado del proyecto del 18-10-2026. Los estados y los pendientes de este documento se concilian con esa verificación.
