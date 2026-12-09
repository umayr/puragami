"""Check native import by comparing plate geometry and slots after real slicer re-export."""
import argparse
from pathlib import Path
import subprocess
import tempfile
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CREATE = """
import {readFileSync,writeFileSync} from 'node:fs';
import {buildPackage} from './src/export/fabrication.js';
import {createDefaultProject,reassignColours} from './src/engine/project.js';
const [vendor,output]=process.argv.slice(1), p=createDefaultProject();
Object.assign(p.layout,{rows:1,columns:2}); p.print.engrave=false;
p.palette.colors=['#805040','#ffffff'];
const plate=await buildPackage(reassignColours(p,vendor==='prusa'?'solid':'position'),{
  packed:true, plateIndex:1, group:'mixed',format:vendor,filaments:{0:1,1:2},
  templateBytes:readFileSync(`test-fixtures/native/${vendor}.3mf`)
});
writeFileSync(output,plate.bytes);
"""


def placements(path, vendor):
    with ZipFile(path) as archive:
        model = ET.fromstring(archive.read('3D/3dmodel.model'))
        config = 'model_settings.config' if vendor == 'bambu' else 'Slic3r_PE_model.config'
        metadata = ET.fromstring(archive.read('Metadata/' + config))
        parts = {}
        for item in model.findall('{*}build/{*}item'):
            oid = item.attrib['objectid']
            obj = model.find(f"{{*}}resources/{{*}}object[@id='{oid}']")
            settings = metadata.find(f"object[@id='{oid}']")
            name = settings.find("metadata[@key='name']").attrib['value']
            slot = settings.find("metadata[@key='extruder']").attrib['value']
            transform = list(map(float, item.attrib['transform'].split()))
            # The test packs without rotating. Slicers may recenter local meshes.
            if transform[:9] != [1,0,0,0,1,0,0,0,1]:
                raise ValueError(f"Unexpected build transform: {transform}")
            component = obj.find('{*}components/{*}component')
            if component is not None:
                subpath = next(v for k,v in component.attrib.items() if k.endswith('}path'))
                if list(map(float, component.attrib['transform'].split())) != [1,0,0,0,1,0,0,0,1,0,0,0]:
                    raise ValueError('Unexpected component transform')
                obj = ET.fromstring(archive.read(subpath.lstrip('/'))).find(
                    f"{{*}}resources/{{*}}object[@id='{component.attrib['objectid']}']")
            vertices = obj.findall('{*}mesh/{*}vertices/{*}vertex')
            world = sorted(tuple(round(float(v.attrib[k])+t, 4) for k,t in zip('xyz',transform[9:])) for v in vertices)
            if name in parts or not world:
                raise ValueError(f"Duplicate or empty part: {name}")
            parts[name] = (slot, world, len(obj.findall('{*}mesh/{*}triangles/{*}triangle')))
        return parts


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--bambu', required=True, type=Path)
    args.add_argument('--prusa', required=True, type=Path)
    cli = args.parse_args()
    for vendor in ['bambu', 'prusa']:
        binary = getattr(cli, vendor).resolve(strict=True)
        with tempfile.TemporaryDirectory(prefix='puragami-slicer-') as folder:
            tmp = Path(folder)
            src, out = tmp/'plate.3mf', tmp/'roundtrip.3mf'
            subprocess.run(['node','--input-type=module','-e',CREATE,vendor,src], cwd=ROOT, check=True)
            cmd = [binary,'--datadir',tmp/'settings','--export-3mf']
            if vendor == 'prusa':
                cmd.append('--output')
            subprocess.run([*cmd,out,src], cwd=tmp, check=True, timeout=90)
            expected = placements(src, vendor)
            if {k:v[0] for k,v in expected.items()} != {'R01-C01':'1','R01-C02':'2' if vendor=='bambu' else '1'}:
                raise ValueError(f'{vendor}: unexpected source parts or slots')
            if placements(out, vendor) != expected:
                raise ValueError(f'{vendor}: round-trip changed geometry, positions or slots')
            print(f'{vendor}: verified two named parts, world-space vertices, triangle counts and slots')


if __name__ == '__main__':
    main()
