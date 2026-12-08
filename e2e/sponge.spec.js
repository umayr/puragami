import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { decodeDesignHash } from '../src/share.js';

const ready=page=>expect(page.getByText('Preview ready')).toBeVisible();
const download=async(page,action)=>{
  const [file]=await Promise.all([page.waitForEvent('download'),action()]);
  return readFile(await file.path());
};

test('Sponge Bed opens as an editable seeded design and exports perforated parts',async({page})=>{
  await page.goto('/showcase.html');
  await page.getByRole('link',{name:/Sponge Bed/}).click();
  await ready(page);
  await expect(page.getByLabel('Shape',{exact:true})).toHaveValue('sponge');
  const mode=page.getByLabel('Pore type');
  await expect(mode).toHaveValue('through');
  const seed=page.getByRole('spinbutton',{name:'Variation seed value'});
  await expect(seed).toHaveValue('208');
  await seed.fill('928');await seed.press('Tab');
  await mode.selectOption('cups');
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(mode).toHaveValue('through');await expect(seed).toHaveValue('928');await ready(page);

  await page.getByRole('button',{name:'Share design'}).click();
  const link=await page.getByLabel('Design URL').inputValue();
  expect(decodeDesignHash(new URL(link).hash).shape).toMatchObject({family:'sponge',pores:'through',paramSeed:928});
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Inspect first tile'}).click();
  const inspector=page.getByRole('complementary',{name:'Part inspector'});
  await expect(inspector).toContainText('manual label');
  const stl=await download(page,()=>inspector.getByRole('button',{name:'Export selected STL'}).click());
  expect(stl.readUInt32LE(80)).toBeGreaterThan(300);
  await page.getByRole('button',{name:'Export parts'}).click();
  const zip=unzipSync(await download(page,()=>page.getByRole('button',{name:'Download package'}).click()));
  const manifest=JSON.parse(strFromU8(zip['manifest.json']));
  expect(manifest.parts.length).toBeGreaterThan(1);
  expect(manifest.unmarked).toBe(manifest.parts.length);
  expect(manifest.parts[0].mark.reason).toContain('Through-pores');
});
