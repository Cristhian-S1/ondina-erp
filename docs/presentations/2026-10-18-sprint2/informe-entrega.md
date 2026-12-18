# Entrega de historias y diagramas para el cliente

Fecha: 18-10-2026. Base de estado: `verificacion-estado.md`, confirmada por la coordinación antes de exportar los PNG y generar el Word final. El documento describe evidencia de implementación del repositorio; no se presenta como certificación de operación en producción.

Se entregan cinco diagramas en HTML autónomo y PNG de 2880 × 2000 píxeles, un Word nuevo con las 31 historias y los cinco diagramas incrustados, y el mismo contenido en Markdown para revisión. El Word conserva los módulos de Ventas y Clientes, Administración, Producción, Bodega y Despacho, y Autenticación; cada ficha incluye requerimiento, rol, estado, situación actual, trabajo restante y criterios vigentes.

Actualización de formato solicitada por el cliente el 18-10-2026: las 31 historias del Word se presentan en tablas individuales de siete filas, con cabecera azul oscuro #1F4E79 y texto blanco, bordes exteriores de 2,25 pt y separadores interiores de 1,5 pt. Cada sección ocupa su propia fila. Se preservaron todos los textos originales, su orden y todas las imágenes; solo se añadieron los 31 rótulos «Descripción» para identificar esa sección. El documento tiene 26 páginas. La comparación visual confirmó que las primeras siete páginas siguen idénticas y que ninguna tarjeta se divide entre páginas.

## Archivos principales

- [Historias en Word](historias_usuarios_ondina_2026-10-18.docx).
- [Historias en Markdown](historias_usuarios_ondina_2026-10-18.md).

| Diagrama | HTML autónomo | PNG para presentación | Tipo y motivo |
| --- | --- | --- | --- |
| Estado general | [Abrir HTML](diagramas/estado-general.html) | [Abrir PNG](diagramas/estado-general.png) | Tablero de estados y matriz por módulo, adaptado del patrón de tablero de diagram-design: permite localizar las 31 HU sin perder identificadores ni insinuar una secuencia. |
| Plan Sprint 2 | [Abrir HTML](diagramas/plan-sprint-2.html) | [Abrir PNG](diagramas/plan-sprint-2.png) | Hoja de ruta de alcance en carriles por módulo: muestra los 13 ítems y las decisiones previas sin inventar fechas ni convertir un orden propuesto en dependencia aprobada. |
| Vendedor | [Abrir HTML](diagramas/modulo-vendedor.html) | [Abrir PNG](diagramas/modulo-vendedor.png) | Flujo funcional de tres etapas con acciones complementarias y próximas funciones: relaciona carga, clientes, venta, resultados y gastos con sus HU. |
| Bodega | [Abrir HTML](diagramas/modulo-bodega.html) | [Abrir PNG](diagramas/modulo-bodega.png) | Flujo funcional de existencias, despacho y retorno, con los ajustes y mermas parciales separados de lo disponible. |
| Producción | [Abrir HTML](diagramas/modulo-produccion.html) | [Abrir PNG](diagramas/modulo-produccion.png) | Flujo funcional de planificación, registro y consulta, con incidencias y mermas separadas para no confundir sus efectos sobre stock. |

