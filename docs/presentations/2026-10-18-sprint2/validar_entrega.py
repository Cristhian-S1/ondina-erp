"""Validate the reconciled story catalog, diagrams and authored DOCX package."""
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET
import json,re,hashlib,sys
BASE=Path(__file__).resolve().parent

def validate():
    data={int(k):v for k,v in json.loads((BASE/'historias-conciliadas.json').read_text()).items()}
    assert sorted(data)==list(range(1,32))
    source=(BASE/'verificacion-estado.md').read_text().split('## 1. Tabla maestra')[1].split('## 2.')[0]
    source_states={}
    for line in source.splitlines():
        if re.match(r'\| HU-\d\d \|',line):
            cells=[x.strip() for x in line.strip('|').split('|')];source_states[int(cells[0][3:])]=cells[4]
    assert {n:v['status'] for n,v in data.items()}==source_states
    if '--markitdown' in sys.argv:
        recovered=Path(sys.argv[sys.argv.index('--markitdown')+1]).read_text().replace('**','')
        for n,v in data.items():
            block=re.search(rf'HU-{n:02} {re.escape(v["title"])}(.*?)(?=HU-\d\d |\Z)',recovered,re.S)
            assert block and 'Estado: '+v['status'] in block.group(1), (n,'markitdown mismatch')
        print('PASS markitdown: all 31 stories with their exact reconciled statuses.')
    md=(BASE/'historias_usuarios_ondina_2026-10-18.md').read_text()
    valid={'Completada','Completada con observaciones','Parcial','Pendiente Sprint 2','Retirada'}
    for n,v in data.items():
        assert v['status'] in valid
        part=re.search(rf'### HU-{n:02} .*?(?=\n### |\n## |\Z)',md,re.S).group()
        assert f'**Estado: {v["status"]}**' in part
        assert '**Qué falta:**' in part
    assert len(list((BASE/'diagramas').glob('*.html')))==5
    assert len(list((BASE/'diagramas').glob('*.png')))==5
    doc=BASE/'historias_usuarios_ondina_2026-10-18.docx'
    ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main','wp':'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'}
    with ZipFile(doc) as z:
        root=ET.fromstring(z.read('word/document.xml'))
        cards=root.findall('./w:body/w:tbl',ns)
        assert len(cards)==31,len(cards)
        captions=[t.find('w:tblPr/w:tblCaption',ns).get('{'+ns['w']+'}val') for t in cards]
        assert captions==[f'HU-{n:02}' for n in range(1,32)]
        for table in cards:
            rows=table.findall('w:tr',ns)
            assert len(rows)==7, 'Each story must have seven section rows'
            row_texts=[''.join(row.itertext()) for row in rows]
            for index,label in enumerate(['Requerimiento asociado:', 'Rol:', 'Descripción', 'Situación actual:', 'Qué falta:', 'Criterios de aceptación'],1):
                assert row_texts[index].startswith(label), row_texts[index]
            borders=table.findall('w:tblPr/w:tblBorders/*',ns)
            assert all(edge.get('{'+ns['w']+'}color')=='1F4E79' for edge in borders)
            assert all(int(edge.get('{'+ns['w']+'}sz'))>=12 for edge in borders)
            fill=rows[0].find('w:tc/w:tcPr/w:shd',ns)
            assert fill.get('{'+ns['w']+'}fill')=='1F4E79'
        pictures=root.findall('.//a:blip',ns)
        assert len(pictures)==6,len(pictures) # five diagrams plus requested cover logo
        captions=[x.get('descr','') for x in root.findall('.//wp:docPr',ns)]
        assert sum('las fichas del documento' in x for x in captions)==5
        paras=[''.join(e.itertext()) for e in root.findall('.//w:p',ns)]
        text='\n'.join(paras)
        assert len(re.findall(r'^Estado: ',text,re.M))==31
        for n,v in data.items():
            index=next(i for i,p in enumerate(paras) if p.startswith(f'HU-{n:02} '+v['title']))
            assert paras[index+1]=='Estado: '+v['status'],n
        assert len(z.testzip() or '')==0
    from PIL import Image
    for png in (BASE/'diagramas').glob('*.png'):
        with Image.open(png) as im:assert im.size==(2880,2000),(png,im.size)
    print('PASS: source statuses match; presentation PNGs are 2880 x 2000; 31 unique story fichas and status lines; five HTMLs; five PNGs; six embedded images (logo plus five diagrams); DOCX ZIP intact.')

if __name__=='__main__':validate()
