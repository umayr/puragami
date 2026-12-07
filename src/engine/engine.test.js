import { describe, expect, it } from 'vitest';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { unzipSync } from 'fflate';
import { createDefaultProject, dimensions, parseProject, validateProject, colorIndex, reassignColours } from './project.js';
import { fieldValue, generateTile, generatePanel, validateMesh } from './geometry.js';
import { assemblySVG, buildPackage, tileSTL } from '../export/fabrication.js';

const project = () => createDefaultProject();
const meshVolume = (positions) => validateMesh(positions);

describe('project and geometry engine', () => {
  it.each(['taper', 'peak'])('generates a closed, positively wound %s solid', family => {
    const p = project(); p.shape.family = family;
    const tile = generateTile(p, 0, 0);
    const check = meshVolume(tile.positions);
    expect(check.valid, check.errors.join('; ')).toBe(true);
    expect(check.volume).toBeGreaterThan(0);
    expect(tile.positions.length / 9).toBe(family === 'peak' ? 14 : 20);
  });

  it.each(['wave', 'rings', 'bulge', 'noise'])('evaluates %s fields as finite, bounded values', type => {
    const p = project(); p.field.type = type;
    for (const [u, v] of [[0, 0], [.5, .5], [1, 1], [.19, .73]]) {
      const result = fieldValue(p, u, v);
      expect(Number.isFinite(result)).toBe(true);
      expect(result).toBeGreaterThanOrEqual(0);
      expect(result).toBeLessThanOrEqual(1);
    }
  });

  it('provides deterministic and spatially coherent seeded noise', () => {
    const p = project(); p.field.type = 'noise';
    const a = fieldValue(p, .401, .601), b = fieldValue(p, .402, .601);
    expect(fieldValue(p, .401, .601)).toBe(a);
    expect(Math.abs(a - b)).toBeLessThan(.1);
    p.field.seed++;
    expect(fieldValue(p, .401, .601)).not.toBe(a);
  });

  it('computes panel dimensions and rejects invalid projects and oversized JSON', () => {
    const p = project(); p.layout = { ...p.layout, rows: 2, columns: 3, tileSize: 10, gap: 2 };
    expect(dimensions(p)).toEqual({ width: 34, height: 22, depth: 60, count: 6 });
    expect(() => validateProject({ ...p, shape: { ...p.shape, family: 'unknown' } })).toThrow();
    expect(() => parseProject(' '.repeat(1048577))).toThrow(/1MiB/);
    expect(() => parseProject('{')).toThrow();
  });

  it('keeps panel bounds nonzero and extent centered after rotation', () => {
    const p = project(); p.layout = { ...p.layout, rows: 2, columns: 3, tileSize: 10, gap: 2 };
    p.shape.rotation = 90; p.shape.alternate = false;
    const bounds = p.layout.columns * p.layout.tileSize + (p.layout.columns - 1) * p.layout.gap;
    const tiles = Array.from({ length: 6 }, (_, i) => generateTile(p, Math.floor(i / 3), i % 3));
    const xs = tiles.map(t => t.transform[12]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0);
    const matrixX = (tile, x, y) => tile.transform[0] * x + tile.transform[4] * y + tile.transform[12];
    const corners = tiles.flatMap(t => [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, y]) => matrixX(t, x, y)));
    expect(Math.max(...corners) - Math.min(...corners)).toBeCloseTo(bounds);
    expect((Math.max(...corners) + Math.min(...corners)) / 2).toBeCloseTo(0);
  });

  it('round-trips binary STL independently and preserves generated bounds', () => {
    const p = project(); p.print.engrave=false;
    const tile = generateTile(p, 0, 0), bytes = tileSTL(p, 0, 0);
    const independent = new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const position = independent.getAttribute('position');
    expect(position.count).toBe(tile.positions.length / 3);
    const parsed = new Float32Array(position.array);
    expect(validateMesh(parsed).valid).toBe(true);
    expect(Array.from(parsed)).toEqual(Array.from(tile.positions));
    independent.dispose();
  });

  it('maps palette positions using columns, not rows', () => {
    const p = project(); p.layout.rows = 3; p.layout.columns = 5;
    const assigned = reassignColours(p, 'position');
    expect(colorIndex(assigned, { column: 0, value: .99 })).toBe(0);
    expect(colorIndex(assigned, { column: 4, value: 0 })).toBe(4);
  });

  it('escapes project title and tile id in the assembly SVG', () => {
    const p = project(); p.title = '<script & "title">';
    const svg = assemblySVG(p, [{ id: '<tile&>', row: 0, column: 0 }]);
    expect(svg).toContain('&lt;script &amp; &quot;title&quot;&gt;');
    expect(svg).toContain('&lt;tile&amp;&gt;');
    expect(svg).not.toContain('<script');
  });

  it('builds a ZIP with project, manifest, SVG and per-tile STL files', async () => {
    const p = project(); p.layout = { ...p.layout, rows: 1, columns: 2, tileSize: 10, gap: 1 };
    const progress = [], archive = await buildPackage(reassignColours(p,'position'), { onProgress: x => progress.push(x) });
    const files = unzipSync(archive);
    expect(Object.keys(files)).toEqual(expect.arrayContaining(['project.json', 'manifest.json', 'assembly.svg', 'README.txt', 'parts/R01-C01-colour1.stl', 'parts/R01-C02-colour5.stl']));
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
    expect(manifest.parts).toHaveLength(2);
    expect(manifest.parts[1].paletteIndex).toBe(4);
    expect(new TextDecoder().decode(files['assembly.svg'])).toContain('R01-C02');
    expect(progress[0]).toBe(0); expect(progress.at(-1)).toBe(1);
  });

  it('cancels an export before progress or packaging begins', async () => {
    const controller = new AbortController(); controller.abort();
    const progress = [];
    await expect(buildPackage(project(), { signal: controller.signal, onProgress: x => progress.push(x) })).rejects.toMatchObject({ name: 'AbortError' });
    expect(progress).toEqual([]);
  });

  it('keeps boundary parameter combinations manifold and panel geometry nonzero', () => {
    for(const family of ['peak','taper'])for(const tileSize of [5,200])for(const height of [1,200]){
      const p=project();p.layout={...p.layout,rows:2,columns:3,tileSize,gap:.5};p.shape.family=family;p.shape.baseThickness=.2;p.shape.minHeight=height;p.shape.maxHeight=height;p.shape.taper=.05;
      p.shape.offsetX=family==='peak'?.45:.45;p.shape.offsetY=-.45;p.shape.rotation=270;p.shape.alternate=true;
      const tile=generateTile(p,1,2),check=validateMesh(tile.positions);expect(check.valid,check.errors.join(';')).toBe(true);
      const panel=generatePanel(p);expect(panel.positions.some(v=>v!==0)).toBe(true);expect(panel.tiles).toHaveLength(6);
      const metadata=panel.tiles[5],m=tile.transform;
      for(let i=0;i<tile.positions.length;i+=3){const j=metadata.start*3+i,x=tile.positions[i],y=tile.positions[i+1];expect(panel.positions[j]).toBeCloseTo(m[0]*x+m[4]*y+m[12],3);expect(panel.positions[j+1]).toBeCloseTo(m[1]*x+m[5]*y+m[13],3);}
    }
  });

  it('rejects broken edges, inverted winding and non-finite meshes', () => {
    const mesh=generateTile(project(),0,0).positions;
    expect(validateMesh(mesh.slice(9)).valid).toBe(false);
    const reversed=mesh.slice();for(let i=0;i<reversed.length;i+=9)for(let axis=0;axis<3;axis++){const value=reversed[i+3+axis];reversed[i+3+axis]=reversed[i+6+axis];reversed[i+6+axis]=value;}
    expect(validateMesh(reversed).valid).toBe(false);reversed[0]=NaN;expect(validateMesh(reversed).valid).toBe(false);
  });

  it('uses the generated panel transform and rotation in the asymmetric assembly manifest', async () => {
    const p = project(); p.layout = { ...p.layout, rows: 1, columns: 2, tileSize: 10, gap: 1 };
    p.shape.rotation = 90; p.shape.alternate = true;
    const generated = generateTile(p, 0, 1);
    const files = unzipSync(await buildPackage(p));
    const part = JSON.parse(new TextDecoder().decode(files['manifest.json'])).parts[1];
    expect(part.transform).toEqual(Array.from(generated.transform));
    expect(part.transform[0]).toBeCloseTo(0);
    expect(part.transform[1]).toBeCloseTo(-1);
    expect(part.transform[12]).not.toBe(part.transform[13]);
  });
});
