# Evaluación del frontend, 2026-12-22

## Resumen

El frontend es claro, coherente y fácil de aprender. No parece una plantilla genérica: tiene paleta propia, jerarquía estable y textos concretos. Lo que falta mejorar es sobre todo **esfuerzo de uso**, no estética: vender varios productos desde el celular exige demasiado desplazamiento y administración repite selecciones en cada pantalla.

| Criterio | Nota (1 a 5) | Motivo |
| --- | --- | --- |
| Intuitivo | 4 | Una acción principal por pantalla y nombres claros. Resta la sucursal que hay que elegir de nuevo en varias pantallas. |
| Agradable | 4 | Colores del logo, buen contraste y espacios regulares. El inicio de administración queda vacío. |
| Fácil | 3,5 | Los errores dicen qué corregir. La venta en celular es larga. |
| Consistente | 3,5 | Buen sistema base, con diferencias en botones, términos y ubicación de filtros. |
| Accesible | 4,5 | Solo dos tipos de aviso automático, ninguno grave. |

Las notas son un juicio de diseño, no una medición. No hubo pruebas con usuarios reales.

## Qué se probó

- Compilación de `develop` contra Supabase **local** con datos sintéticos. No se escribió en producción.
- 31 rutas por rol (vendedor, bodega, producción y administración global) en 390 y 1280 px: 62 vistas (4 de ellas, `/ventas` y `/ventas/dia` como vendedor, redirigen al inicio, como corresponde). Además, 10 rutas en 320, 768, 844 (horizontal) y 1920 px.
- Flujos completos: venta, pedido, merma y producción. Validaciones de cliente, gasto, despacho y venta sobre la carga disponible. Apertura de ficha, devolución y desactivación de usuario.
- axe-core en las 62 vistas y detector de `impeccable` sobre `frontend/src`.

| Resultado | Valor |
| --- | --- |
| Desborde horizontal de la página | 0 |
| Controles de menos de 40 px en el contenido | 0 |
| Excepciones de JavaScript | 0 |
| Hallazgos del detector de `impeccable` | 0 |
| Avisos de axe | 2 tipos: encabezado de tabla vacío (leve) y región repetida `#menu-lateral` (moderado) |

Realtime estaba apagado en el entorno local, así que las actualizaciones en vivo no se probaron.

## Qué funciona bien

- **Una tarea principal por rol** en el inicio, como botón grande.
- **Errores junto al campo**, con el foco en el primero y mensajes útiles: «No puedes vender 9999 de Bidón POL: solo tienes 21 en carga».
- **Total y confirmación siempre visibles** al vender en celular.
- **Diálogos accesibles**: Escape cierra y el foco vuelve al botón que los abrió (comprobado en «Nuevo cliente»).
- **Tablas convertidas en tarjetas** en pantallas pequeñas.

## Mejoras propuestas

### P1: corregir primero

> Los puntos 1, 2 y 3 se corrigieron el 2026-12-22, después de esta evaluación.

1. **La barra «Confirmar venta» tapa «Cerrar sesión» en celular.** Al abrir el menú en Registrar venta, la barra inferior queda por encima. Ambos usan `z-40` (`ResumenFormularioVenta.tsx:27`, `DashboardLayout.tsx:139`). *Propuesta:* bajar la barra a `z-10`.
2. **Desactivar un usuario no dice a quién.** El diálogo muestra «Desactivar usuario» sin nombre y su botón es azul, igual que una acción normal (`Usuarios.tsx:174`). *Propuesta:* «Desactivar a Bruno Díaz» y botón rojo con borde, el estilo de `ui.ts` para acciones reversibles.
3. **El borrador de venta se recupera sin avisar.** Si se sale con una venta a medias, al volver aparece con su cliente y cantidades, pero nada indica que es un borrador ni permite descartarlo: «Cancelar» solo sale. Alguien podría vender al cliente equivocado. *Propuesta:* un aviso con «Empezar de nuevo». (Corrección: la primera versión de este informe decía que la venta se perdía; era un error.)
4. **La venta en celular es muy larga.** Mide unos 2.600 px con tres productos, porque cada uno repite selector, cantidad, precio y subtotal. *Propuesta:* listar la carga del vendedor con una fila compacta por producto (nombre, disponible, precio y − cantidad +). Vender sería solo sumar unidades, sin elegir productos ni quitar los que quedan en cero. Es la mejora de mayor impacto.

### P2: mejora clara

