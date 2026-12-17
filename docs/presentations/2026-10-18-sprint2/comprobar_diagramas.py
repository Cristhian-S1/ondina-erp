"""Inspect generated SVG geometry in the installed Chrome; no exports are written."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
base=Path(__file__).resolve().parent/'diagramas'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    page=b.new_page(viewport={'width':1500,'height':1100})
    for f in sorted(base.glob('*.html')):
        page.goto(f.as_uri());page.evaluate('document.fonts.ready')
        result=page.evaluate('''() => {const s=document.querySelector('svg');const vb=s.viewBox.baseVal;return {texts:s.querySelectorAll('text').length,images:s.querySelectorAll('image').length,outside:[...s.querySelectorAll('text')].filter(t=>{const r=t.getBBox();return r.x<0||r.y<0||r.x+r.width>vb.width||r.y+r.height>vb.height}).map(t=>t.textContent),font:getComputedStyle(s.querySelector('text')).fontFamily}}''')
        result['overlaps']=page.evaluate("""() => {const ts=[...document.querySelectorAll('svg text')],pairs=[];for(let i=0;i<ts.length;i++)for(let j=i+1;j<ts.length;j++){const a=ts[i].getBBox(),b=ts[j].getBBox();if(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y)pairs.push([ts[i].textContent,ts[j].textContent]);}return pairs}""")
        print(f.name,json.dumps(result,ensure_ascii=False))
        assert not result['outside'] and not result['overlaps'], result
    b.close()
