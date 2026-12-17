"""Rebuild the client artifacts from the retained source and reconciled status data.
Run with the bundled document Python. No frontend dependencies are required.
"""
from pathlib import Path
import re, json, html, textwrap, base64, hashlib, collections, sys
BASE=Path(__file__).resolve().parent
ROOT=BASE.parents[2]
SKILL=Path('/tmp/claude-1000/-home-cristhian-Documents-ondina/4bc658f7-1d56-427f-8531-47c31c03d3a3/scratchpad/diagram-design/skills/diagram-design')
OUT=BASE/'diagramas'
MODULES=[('Ventas y clientes',list(range(1,10))),('Administración',list(range(10,19))),('Producción',list(range(19,24))),('Bodega y despacho',list(range(24,30))),('Autenticación',[30,31])]
STATES=['Completada','Completada con observaciones','Parcial','Pendiente Sprint 2','Retirada']
CODES=dict(zip(STATES,['Lista','Lista con mejoras','Parcial','Sprint 2','Retirada']))
STATE_COLORS=dict(zip(STATES,['#166534','#854d0e','#9a3412','#245f8a','#52606d']))
INK='#17364d'; MUTED='#465b6b'; BLUE='#245f8a'; PAPER='#f0f8fe'; TINT='#e0f1ff'; RULE='#9fb8ca'

def load_stories():
    raw=(BASE/'fuente-historias-antiguo.md').read_text()
    pattern=r'\| \*\*HU-(\d+) — (.*?)\*\* \|\n\| --- \|\n\| \*\*Requerimiento asociado:\*\* (.*?) \*\*Rol:\*\* (.*?) \|\n\| \*\*Descripción\*\*\s+(.*?)\s+\*\*Criterios de aceptación\*\*\s+(.*?) \|'
    d={}
    for num,title,refs,role,desc,crit in re.findall(pattern,raw,re.S):
        n=int(num); d[n]=dict(id=f'HU-{n:02}',title=title,refs=refs,role=role,description=desc,criteria=[x.strip() for x in crit.split(' * ') if x.strip(' *')])
        d[n]['criteria']=[x.lstrip('* ') for x in d[n]['criteria']]
    assert len(d)==29, len(d)
    for n,title,refs,role in [(18,'Cierre diario','RF/RNF históricos de cierre diario','Administrador'),(30,'Operación sin conexión','RNF-01','Todos los roles')]:
        d[n]=dict(id=f'HU-{n:02}',title=title,refs=refs,role=role,description='Historia retirada del alcance el 2026-08-01. La necesidad de negocio permanece registrada en los RF/RNF; este documento conserva el identificador sin reactivar su entrega.',criteria=['No forma parte de los compromisos de entrega vigentes. Cualquier reincorporación requiere una nueva decisión de alcance.'])
    # Ratified corrections supersede obsolete promises in the old document.
    d[1]['description']='Como vendedor, quiero registrar una venta para un cliente con productos, cantidades, precios, medio de pago, un descuento total en pesos y observaciones, para respaldar lo vendido durante la ruta.'
    d[1]['criteria'][1]='El descuento es un monto en pesos chilenos, igual o mayor que cero y nunca superior al subtotal de la venta. Los cupones con reglas por cliente quedan fuera del alcance actual.'
    d[1]['criteria'][4]='La venta queda disponible para la administración al guardarse correctamente. Con conectividad intermitente, se informa el resultado y se permite reintentar sin duplicar la operación; no se promete captura sin conexión ni sincronización automática.'
    d[3]['criteria']=[x for x in d[3]['criteria'] if 'sin conexión' not in x]
    d[3]['criteria'].append('La consulta requiere conexión. Si no se puede actualizar, se informa el problema; no se promete una copia disponible sin conexión.')
    d[7]['description']='Como vendedor, quiero registrar el monto y motivo de un gasto de la jornada y contar con su respaldo, para justificar los egresos sin mezclarlos con los ingresos de ventas.'
    d[7]['criteria']=[x.replace('adjunta la foto o documento de respaldo','adjunta la foto o documento de respaldo, cuando se entregue esa capacidad en Sprint 2') for x in d[7]['criteria']]
    d[7]['criteria']=[('El gasto queda asociado a la jornada y se considera un egreso. El cierre diario automático HU-18 está retirado y no es condición de esta historia.' if 'HU-18' in x else x) for x in d[7]['criteria']]
    d[8]['criteria'].append('El desempeño utiliza montos netos después del descuento prorrateado por línea, con los periodos definidos según la hora de Chile continental (America/Santiago).')
    d[9]['criteria'].append('Cada venta conserva la regla de comisión vigente al vender. La base es el monto neto por línea después del descuento prorrateado; una regla nueva no recalcula ventas anteriores.')
    d[15]['criteria'].append('Los porcentajes van de 0 a 100 y las vigencias para un mismo tipo de producto no se superponen. El cambio se aplica a ventas futuras y conserva los resultados históricos.')
    d[23]['description']='Como encargado de producción, quiero registrar incidencias descriptivas por separado de las mermas, para dejar constancia de los problemas sin alterar existencias cuando no existe una pérdida de producto.'
    d[23]['criteria'].append('Una incidencia describe un evento y no mueve stock. Una merma identifica producto, cantidad perdida y motivo, y descuenta existencias por un flujo separado.')
    d[26]['description']='Como despachador, quiero agregar productos a un despacho durante su ventana de ajuste, para registrar cargas de último minuto con trazabilidad.'
    d[26]['criteria'][1]='La ventana es configurable entre 10 y 20 minutos, con 15 minutos por defecto. El servidor valida el plazo y rechaza ajustes fuera de la ventana.'
    for n in [27,29]:
        d[n]['criteria']=[('El movimiento queda asociado al vendedor y a la jornada. No implica un cierre automático, ya que HU-18 está retirada.' if 'HU-18' in x else x) for x in d[n]['criteria']]
    return d