5. **Sucursal que no se recuerda.** Elegirla en Ventas del día no la mantiene en Reportes. *Propuesta:* un selector único en el encabezado para la administración global.
6. **«Selecciona una sucursal...» cuando ya se muestran datos de todas.** Pasa en Reportes y en Clientes y alertas. *Propuesta:* «Todas las sucursales», y ancho completo en celular, donde hoy se corta.
7. **Pestaña activa fuera de la vista.** En Producción a 390 px, «Incidencias» queda entre 509 y 607 px. *Propuesta:* desplazar la activa a la vista o quitar las pestañas, que repiten el menú.
8. **Inicio de administración sin información.** *Propuesta:* ventas de hoy, gastos por aprobar y clientes inactivos, cada dato con enlace a su pantalla.
9. **Pedidos sin confirmación.** Al registrar uno, el formulario solo se vacía; «Marcar entregado» actúa de inmediato y sin deshacer. *Propuesta:* aviso de éxito y opción de deshacer.
10. **Botón de pedido desactivado sin explicación.** El resto de los formularios permite enviar y señala lo que falta. *Propuesta:* usar ese mismo patrón.
11. **El folio es un código de 36 caracteres.** Es difícil de dictar por teléfono. *Propuesta:* un número corto por sucursal. Requiere un cambio de base de datos.
12. **Clientes que nunca compraron no aparecen como inactivos.** La pantalla dice «No hay clientes inactivos» y a la vez lista clientes con «Nunca ha comprado». *Decisión de negocio:* definir si deben alertar.

### P3: pulido

13. **Aviso de ubicación en todas las pantallas del vendedor.** Ocupa unos 70 px antes del título. *Propuesta:* completo en Inicio y reducido a un ícono en el resto.
14. **Título duplicado en celular**: aparece en el encabezado y otra vez debajo.
15. **Botón principal en posiciones distintas**: a la derecha en Gastos y Pedidos, a la izquierda en Producción y a todo el ancho en Mermas. *Propuesta:* siempre a todo el ancho en celular.
16. **Texto técnico**: «Horas de America/Santiago» → «Hora de Chile»; «las anulaciones reexpresan los días anteriores» → «si se anula algo, cambian los días anteriores».
17. **«Periodo» y «período» mezclados.** Ambas formas son correctas; conviene elegir una.
18. **Gráfico de ingresos.** Solo rotula la primera y la última fecha, y omite los días sin ventas en los extremos del rango (`serie.ts` rellena solo entre el primero y el último). *Propuesta:* mostrar el rango pedido completo y rotular cada barra si son pocas.
19. **Ficha de cliente en celular**: el enlace del mapa queda pegado a «Editar ficha».
20. **Devoluciones**: «Despachado 40, disponible 40, carga 21» no aclara cuánto se puede devolver. *Propuesta:* mostrar solo «Puedes devolver hasta N».
21. **Los dos avisos de axe**: dar texto al último encabezado de la tabla de productos y un nombre único a la región del menú.

## Herramientas

Instalar más skills de estética no resolvería los puntos anteriores: `unslop` y `unslop-anything` ya cumplieron su función, y varias skills de estilo a la vez se contradicen. Estrellas consultadas el 2026-12-22.

| Herramienta | Para qué | Recomendación |
| --- | --- | --- |
| [`@axe-core/playwright`](https://github.com/dequelabs/axe-core-npm) | Accesibilidad automática en cada pantalla | **Adoptar.** Compatible con el Playwright instalado; se suma a `frontend/scripts/qa/recorrer.mjs`. |
| [`impeccable`](https://github.com/pbakaus/impeccable) (129.000★) | Detector de 63 reglas fijas y comandos de crítica | **Usar solo el detector:** `npx impeccable detect src/`. Hoy da 0 hallazgos y sirve para evitar retrocesos. |
| [`web-interface-guidelines`](https://github.com/vercel-labs/web-interface-guidelines) (1.500★) | Lista de comprobación de interacción | **Consultar** al revisar una pantalla nueva. |
| [`emilkowalski/skills`](https://github.com/emilkowalski/skills) (67.000★) | Animación y microinteracciones | **Opcional**, después de P1 y P2. |
| [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) (7.200★) | Rendimiento en cada cambio | **Más adelante.** Ya hay un control del tamaño de la aplicación. |
| [`ui-ux-pro-max`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), [`taste-skill`](https://github.com/Leonxlnx/taste-skill) | Dirección visual desde cero | **No.** Ondina ya tiene `DESIGN.md`. |
| `eslint-plugin-jsx-a11y` | Accesibilidad al escribir código | **Esperar.** Declara compatibilidad solo hasta ESLint 9 y el proyecto usa ESLint 10. |

Lo que más aportaría no es una herramienta: observar 15 minutos a un vendedor y a una persona de bodega usando la app en su propio teléfono.

## Orden sugerido

1. Puntos 1, 2 y 3: hechos.
2. Punto 4: prototipo de venta compacta y prueba con un vendedor antes de reemplazar la actual.
3. Puntos 5, 6 y 8: administración.
4. P3 en un solo cambio de pulido, junto con `@axe-core/playwright`.

## Límites

- Se usó Chromium con tamaños de celular simulados, no teléfonos Android ni iPhone reales.
- No se probaron cámara, GPS, lector de pantalla, conexión lenta ni uso sin conexión.
- Los datos de prueba son pocos; no se evaluaron listas de cientos de registros.
- No se completaron un despacho, una devolución ni un gasto desde la pantalla.
