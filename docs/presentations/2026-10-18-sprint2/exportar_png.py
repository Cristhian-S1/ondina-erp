"""Use diagram-design's exact PNG exporter with the installed Google Chrome.
The only adaptation selects the existing host browser instead of a download.
Run in the coordinator-approved temporary Playwright environment.
"""
from pathlib import Path
from unittest.mock import patch
import importlib.util
from playwright.sync_api import BrowserType
BASE=Path(__file__).resolve().parent
helper=Path('/tmp/claude-1000/-home-cristhian-Documents-ondina/4bc658f7-1d56-427f-8531-47c31c03d3a3/scratchpad/diagram-design/skills/diagram-design/scripts/export_png.py')
spec=importlib.util.spec_from_file_location('diagram_design_export',helper)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
original=BrowserType.launch

def launch_existing_chrome(self,**kwargs):
    return original(self,channel='chrome',**kwargs)

if __name__=='__main__':
    assert (BASE/'historias-conciliadas.json').exists(), 'Reconcile the verified source before final export.'
    with patch.object(BrowserType,'launch',launch_existing_chrome):
        for f in sorted((BASE/'diagramas').glob('*.html')):
            mod.rasterize(f,f.with_suffix('.png'),2)
            print(f.with_suffix('.png').name)