def txt(x,y,s,size=20,fill=INK,weight=400,anchor='start'):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" text-anchor="{anchor}">{html.escape(s)}</text>'
def lines(x,y,s,width=30,size=20,fill=INK,weight=400,leading=None):
    return ''.join(txt(x,y+i*(leading or size+6),v,size,fill,weight) for i,v in enumerate(textwrap.wrap(s,width=width)))
def rect(x,y,w,h,fill='white',stroke=RULE,dash=False):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="1.5"'+(' stroke-dasharray="6 4"' if dash else '')+'/>'
def arrow(x1,y1,x2,y2,dash=False):
    assert x1==x2 or y1==y2
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{MUTED}" stroke-width="2" marker-end="url(#arrow)"'+(' stroke-dasharray="6 4"' if dash else '')+'/>'
def page(slug,title,subtitle,body,foot='Estado al 18-10-2026 · Verificación de implementación; no certifica operación en producción.'):
    logo=base64.b64encode((ROOT/'frontend/public/icon-512.png').read_bytes()).decode()
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 1000" role="img" aria-labelledby="{slug}-title {slug}-desc"><title id="{slug}-title">{html.escape(title)}</title><desc id="{slug}-desc">{html.escape(subtitle)}</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="{MUTED}"/></marker></defs><rect x="0" y="0" width="1440" height="1000" fill="{PAPER}"/><image href="data:image/png;base64,{logo}" x="1308" y="28" width="84" height="84"/>'+txt(44,48,'ONDINA  /  AVANCE DEL PROYECTO',16,MUTED,600)+txt(44,96,title,38,INK,600)+lines(44,132,subtitle,112,20)+body+f'<line x1="44" y1="916" x2="1396" y2="916" stroke="{RULE}"/>'+txt(44,948,foot,17,MUTED)+txt(44,978,'Documento para revisión del cliente · 18-10-2026',16,MUTED)+'</svg>'
    css=f'body{{margin:0;background:{PAPER};font-family:Arial,Helvetica,sans-serif;color:{INK}}}main{{width:100%;min-width:0;max-width:100%}}.diagram-container{{width:100%;overflow-x:auto}}svg{{width:100%;min-width:1440px;display:block}}text{{font-family:Arial,Helvetica,sans-serif}}@media print{{svg{{min-width:0;width:100%}}.diagram-container{{overflow:visible}}}}'
    (OUT/f'{slug}.html').write_text(f'<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)}</title><style>{css}</style></head><body><main><div class="diagram-container">{svg}</div></main></body></html>')

def diagram_overview(d):
    b=''; counts=collections.Counter(v['status'] for v in d.values())
    delivered=sum(v['status'].startswith('Completada') for v in d.values())
    b+=txt(44,192,f'{delivered} de 29 historias vigentes entregadas · 2 retiradas',24,BLUE,600)
    b+=rect(44,208,1352,8,TINT,'none')+rect(44,208,round(1352*delivered/29),8,BLUE,'none')
    for j,(name,ids) in enumerate(MODULES):
        x=44+j*272
        b+=rect(x,232,256,640,TINT,'none')+lines(x+12,266,name,20,22,BLUE,600)
        for k,n in enumerate(ids):
            y=300+k*64
            b+=txt(x+12,y,d[n]['id'],16,INK,600)+txt(x+240,y,CODES[d[n]['status']],14,STATE_COLORS[d[n]['status']],600,'end')
            short={3:'Carga asignada',4:'Clientes de la ruta',8:'Ranking de vendedores',9:'Mi comisión',11:'Historial del cliente',12:'Clientes inactivos',13:'Correcciones trazables',14:'Reportes de ventas',16:'Ubicación en terreno',17:'Catálogo de productos',19:'Envases disponibles',21:'Historial de producción',22:'Indicadores de producción',26:'Ajustar despacho',27:'Devolución de productos',28:'Devolución de envases',30:'Operación sin conexión',31:'Acceso con rol'}.get(n,d[n]['title'])
            b+=lines(x+12,y+21,short,27,16,INK,400,18)
    legend='  ·  '.join(f'{CODES[s]}: {counts[s]}' for s in STATES)
    b+=lines(44,880,legend,145,17,MUTED,400,22)
    page('estado-general','Estado de las historias de usuario','Cada historia aparece una sola vez en su módulo. Cada etiqueta expresa su estado actual.',b)

def node(x,y,w,h,title,ids,d,detail='',pending=False):
    b=rect(x,y,w,h,PAPER if pending else 'white',BLUE if pending else RULE,pending)
    b+=lines(x+18,y+36,title,max(12,int(w/11)),24,INK,600,28)
    yy=y+88
    for n in ids:
        b+=txt(x+18,yy,f'{d[n]["id"]} · {CODES[d[n]["status"]]}',19,STATE_COLORS[d[n]['status']],600); yy+=27
    if detail: b+=lines(x+18,yy+10,detail,max(12,int(w/10)),18,MUTED,400,23)
    return b

def diagram_module(d,slug,title,stages,extras,sub,foot):
    b=''; y=248; w=424; gap=40; x0=44
    for i in range(len(stages)-1): b+=arrow(x0+i*(w+gap)+w,y+128,x0+(i+1)*(w+gap)-8,y+128)
    for i,(label,ids,detail) in enumerate(stages): b+=node(x0+i*(w+gap),y,w,304,label,ids,d,detail)
    b+=txt(44,612,'También disponible y próximos pasos',24,INK,600)
    cols=len(extras); ew=(1352-(cols-1)*24)//cols
    for j,(label,ids,detail,pending) in enumerate(extras): b+=node(44+j*(ew+24),640,ew,196,label,ids,d,detail,pending)
    b+=txt(44,888,'Lista · Lista con mejoras · Parcial · Sprint 2 · Retirada — etiquetas de estado en cada historia',18,MUTED)
    page(slug,title,sub,b,foot)

def draft_data():
    d=load_stories()
    for n,v in d.items():
        v['status']='Retirada' if n in [18,30] else ('Pendiente Sprint 2' if n in [5,6,10,11,12,13,14,15,16,17,26,29] else 'Completada con observaciones')
        v['current']='Estado preliminar pendiente de conciliación con la verificación del 18-10-2026.'
        v['remaining']='Por conciliar con la verificación actualizada.'
    return d

def diagrams(d):
    diagram_overview(d)
    diagram_module(d,'modulo-vendedor','Vendedor en la jornada',[
        ('Preparar la ruta',[3,4],'Consultar Carga y Clientes; revisar disponibilidad y cartera.'),
        ('Atender al cliente',[2,1],'Registrar cliente y Registrar venta; confirmar el resultado.'),
        ('Revisar resultados',[8,9],'Consultar Ranking y Mi comisión; revisar el periodo.')],
        [('Gastos',[7],'Registrar el egreso; comprobante por completar.',False),('Próximas funciones',[5,6],'Definir consulta de bidones vacíos y alcance de boletas o facturas antes de implementar.',True)],
        'De la carga asignada a la venta y sus resultados. El gasto puede registrarse durante la jornada.',
        'Acceso mediante HU-31 · Requiere conexión · HU-18 y HU-30 retiradas del alcance.')
    diagram_module(d,'modulo-bodega','Bodega y despacho',[
        ('Revisar existencias',[24],'Pantalla Stock: productos y envases de la sucursal.'),
        ('Entregar la carga',[25],'Pantalla Despachos: vendedor, productos y cantidades.'),
        ('Recibir el retorno',[27,28],'Pantalla Devoluciones: productos y envases al regresar de la ruta.')],
        [('Ajustar la carga',[26],'Solo sumar dentro de la ventana; pendiente.',True),('Registrar pérdidas',[29],'Merma de bodega con producto, cantidad y motivo.',True)],
        'La entrega al vendedor reduce el stock; el retorno registra lo que vuelve a bodega.',
        'Acceso mediante HU-31 · Operación por sucursal · Las observaciones se detallan en cada historia.')
    diagram_module(d,'modulo-produccion','Producción y control de fabricación',[
        ('Consultar envases',[19],'Pantalla Envases: disponibilidad para planificar agua.'),
        ('Registrar fabricación',[20],'Registrar producción de agua o hielo y sus cantidades.'),
        ('Consultar resultados',[21,22],'Historial e Indicadores por producto y periodo.')],
        [('Incidencias',[23],'Describir un problema sin mover stock.',False),('Mermas de producción',[],'Registrar pérdidas cuantificadas por separado.',False)],
        'Planificar, registrar y revisar lo producido. Las incidencias y las mermas son acciones separadas.',
        'Acceso mediante HU-31 · Requiere sucursal operativa · Sin HU pendientes del módulo; se mantiene el pulido móvil transversal.')
    # Scope roadmap: only business-definition gates are documented dependencies.
    b=txt(44,204,'13 ítems: 12 historias por completar y el respaldo de gastos de HU-07',24,BLUE,600)
    rows=[
      ('Ventas y clientes','Sprint 2',[
        ('HU-05 y HU-06 · Ratificar bidones vacíos y documentos de venta',BLUE),
        ('HU-07 · Completar comprobantes privados (Lista con mejoras)',STATE_COLORS['Completada con observaciones'])]),
      ('Administración','Sprint 2',[
        ('HU-10 a HU-12 · Usuarios (prioridad alta), historial y alertas',BLUE),
        ('HU-13 · Completar corrección y trazabilidad (Parcial)',STATE_COLORS['Parcial']),
        ('HU-14 a HU-17 · Reportes, comisiones, GPS y catálogo',BLUE)]),
      ('Bodega y despacho','Sprint 2',[
        ('HU-26 · Completar pantalla de ajuste del despacho (Parcial)',STATE_COLORS['Parcial']),
        ('HU-29 · Completar el flujo de mermas de bodega (Parcial)',STATE_COLORS['Parcial'])]),
      ('Producción y acceso','Estado actual',[
        ('Producción HU-19 a HU-23 · Lista; sin HU pendientes',STATE_COLORS['Completada']),
        ('Acceso HU-31 · Lista con mejoras; revisar protecciones',STATE_COLORS['Completada con observaciones'])])]
    for j,(module,label,content) in enumerate(rows):
        y=240+j*132
        b+=rect(44,y,1352,116,'white',RULE)+txt(64,y+34,module,23,INK,600)+txt(64,y+74,label,18,BLUE,600)
        for k,(text,color) in enumerate(content):b+=txt(416,y+31+k*31,text,20,color)
    b+=rect(44,792,1352,88,TINT,BLUE)+txt(64,824,'Acordar el alcance antes de implementar',22,BLUE,600)+txt(64,858,'HU-05 bidones vacíos · HU-06 documentos · HU-07 comprobantes · HU-16 GPS y privacidad',20,INK)
    page('plan-sprint-2','Plan Sprint 2','Alcance por módulo, sin calendario comprometido. Las decisiones de negocio preceden a esas implementaciones.',b,'Estabilización adicional: respaldo de datos, protección de acceso, publicación y pulido móvil.')

SLUGS=['estado-general','plan-sprint-2','modulo-vendedor','modulo-bodega','modulo-produccion']
FIGURES=['Estado general de las historias','Alcance del Sprint 2','Flujo del vendedor','Flujo de bodega y despacho','Flujo de producción']

def frontmatter(d):
    counts=collections.Counter(v['status'] for v in d.values())
    paras=[
        'Ondina cuenta con funciones de ventas, bodega, producción y acceso por rol. La administración concentra buena parte del trabajo previsto para Sprint 2. Las funciones implementadas se presentan con sus límites actuales, para distinguir lo disponible de lo que todavía requiere completar o verificar.',
        'Se conservan los 31 identificadores históricos: 29 historias siguen vigentes y 2 están retiradas. '+ '; '.join(f'{s}: {counts[s]}' for s in STATES)+'. Estas categorías reflejan el estado de implementación revisado al 18-10-2026; no equivalen a una certificación de operación en producción.',
        'Respecto del documento anterior, se elimina la promesa de operación completa sin conexión y de sincronización automática. La conectividad intermitente se atiende con mensajes claros y reintentos sin duplicar operaciones. HU-18 y HU-30 se conservan como retiradas desde el 01-08-2026; no se reintroduce el cierre diario automático.',
        'El descuento de una venta es un monto en pesos chilenos. Las comisiones respetan la regla vigente al vender y el descuento proporcional de cada línea. La jornada se calcula según America/Santiago. Las incidencias descriptivas se separan de las mermas que sí reducen el stock.',
        'Sprint 2 reúne 13 ítems: 12 historias por completar (9 pendientes y 3 parciales) más el respaldo de gastos de HU-07. Producción no tiene HU pendientes. La gestión de usuarios tiene prioridad alta; no hay fechas comprometidas ni una secuencia acordada entre módulos.',
        'El acceso ya incluye recuperación y restablecimiento de contraseña. En esa área falta cerrar la revisión de configuración de protección; el comprobante de gastos es la otra observación que permanece abierta.',
        'Cada ficha incluye rol, referencia de requerimiento, estado, capacidad actual, trabajo restante y criterios vigentes. En las historias pendientes, los criterios describen la entrega esperada; su inclusión no significa que la función ya esté disponible.'
    ]
    return paras

def write_markdown(d):
    out=['# Historias de usuario de Ondina','', 'Estado del proyecto y plan Sprint 2','', '18-10-2026','', '![Logo de Ondina](../../../frontend/public/icon-512.png)','', '## Resumen ejecutivo','']
    out+=sum(([p,''] for p in frontmatter(d)),[])
    out+=['## Cómo leer los estados','','- **Completada:** implementada según la revisión disponible.','- **Completada con observaciones:** disponible, con límites o verificaciones por cerrar.','- **Parcial:** existe una parte, pero faltan capacidades exigidas por la historia.','- **Pendiente Sprint 2:** entrega prevista, todavía incompleta o sin pantalla operativa.','- **Retirada:** fuera del alcance vigente; el identificador y la necesidad histórica se conservan.','']
    out+=['## Diagramas de avance y plan','']
    for slug,title in zip(SLUGS,FIGURES): out += [f'### {title}','',f'![{title}](diagramas/{slug}.png)','']
    for module,ids in MODULES:
        out += [f'## {module}','']
        for n in ids:
            v=d[n]
            out += [f'### {v["id"]} {v["title"]}','',f'**Estado: {v["status"]}**','',f'**Requerimiento asociado:** {v["refs"]}  ',f'**Rol:** {v["role"]}','',v['description'],'',f'**Situación actual:** {v["current"]}','',f'**Qué falta:** {v["remaining"]}','','**Criterios de aceptación vigentes**','']
            out += [f'- {c}' for c in v['criteria']]+['']
    out += ['## Decisiones de alcance','','El cierre diario automático (HU-18) y la operación completa sin conexión (HU-30) fueron retirados del alcance el 2026-08-01. Las referencias a ellos en gastos, devoluciones y mermas se sustituyen por el registro de movimientos de la jornada. Los cupones con reglas por cliente requieren una historia nueva.','','## Base de la actualización','','Documento original de historias, decisiones de producto ratificadas el 13-10-2026 y verificación del estado del proyecto del 18-10-2026. Los estados y los pendientes de este documento se concilian con esa verificación.']
    del out[out.index('## Decisiones de alcance'):out.index('## Base de la actualización')]
    (BASE/'historias_usuarios_ondina_2026-10-18.md').write_text('\n'.join(out)+'\n')

def write_docx(d):
    from docx import Document
    from docx.shared import Inches,Pt,RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.enum.section import WD_SECTION_START,WD_ORIENT
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    doc=Document(); sec=doc.sections[0]
    sec.page_width=Inches(8.27);sec.page_height=Inches(11.69)
    sec.top_margin=sec.bottom_margin=Inches(.72);sec.left_margin=sec.right_margin=Inches(.78)
    normal=doc.styles['Normal'];normal.font.name='Arial';normal.font.size=Pt(10.5)
    normal.paragraph_format.space_after=Pt(7);normal.paragraph_format.line_spacing=1.12
    for name,size in [('Title',30),('Subtitle',18),('Heading 1',22),('Heading 2',15),('Heading 3',12)]:
        st=doc.styles[name]; st.font.name='Arial';st.font.size=Pt(size);st.font.color.rgb=RGBColor(0,0,0)
        st.paragraph_format.space_before=Pt(14);st.paragraph_format.space_after=Pt(8)
    for name in ['Heading 1','Heading 2','Heading 3']: doc.styles[name].paragraph_format.keep_with_next=True
    doc.core_properties.title='Historias de usuario de Ondina'
    doc.core_properties.subject='Estado del proyecto y plan Sprint 2 al 18-10-2026'
    doc.core_properties.author='Ondina'; doc.core_properties.keywords='historias de usuario, Sprint 2, Ondina'
    styles=doc.styles.element
    lang=OxmlElement('w:lang');lang.set(qn('w:val'),'es-CL')
    normal.element.get_or_add_rPr().append(lang)
    def p(text='',style=None,boldlead=None):
        q=doc.add_paragraph(style=style)
        if boldlead:
            q.add_run(boldlead).bold=True;q.add_run(text)
        else:q.add_run(text)
        return q
    def new_section(landscape=False):
        s=doc.add_section(WD_SECTION_START.NEW_PAGE)
        s.orientation=WD_ORIENT.LANDSCAPE if landscape else WD_ORIENT.PORTRAIT
        s.page_width=Inches(11.69 if landscape else 8.27);s.page_height=Inches(8.27 if landscape else 11.69)
        s.top_margin=s.bottom_margin=Inches(.5 if landscape else .72)
        s.left_margin=s.right_margin=Inches(.6 if landscape else .78)
        return s
    # Cover: only the requested logo and title elements, with a short purpose statement.
    q=p();q.alignment=WD_ALIGN_PARAGRAPH.CENTER;q.add_run().add_picture(str(ROOT/'frontend/public/icon-512.png'),width=Inches(1.65))
    q=p('Historias de usuario de Ondina','Title');q.alignment=WD_ALIGN_PARAGRAPH.CENTER
    q=p('Estado del proyecto y plan Sprint 2','Subtitle');q.alignment=WD_ALIGN_PARAGRAPH.CENTER
    q=p('18-10-2026');q.alignment=WD_ALIGN_PARAGRAPH.CENTER
    p('Avance de las funciones disponibles, observaciones por resolver y próximos entregables para la revisión del cliente.')
    p('Ventas y clientes · Administración · Producción · Bodega y despacho · Autenticación')
    doc.add_page_break();doc.add_heading('Resumen ejecutivo',1)
    for para in frontmatter(d):p(para)
    doc.add_heading('Cómo leer los estados',2)
    defs=['Completada: implementada según la revisión disponible.','Completada con observaciones: disponible, con límites o verificaciones por cerrar.','Parcial: existe una parte, pero faltan capacidades exigidas por la historia.','Pendiente Sprint 2: entrega prevista, todavía incompleta o sin pantalla operativa.','Retirada: fuera del alcance vigente; se conservan el identificador y la necesidad histórica.']
    for z in defs:p(z,'List Bullet')
    p('Base de la actualización: documento original de historias, decisiones de producto ratificadas el 13-10-2026 y verificación del estado del proyecto del 18-10-2026. Los estados y pendientes se concilian con esa verificación.')
    for slug,title in zip(SLUGS,FIGURES):
        new_section(True)
        # Heading belongs inside the exported figure, preserving the space for its labels.
        q=p(); q.paragraph_format.space_after=Pt(0)
        q.add_run().add_picture(str(OUT/f'{slug}.png'),width=Inches(10.1))
        for pic in q._p.xpath('.//wp:docPr'):
            pic.set('descr',title+'; los identificadores y estados se desarrollan en las fichas del documento.')
    new_section(False)
    for ix,(module,ids) in enumerate(MODULES):
        heading=doc.add_heading(module,1)
        if ix:heading.paragraph_format.page_break_before=True
        for n in ids:
            v=d[n];doc.add_heading(f'{v["id"]} {v["title"]}',2)
            q=p(v['status'],boldlead='Estado: ');q.paragraph_format.keep_with_next=True
            p(v['refs'],boldlead='Requerimiento asociado: ').paragraph_format.keep_with_next=True
            p(v['role'],boldlead='Rol: ').paragraph_format.keep_with_next=True
            p(v['description']).paragraph_format.keep_together=True
            p(v['current'],boldlead='Situación actual: ')
            p(v['remaining'],boldlead='Qué falta: ')
            q=p('Criterios de aceptación vigentes');q.runs[0].bold=True;q.paragraph_format.keep_with_next=True
            for c in v['criteria']:p(c,'List Bullet')
    # Simple automatic page numbering helps navigate the story catalog.
    for s in doc.sections:
        footer=s.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
        if not footer.text:
            footer.add_run('Ondina · ')
            field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)
        for r in footer.runs:r.font.size=Pt(9);r.font.color.rgb=RGBColor.from_string('465B6B')
    for border in list(doc.styles.element.xpath('.//w:pBdr')):border.getparent().remove(border)
    for border in list(doc.element.xpath('.//w:pBdr')):border.getparent().remove(border)
    target=BASE/'historias_usuarios_ondina_2026-10-18.docx';doc.save(target)
    from formatear_tarjetas import formatear_documento
    formatear_documento(target)
    print(target)

if __name__=='__main__':
    if '--draft' in sys.argv:
        d=draft_data(); diagrams(d); print('Five draft HTML diagrams generated; final PNG and DOCX deliberately not generated.')
    else:
        d={int(k):v for k,v in json.loads((BASE/'historias-conciliadas.json').read_text()).items()}
        evidence=json.loads((BASE/'conciliacion.json').read_text())
        assert hashlib.sha256((BASE/'verificacion-estado.md').read_bytes()).hexdigest()==evidence['verification_sha256'], 'The verified source changed; reconcile again.'
        diagrams(d);write_markdown(d)
        if '--docx' in sys.argv:write_docx(d)
