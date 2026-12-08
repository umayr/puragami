import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync,strFromU8 } from 'fflate';
import { decodeDesignHash } from '../src/share.js';

const ready=page=>expect(page.getByText('Preview ready')).toBeVisible({timeout:20000});
const snapshot=async page=>{
  await page.getByRole('button',{name:'Share design'}).click();
  const value=decodeDesignHash(new URL(await page.getByLabel('Design URL').inputValue()).hash);
  await page.keyboard.press('Escape');return value;
};
const download=async(page,action)=>{
  const [file]=await Promise.all([page.waitForEvent('download'),action()]);
  return readFile(await file.path());
};

test('irregular shoal geometry and plate preview stay editable and pack with real part sizes',async({page})=>{
  await page.goto('/showcase.html');await page.getByRole('link',{name:/Coral Shoal/}).click();await ready(page);
  const footprint=page.getByLabel('Footprint',{exact:true}),gap=page.getByRole('spinbutton',{name:'Gap value',exact:true});
  await expect(footprint).toHaveValue('organic');await expect(gap).toHaveValue('0.25');
  await expect(page.getByLabel('Shape',{exact:true})).toHaveValue('flared');
  await footprint.selectOption('circle');await expect(gap).toHaveValue('0.5');
  await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(gap).toHaveValue('0.25');
  const seed=page.getByRole('spinbutton',{name:'Cell seed value'});
  await seed.fill('927');await seed.press('Tab');
  const rows=page.getByRole('spinbutton',{name:'Rows value'}),columns=page.getByRole('spinbutton',{name:'Columns value'});
  await rows.fill('3');await rows.press('Tab');await columns.fill('3');await columns.press('Tab');await ready(page);
  const project=await snapshot(page);
  expect(project.layout.cellSeed).toBe(927);expect(project.print.spacing).toBe(3);
  await page.getByRole('button',{name:'Export parts'}).click();
  const zip=unzipSync(await download(page,()=>page.getByRole('button',{name:'Download package'}).click()));
  const manifest=JSON.parse(strFromU8(zip['manifest.json']));
  expect(manifest.parts).toHaveLength(9);
  expect(new Set(manifest.parts.map(p=>p.dimensions[0])).size).toBe(9);
  expect(manifest.parts.some(p=>p.mark.marked)).toBe(true);
});

test('match a bundled filament palette and keep personal spools separate',async({page})=>{
  await page.goto('/');await ready(page);
  await page.getByRole('button',{name:'Match filament colours'}).click();
  await expect(page.getByText(/30,176 nominal swatches/)).toBeVisible({timeout:15000});
  await page.getByLabel('Make',{exact:true}).selectOption('Bambu Lab');
  await page.getByLabel('Palette target').selectOption('Warm reef');
  await page.getByRole('button',{name:'Suggest palette'}).click();
  await expect(page.getByRole('list',{name:'Suggested filaments'})).toContainText('Bambu Lab');
  await page.getByRole('button',{name:'Apply suggested colours'}).click();
  const amount=page.getByRole('spinbutton',{name:'Colour randomness value'});await amount.fill('.8');await amount.press('Tab');
  await page.getByLabel('Colour distribution').selectOption('clusters');
  const {palette}=await snapshot(page);expect(palette.randomAmount).toBe(.8);expect(palette.randomStyle).toBe('clusters');
  expect(palette.spools.some(id=>id?.startsWith('sm:'))).toBe(true);
  await page.getByLabel('Filament source').selectOption('own');await page.getByText('Manage my spools (0)').click();
  await page.getByLabel('Spool make').fill('My test make');await page.getByLabel('Spool colour name').fill('My private spool name');
  await page.getByRole('button',{name:'Save spool locally'}).click();
  await expect(page.getByRole('list',{name:'My spools'})).toContainText('My private spool name');
  await page.reload();await ready(page);await page.getByRole('button',{name:'Match filament colours'}).click();
  await page.getByLabel('Filament source').selectOption('own');await page.getByText('Manage my spools (1)').click();
  await expect(page.getByRole('list',{name:'My spools'})).toContainText('My private spool name');
  expect(JSON.stringify(await snapshot(page))).not.toContain('My private spool name');
});

test('a local image drives height bands without putting source image bytes in the project',async({page})=>{
  await page.goto('/');await ready(page);
  const base64=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=32;
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,16,32);ctx.fillStyle='#000';ctx.fillRect(16,0,16,32);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('Pattern',{exact:true}).selectOption('height-map');
  await page.getByLabel('Load height map image').setInputFiles({name:'source-private.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')});
  await page.getByLabel('Height bands').selectOption('6');await ready(page);
  const project=await snapshot(page);
  expect(project.field).toMatchObject({type:'height-map',levels:6});
  expect(project.field.heightMap).toHaveLength(24*24);expect(project.field.heightMap).toMatch(/^f+0+/);
  expect(JSON.stringify(project)).not.toContain('source-private');
});