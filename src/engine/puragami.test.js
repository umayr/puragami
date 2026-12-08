import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { createDefaultProject, parseProject, dimensions, colorIndex, reassignColours, usePrinterPreset, SHAPES, BASES } from './project.js';
import { fieldValue, generateTile, generatePanel, validateMesh } from './geometry.js';
import { randomizeProject } from './randomize.js';
import { engraveBack } from '../export/engraving.js';
import { buildPackage } from '../export/fabrication.js';
import { packPlates } from '../export/plates.js';

const doc = () => createDefaultProject();
const json = bytes => JSON.parse(strFromU8(bytes));

describe('Puragami V2 regressions', () => {
  it('migrates V1 without changing original height samples, palette bands or orientation', () => {
    const old=doc();old.schemaVersion=old.generatorVersion=1;
    old.layout={rows:3,columns:5,tileSize:30,gap:1};
    old.shape={family:'taper',minHeight:6,maxHeight:60,baseThickness:2,taper:.32,offsetX:.12,offsetY:-.06,rotation:90,alternate:false};
    old.palette={mode:'height',colors:old.palette.colors};delete old.view.wireframe;
    for(const key of ['preset','margin','spacing','nozzle','engrave'])delete old.print[key];
    const migrated=parseProject(JSON.stringify(old));
    expect(migrated.schemaVersion).toBe(6);expect(migrated.print.engrave).toBe(false);
    expect(migrated.layout.footprint).toBe('square');expect(dimensions(migrated)).toEqual(dimensions(old));
    const tile=generateTile(migrated,1,3),value=fieldValue(old,3.5/5,1-1.5/3);
    expect(tile.value).toBe(value);expect(tile.positions.length/9).toBe(20);
    expect(tile.transform.slice(0,8)).toEqual([0,1,0,0,-1,0,0,0]);
    expect(colorIndex(migrated,tile)).toBe(Math.floor(value*old.palette.colors.length));
  });

  it('locks RGB through footprint, shape, field and grid edits until explicitly reassigned', () => {
    const p=doc(),tile={row:0,column:0};const original=p.palette.colors[colorIndex(p,tile)];
    p.shape.family='coral';p.layout.footprint='hex';p.layout.rows=2;p.layout.columns=3;
    Object.assign(p.field,{type:'bulge',invert:true,radius:.05});
    expect(p.palette.colors[colorIndex(p,tile)]).toBe(original);
    expect(colorIndex(reassignColours(p),tile)).toBe(p.palette.colors.length-1);
    expect(colorIndex(parseProject(JSON.stringify(p)),tile)).toBe(colorIndex(p,tile));
  });

  it('randomizes reproducibly by category without changing the printer or locked palette', () => {
    const p=doc(),a=randomizeProject(p,'shape',123),b=randomizeProject(p,'shape',123);
    expect(a).toEqual(b);expect(a.shape).not.toEqual(p.shape);expect(a.layout).toEqual(p.layout);expect(a.field).toEqual(p.field);
    const full=randomizeProject(p,'all',987);expect(full.layout).not.toEqual(p.layout);expect(full.field).not.toEqual(p.field);expect(full.print).toEqual(p.print);expect(full.palette).toEqual(p.palette);
    expect(randomizeProject(p,'palette',1).palette.colors).not.toEqual(p.palette.colors);
  });

  it('keeps every footprint/family/base combination manifold at oblique and extreme settings', () => {
    for(const footprint of ['square','hex'])for(const [family] of SHAPES)for(const [base] of BASES)for(const rotation of [0,44.9,45,73,179.5,359]){
      const p=doc();Object.assign(p.layout,{footprint,tileSize:17});Object.assign(p.shape,{family,base,rotation,offsetX:.44,offsetY:-.38,taper:.92,cupDepth:.1,lobes:11});
      const tile=generateTile(p,1,1),check=validateMesh(tile.positions);
      expect(check.valid,`${footprint}/${family}/${base}/${rotation}: ${check.errors.join(', ')}`).toBe(true);
      expect(check.volume).toBeGreaterThan(0);
      expect(check.bounds.min[2]).toBe(0);expect(check.bounds.max[2]).toBeCloseTo(tile.height,4);
    }
  });

  it('centres hex tiles and leaves a physical gap between staggered neighbours', () => {
    const p=doc();Object.assign(p.layout,{rows:2,columns:3,tileSize:20,gap:2,footprint:'hex'});p.shape.rotation=37;
    const panel=generatePanel(p),[a,b]=panel.tiles,c=panel.tiles[3];
    expect(panel.width).toBeCloseTo(75);expect(panel.height).toBeCloseTo(42.14657);
    expect(b.center[0]-a.center[0]).toBeCloseTo(22);expect(c.center[0]-a.center[0]).toBeCloseTo(11);
    expect(Math.hypot(c.center[0]-a.center[0],c.center[1]-a.center[1])).toBeCloseTo(22);
    let min=Infinity,max=-Infinity;for(let i=0;i<panel.positions.length;i+=3){min=Math.min(min,panel.positions[i]);max=Math.max(max,panel.positions[i]);}
    expect(min).toBeCloseTo(-panel.width/2);expect(max).toBeCloseTo(panel.width/2);
  });

  it.each(['square','hex'])('recesses a six-digit code in %s while keeping a flat, closed print bed face',footprint=>{
    const p=doc();p.layout.footprint=footprint;p.shape.base='bevel';
    const tile=generateTile(p,1,4),engraved=engraveBack(tile,p),before=validateMesh(tile.positions),after=validateMesh(engraved.positions);
    expect(engraved.marked,engraved.reason).toBe(true);expect(engraved.text).toBe('002005');expect(after.valid).toBe(true);expect(after.volume).toBeLessThan(before.volume);expect(after.bounds).toEqual(before.bounds);
    p.print.engrave=false;expect(engraveBack(tile,p)).toMatchObject({marked:false,positions:tile.positions});
    p.print.engrave=true;p.layout.tileSize=5;expect(engraveBack(generateTile(p,1,4),p)).toMatchObject({marked:false,reason:expect.any(String)});
  });

  it('maps a rotated rear mark with the correct left-right mirror and arrow sign', async()=>{
    const p=doc();p.layout.rows=1;p.layout.columns=2;p.shape.rotation=90;
    const files=unzipSync(await buildPackage(p)),front=strFromU8(files['assembly.svg']),rear=strFromU8(files['assembly-rear.svg']);
    expect(front).toMatch(/data-part="R01-C01" transform="translate\(15 15\)"/);expect(front).toContain('rotate(-90)');
    expect(rear).toMatch(/data-part="R01-C01" transform="translate\(46 15\)"/);expect(rear).toContain('rotate(90)');expect(rear).toContain('001001');
  });

  it('packs bounded, non-overlapping colour plates with millimetre 3MF transforms and numbered objects',async()=>{
    let p=doc();p.layout={...p.layout,rows:3,columns:4,tileSize:29,footprint:'hex'};p=reassignColours(p,'position');
    Object.assign(p.print,{bedX:78,bedY:64,bedZ:120,margin:6,spacing:4});
    const files=unzipSync(await buildPackage(p,{packed:true})),m=json(files['manifest.json']);
    expect(m.parts).toHaveLength(12);expect(m.plates.length).toBeGreaterThan(4);
    const parts=new Map(m.parts.map(part=>[part.id,part]));
    for(const plate of m.plates){
      const inner=unzipSync(files[plate.filename]);expect(Object.keys(inner)).toEqual(expect.arrayContaining(['[Content_Types].xml','_rels/.rels','3D/3dmodel.model']));
      const model=strFromU8(inner['3D/3dmodel.model']);expect(model).toContain('unit="millimeter"');
      expect([...model.matchAll(/<object /g)]).toHaveLength(plate.parts.length);
      for(const [i,pos] of plate.parts.entries()){
        const part=parts.get(pos.id),[w,d]=part.dimensions;
        expect(part.paletteIndex).toBe(plate.paletteIndex);expect(part.plate).toBe(plate.number);
        expect(pos.x).toBeGreaterThanOrEqual(6);expect(pos.y).toBeGreaterThanOrEqual(6);expect(pos.x+w).toBeLessThanOrEqual(72);expect(pos.y+d).toBeLessThanOrEqual(58);
        expect(model).toContain(`name="${part.id}"`);expect(model).toContain(`transform="1 0 0 0 1 0 0 0 1 ${pos.x} ${pos.y} 0"`);
        for(const prev of plate.parts.slice(0,i)){const [pw,pd]=parts.get(prev.id).dimensions;expect(pos.x+w+4<=prev.x||prev.x+pw+4<=pos.x||pos.y+d+4<=prev.y||prev.y+pd+4<=pos.y).toBe(true);}
      }
    }
    expect(()=>packPlates(p.print,[{id:'oversized',paletteIndex:0,dimensions:[75,20,50]}])).toThrow(/oversized.*fit/);
    expect(usePrinterPreset(p,'a1-mini').print).toMatchObject({bedX:180,bedY:180,bedZ:180});
  });
});