Se utilizó [diagram-design](https://github.com/cathrynlavery/diagram-design) desde el clon local indicado, sin instalación global. Se leyeron sus referencias de tipos, marca, salida y exportación. Se conservaron los cinco entregables solicitados: el avance agregado está integrado en estado-general, por lo que no fue necesario un sexto diagrama. Para el tablero se agrupan los identificadores en cinco zonas, en vez de crear 31 nodos conectados.

## Conciliación de estados

| Estado de la verificación | Etiqueta breve del diagrama | Total |
| --- | --- | ---: |
| Completada | Lista | 15 |
| Completada con observaciones | Lista con mejoras | 2 |
| Parcial | Parcial | 3 |
| Pendiente Sprint 2 | Sprint 2 | 9 |
| Retirada | Retirada | 2 |
| Total | | 31 |

Hay 17 de 29 historias vigentes entregadas: 15 completas y 2 con observaciones. Las observaciones corresponden a HU-07 (comprobantes) y HU-31 (configuración de protección de acceso). HU-13, HU-26 y HU-29 son parciales. El Sprint 2 reúne las 12 historias por completar y el comprobante de HU-07, para un total de 13 ítems; Producción no tiene HU pendientes.

La identificación de estados combina palabras y colores con contraste AA. Se usa la paleta azul de Ondina, su logo y fuentes locales sin descargas. Los colores adicionales de estado fueron solicitados por la coordinación durante la revisión de borradores. El perfil está documentado en [marca-diagramas.md](marca-diagramas.md).

## Cambios de contenido y discrepancias

- Se eliminan la captura completa sin conexión y la sincronización automática como compromisos vigentes. Se conservan el borrador local por usuario, los avisos de operación no guardada y los reintentos sin duplicados previstos por RNF-01.
- Se mantienen HU-18 y HU-30 como retiradas desde el 2026-08-01. La copia antigua contiene 29 fichas; esas dos se reincorporaron como referencias históricas, por instrucción de la coordinación, sin reactivar su entrega.
- HU-18 no tiene una referencia RF individual numerada conservada en las fuentes recibidas. La ficha lo indica expresamente; no se inventó un número. HU-30 conserva RNF-01.
- Se ratifican el precio unitario libre, el descuento único en pesos, las comisiones históricas sobre base neta y los periodos según America/Santiago. Los cupones por cliente quedan fuera del alcance actual.
- Se separan incidencias descriptivas de mermas cuantificadas y se reflejan las devoluciones conjuntas de productos y envases.
- HU-26 usa la decisión ratificada de 10 a 20 minutos, con 15 por defecto, aunque el texto RF-13 antiguo aún diga 10 a 15. La diferencia está resuelta para esta entrega sin modificar los documentos de producto.
- Boletas y facturas, comprobantes y GPS conservan sus decisiones de alcance previas. No se promete emisión tributaria, folio ni seguimiento GPS antes de la definición comercial correspondiente.
- Se incorpora la recuperación y el restablecimiento de contraseña como capacidad ya entregada. Los asuntos operativos transversales se diferencian de las HU pendientes del Sprint 2.

No quedan discrepancias de estado entre los entregables y la tabla maestra verificada. Las decisiones comerciales todavía pendientes se presentan como tales, sin resolverlas mediante el diseño de los diagramas.

## Validación

- Los cinco HTML abren y renderizan en Google Chrome. La comprobación por cajas de texto no encontró solapamientos ni texto fuera del lienzo.
- `self_check.py` de diagram-design pasó para los cinco HTML; `verify-geometry.py` informó cero hallazgos en cinco archivos.
- Se exportaron los PNG con el helper empaquetado de diagram-design a escala 2. La única adaptación selecciona Google Chrome ya instalado; no se descargó un navegador.
- Los cinco PNG miden 2880 × 2000 píxeles. Las etiquetas de los cinco estados superan 4,5:1 contra los tres fondos utilizados.
- Se renderizó el Word con LibreOffice empaquetado y se revisaron las páginas reformateadas 8 a 26; las páginas introductorias 1 a 7 son idénticas píxel a píxel a la versión revisada anterior. Se eliminaron el borde heredado del título y la página en blanco detectada durante la iteración; las fichas conservan los metadatos junto a la descripción.
- La reconversión con `uvx --from 'markitdown[docx]' markitdown` conserva HU-01 a HU-31 y el estado exacto de cada ficha. Los estados también se compararon automáticamente con la tabla maestra de `verificacion-estado.md`.
- El paquete Word abre correctamente y contiene seis imágenes: cinco diagramas y el logo de portada. Las cinco figuras tienen descripciones alternativas. El archivo ZIP interno no presenta errores.
- [validacion-entrega.json](validacion-entrega.json) registra los resultados, el número de páginas y las sumas de verificación de los entregables principales.

Las comprobaciones cubren los artefactos documentales. No se ejecutaron pruebas de frontend ni verificaciones de base remota, porque no se modificó la aplicación ni la base de datos.

## Reproducción y alcance de archivos

Se dejan los scripts `conciliar_historias.py`, `generar_entrega.py`, `exportar_png.py`, `comprobar_diagramas.py` y `validar_entrega.py` y `formatear_tarjetas.py`. `historias-conciliadas.json` contiene las fichas estructuradas y `conciliacion.json` registra el hash de la fuente verificada. El generador rechaza una fuente cuyo hash cambie sin volver a conciliar.

La secuencia es conciliar, generar HTML y Markdown, exportar PNG con el helper del skill, y ejecutar el generador con `--docx`; después se renderiza y valida el Word. Los scripts de exportación esperan el clon local de diagram-design señalado en el encargo y un entorno temporal de Playwright con Google Chrome existente. Para reejecutarlos se debe recrear ese entorno; la entrega no depende de mantenerlo instalado.

No se modificaron `fuente-historias-antiguo.md`, `verificacion-estado.md`, los documentos de producto/estado ni código. No se añadieron dependencias al frontend, no se usaron credenciales y no se realizaron commits ni publicaciones. El entorno temporal, las capturas internas y los archivos `__pycache__` se retiran al terminar; se conservan únicamente los artefactos solicitados y sus fuentes de reproducción. La revisión del cliente y cualquier publicación posterior corresponden a la coordinación.
