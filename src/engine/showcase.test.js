import { describe, expect, it } from 'vitest';
import { designs } from '../../scripts/showcase-designs.mjs';
import { decodeDesignHash, encodeDesignHash } from '../share.js';
import { tileSTL } from '../export/fabrication.js';
import { generateTile, panelPlan, placeTile, validateMesh } from './geometry.js';
import { fieldValue } from './fields.js';
import { gridMetrics } from './layout.js';
import { BASES, colorIndex, createDefaultProject, FOOTPRINTS, SHAPES, validateProject } from './project.js';

describe('continuous surfaces and tile pose',()=>{
  it('samples the same panel-space function for every top vertex, with the true printable height',()=>{
    const p=createDefaultProject();
    Object.assign(p.layout,{rows:3,columns:4,footprint:'triangle'});
    Object.assign(p.shape,{family:'surface',rotation:156,detail:3,base:'step'});
    const span=gridMetrics(p.layout);
    for(const col of [0,1,2]){
      const tile=generateTile(p,1,col),placed=new Float32Array(tile.positions.length);
      placeTile(tile,placed,0);
      let high=0;
      for(let i=0;i<placed.length;i+=3){
        const [x,y,z]=placed.subarray(i,i+3);
        if(z<=p.shape.baseThickness)continue;
        const expected=p.shape.minHeight+(p.shape.maxHeight-p.shape.minHeight)*fieldValue(p,.5+x/span.width,.5+y/span.height);
        expect(z).toBeCloseTo(expected,4);
        high=Math.max(high,z);
      }
      expect(high).toBeCloseTo(tile.height,4);
    }
  });

  it('keeps watertight solids at preview and export detail for every footprint and base',()=>{
    for(const [footprint] of FOOTPRINTS)for(const [base] of BASES)for(const previewDetail of [0,undefined]){
      const p=createDefaultProject();Object.assign(p.shape,{family:'surface',base,detail:3});p.layout.footprint=footprint;
      const tile=generateTile(p,1,2,false,previewDetail);
      expect(validateMesh(tile.positions).valid,`${footprint}/${base}/${previewDetail}`).toBe(true);
    }
    const p=createDefaultProject();Object.assign(p.layout,{rows:100,columns:100,footprint:'hex'});Object.assign(p.shape,{family:'surface',detail:3});
    const plan=panelPlan(p,true);
    expect(plan.first.positions.length/9*plan.count).toBeLessThanOrEqual(1200000);
    expect(tileSTL(p,0,0).length).toBeGreaterThan(84);
    p.print.engrave=false;
    expect(tileSTL(p,0,0).length).toBe(84+generateTile(p,0,0).positions.length/9*50);
  });

  it('keeps pose deterministic and does not alter identity, footprint or colour assignment',()=>{
    const p=createDefaultProject();p.shape.family='peak';
    const a=generateTile(p,2,3);
    for(const pose of ['flow','scatter']){
      p.shape.pose=pose;p.shape.variation=1;
      const b=generateTile(p,2,3);
      expect(b.positions).toEqual(generateTile(p,2,3).positions);
      expect(b.positions).not.toEqual(a.positions);
      expect([b.id,b.transform,b.bottom,b.assemblyAngle,colorIndex(p,b)]).toEqual([a.id,a.transform,a.bottom,a.assemblyAngle,colorIndex(p,a)]);
      p.shape.variation=0;
      expect(generateTile(p,2,3).positions).toEqual(a.positions);
    }
    p.shape.variation=1;
    const before=generateTile(p,2,3).positions;p.field.seed++;
    expect(generateTile(p,2,3).positions).not.toEqual(before);
  });

  it('keeps pose-enabled shape profiles manifold across footprints',()=>{
    for(const [footprint] of FOOTPRINTS)for(const [family] of SHAPES)for(const pose of ['flow','scatter']){
      const p=createDefaultProject();p.layout.footprint=footprint;
      Object.assign(p.shape,{family,pose,variation:1,rotation:144,offsetX:.45,offsetY:-.45,taper:.92});
      expect(validateMesh(generateTile(p,1,3).positions).valid,`${footprint}/${family}/${pose}`).toBe(true);
    }
  });

  it('migrates old layouts without changing their fixed pose',()=>{
    const p=createDefaultProject(),old={...p,schemaVersion:3,generatorVersion:3};delete old.shape.pose;delete old.shape.variation;
    const current=validateProject(old);
    expect(current).toMatchObject({schemaVersion:5,generatorVersion:5,shape:{pose:'fixed',variation:.6,paramVariation:0}});
  });

  it('preserves the full project used for every gallery render',()=>{
    expect(new Set(designs.map(d=>d.id)).size).toBe(designs.length);
    for(const {project} of designs)expect(decodeDesignHash(encodeDesignHash(project))).toEqual(project);
  });
});
