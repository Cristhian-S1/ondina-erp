"""Apply a card layout to the existing story paragraphs without changing content.

Only word/document.xml is changed. Every existing text node, picture, paragraph
and package member is preserved. Adds only a Description label per story.
Repeated calls on the current layout are a no-op. The file itself is the
content authority for this formatting operation.
"""
from __future__ import annotations
from pathlib import Path
from zipfile import ZipFile
import re
import sys
from lxml import etree as ET

W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
NS={'w':W}

def tag(name):return f'{{{W}}}{name}'
def el(name,**attrs):
    node=ET.Element(tag(name))
    for key,value in attrs.items():node.set(tag(key),str(value))
    return node

def prop(parent,name,**attrs):
    for old in list(parent.findall(tag(name))):parent.remove(old)
    node=el(name,**attrs);parent.append(node);return node

def ppr(paragraph):
    node=paragraph.find(tag('pPr'))
    if node is None:
        node=el('pPr');paragraph.insert(0,node)
    return node

def text(node):return ''.join(node.xpath('.//w:t/text()',namespaces=NS))

def formatear_documento(path:Path):
    with ZipFile(path) as archive:
        entries=archive.infolist()
        parts={entry.filename:archive.read(entry.filename) for entry in entries}
    root=ET.fromstring(parts['word/document.xml'])
    body=root.find(tag('body'))
    original_texts=root.xpath('.//w:t/text()',namespaces=NS)
    original_drawings=[ET.tostring(x) for x in root.xpath('.//w:drawing',namespaces=NS)]
    existing=body.xpath('./w:tbl/w:tblPr/w:tblCaption/@w:val',namespaces=NS)
    if existing==[f'HU-{n:02}' for n in range(1,32)]:
        tables=body.findall(tag('tbl'))
        if all(t.xpath('string(w:tblPr/w:tblDescription/@w:val)',namespaces=NS)=='section-rows-v2' for t in tables):
            print('31 section-row story cards already formatted; no changes made.')
            return
        for table in tables:
            position=body.index(table)
            for paragraph in table.xpath('./w:tr/w:tc/w:p',namespaces=NS):
                body.insert(position,paragraph);position+=1
            body.remove(table)
    added_labels=[]
    # Discover only the top-level story headings and their existing paragraphs.
    children=list(body)
    starts=[]
    for i,node in enumerate(children):
        if node.tag==tag('p') and re.match(r'^HU-\d{2}\s',text(node)):
            starts.append((i,node))
    assert len(starts)==31, f'Expected 31 story headings; found {len(starts)}'
    sections=body.findall(tag('sectPr'))
    section=sections[-1]
    pg=section.find(tag('pgSz'));margins=section.find(tag('pgMar'))
    width=int(pg.get(tag('w')))-int(margins.get(tag('left')))-int(margins.get(tag('right')))
    cards=[]
    for index,heading in starts:
        paragraphs=[]
        for node in children[index:]:
            if node is not heading:
                style=node.find('w:pPr/w:pStyle',NS) if node.tag==tag('p') else None
                is_heading=style is not None and style.get(tag('val')) in {'Heading1','Heading2'}
                if is_heading or node.tag!=tag('p'):break
            # An existing blank paragraph is included only if it belongs to the story.
            paragraphs.append(node)
        assert len(paragraphs)>=8
        assert text(paragraphs[1]).startswith('Estado: ')
        identifier=re.match(r'^(HU-\d{2})\s',text(heading)).group(1)
        table=el('tbl');properties=el('tblPr');table.append(properties)
        prop(properties,'tblW',w=width,type='dxa')
        prop(properties,'jc',val='left')
        prop(properties,'tblLayout',type='fixed')
        prop(properties,'tblCaption',val=identifier)
        prop(properties,'tblDescription',val='section-rows-v2')
        borders=prop(properties,'tblBorders')
        for edge in ['top','left','bottom','right','insideH','insideV']:
            borders.append(el(edge,val='single',sz='18' if edge in {'top','left','bottom','right'} else '12',space='0',color='1F4E79'))
        margins_node=prop(properties,'tblCellMar')
        for edge in ['top','bottom']:margins_node.append(el(edge,w='80',type='dxa'))
        for edge in ['left','right']:margins_node.append(el(edge,w='180',type='dxa'))
        grid=el('tblGrid');grid.append(el('gridCol',w=width));table.append(grid)
        assert text(paragraphs[2]).startswith('Requerimiento asociado:')
        assert text(paragraphs[3]).startswith('Rol:')
        situation=next(i for i,p in enumerate(paragraphs) if text(p).startswith('Situación actual:'))
        missing=next(i for i,p in enumerate(paragraphs) if text(p).startswith('Qué falta:'))
        criteria=next(i for i,p in enumerate(paragraphs) if text(p).startswith('Criterios de aceptación'))
        label=el('p');run=el('r');run_properties=el('rPr');run.append(run_properties)
        prop(run_properties,'b');prop(run_properties,'color',val='1F4E79')
        label_text=el('t');label_text.text='Descripción';run.append(label_text);label.append(run)
        added_labels.append(label_text)
        groups=[paragraphs[:2],[paragraphs[2]],[paragraphs[3]],
                [label]+paragraphs[4:situation],paragraphs[situation:missing],
                paragraphs[missing:criteria],paragraphs[criteria:]]
        final_paragraph=next(p for p in reversed(paragraphs) if text(p))
        for row_index,content in enumerate(groups):
            row=el('tr');row_properties=el('trPr');row.append(row_properties)
            prop(row_properties,'cantSplit')
            cell=el('tc');row.append(cell);cell_properties=el('tcPr');cell.append(cell_properties)
            prop(cell_properties,'tcW',w=width,type='dxa')
            prop(cell_properties,'vAlign',val='top')
            prop(cell_properties,'shd',val='clear',color='auto',fill='1F4E79' if row_index==0 else ('F2F5F8' if row_index in {1,2} else 'FFFFFF'))
            for paragraph in content:
                properties_p=ppr(paragraph)
                # Preserve text, styles, emphasis and list structure. Only spacing
                # and pagination properties change, keeping each story coherent.
                prop(properties_p,'keepNext',val='0' if paragraph is final_paragraph or (not text(paragraph)) else '1')
                prop(properties_p,'keepLines',val='1')
                if row_index==0:
                    for run in paragraph.findall(tag('r')):
                        rp=run.find(tag('rPr'))
                        if rp is None:rp=el('rPr');run.insert(0,rp)
                        prop(rp,'color',val='FFFFFF')
                elif row_index in {1,2,4,5,6} and paragraph is content[0]:
                    for run in paragraph.findall(tag('r')):
                        rp=run.find(tag('rPr'))
                        if rp is not None and rp.find(tag('b')) is not None:
                            prop(rp,'color',val='1F4E79')
                spacing=properties_p.find(tag('spacing'))
                if spacing is None:spacing=el('spacing');properties_p.append(spacing)
                spacing.set(tag('before'),'0')
                spacing.set(tag('after'),'50' if paragraph is not content[-1] else '0')
                cell.append(paragraph)
            table.append(row)
        # Each title already has the Heading 2 role; retain its navigation role.
        # Paragraphs moved out of body, so use its next remaining original sibling
        # as the insertion anchor, preserving module headings and section breaks.
        last_index=children.index(paragraphs[-1])
        next_original=next((n for n in children[last_index+1:] if n.getparent() is body),None)
        if next_original is None:body.append(table)
        else:body.insert(body.index(next_original),table)
        spacer=el('p');spacer_props=el('pPr');spacer.append(spacer_props)
        prop(spacer_props,'spacing',before='0',after='140',line='20',lineRule='exact')
        prop(spacer_props,'keepNext',val='0')
        body.insert(body.index(table)+1,spacer)
        cards.append(identifier)
    assert cards==[f'HU-{n:02}' for n in range(1,32)]
    assert [n.text for n in root.xpath('.//w:t',namespaces=NS) if n not in added_labels]==original_texts, 'Text changed or reordered'
    assert [ET.tostring(x) for x in root.xpath('.//w:drawing',namespaces=NS)]==original_drawings, 'Drawings changed'
    assert len(body.findall(tag('tbl')))==31
    parts['word/document.xml']=ET.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True)
    temporary=path.with_suffix('.tarjetas-temporal.docx')
    with ZipFile(temporary,'w') as archive:
        for entry in entries:archive.writestr(entry,parts[entry.filename])
    temporary.replace(path)
    print('PASS: 31 story cards; every existing text node and drawing preserved exactly.')

if __name__=='__main__':
    formatear_documento(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent/'historias_usuarios_ondina_2026-10-18.docx')
