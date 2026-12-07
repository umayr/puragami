import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { designs } from '../scripts/showcase-designs.mjs';
import { createDefaultProject } from '../src/engine/project.js';
import { decodeDesignHash } from '../src/share.js';

const ready=page=>expect(page.getByText('Preview ready')).toBeVisible({timeout:20000});
const readSaved=async page=>{
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Save',exact:true}).click()]);
  return JSON.parse(await readFile(await download.path(),'utf8'));
};
const openTitle=async page=>{
  const summary=page.locator('summary').filter({hasText:'Project settings'});
  if(await summary.locator('..').getAttribute('open')===null)await summary.click();
  return page.getByLabel('Project title');
};

test('share snapshot opens independently of local autosave and stays editable',async ({page,browser})=>{
  const project=createDefaultProject();
  project.title='Été 🌊';project.layout.rows=3;project.layout.columns=4;
  project.layout.silhouette='stencil';project.layout.stencil='1'.repeat(48*48);
  project.shape.family='surface';project.shape.detail=3;project.field.type='ripple';project.view.background='#c6d1d4';
  await page.goto('/');
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.getByLabel('Open project file').setInputFiles({name:'share.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await expect(await openTitle(page)).toHaveValue(project.title);
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
  await page.getByRole('button',{name:'Share design'}).click();
  const dialog=page.getByRole('dialog',{name:'Share design'}),input=dialog.getByLabel('Design URL');
  const url=await input.inputValue();
  expect(decodeDesignHash(new URL(url).hash)).toEqual(project);
  await dialog.getByRole('button',{name:'Copy link'}).click();
  await expect(dialog.getByRole('status')).toContainText('Link selected');
  expect(await input.evaluate(el=>el.selectionEnd-el.selectionStart)).toBe(url.length);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Share design'})).toBeFocused();

  const context=await browser.newContext();
  try{
    const guest=await context.newPage();await guest.goto(url);await ready(guest);
    await expect(guest.getByText('Shared copy · Save to keep edits')).toBeVisible();
    expect(await readSaved(guest)).toEqual(project);
  }finally{await context.close();}

  // Same-document fragment navigation also works over a populated local draft.
  await page.evaluate(url=>{location.hash=new URL(url).hash;},url);
  await expect(page.getByText('Shared copy · Save to keep edits')).toBeVisible();
  const title=await openTitle(page);await title.fill('Unsaved shared edits');await title.press('Tab');
  expect((await readSaved(page)).title).toBe('Unsaved shared edits');
  await page.evaluate(()=>{location.hash='';});
  await expect(await openTitle(page)).toHaveValue(project.title);
});

test('bad link falls back to the local project rather than blocking editing',async ({page})=>{
  await page.goto('/');await expect(page.getByText('Saved locally')).toBeVisible();
  const title=await openTitle(page);await title.fill('Local relief');await title.press('Tab');
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.goto('/#design=v2.not-a-project');
  await expect(page.getByRole('alert')).toContainText('Could not open this design link');
  await expect(await openTitle(page)).toHaveValue('Local relief');
  await page.getByRole('button',{name:'Dismiss link error'}).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('static showcase works without JavaScript and links all eight exact projects',async ({page,browser,baseURL})=>{
  const context=await browser.newContext({javaScriptEnabled:false,baseURL});
  let editorLink;
  try{
    const gallery=await context.newPage();
    const response=await gallery.goto('/showcase.html');expect(response.ok()).toBe(true);
    await expect(gallery.getByRole('heading',{name:'Design showcase'})).toBeVisible();
    const cards=gallery.getByRole('list',{name:'Editable relief designs'}).getByRole('link');
    await expect(cards).toHaveCount(designs.length);
    for(const [index,design] of designs.entries()){
      const card=cards.nth(index);
      const path=await card.getAttribute('href');
      expect(decodeDesignHash(new URL(path,baseURL).hash)).toEqual(design.project);
      const image=card.locator('img');await image.scrollIntoViewIfNeeded();
      await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBe(1120);
      if(index===0)editorLink=path;
    }
  }finally{await context.close();}
  await page.goto('/');
  await page.getByRole('link',{name:'Showcase'}).click();
  await page.getByRole('link',{name:/Porcelain Tide/}).click();
  expect(new URL(page.url()).hash).toBe(new URL(editorLink,baseURL).hash);
  await ready(page);
  expect(await readSaved(page)).toEqual(designs[0].project);
});

test('compact editor keeps actions accessible, with drawer focus returning on Escape',async ({page})=>{
  await page.setViewportSize({width:320,height:675});
  await page.goto('/');
  for(const name of ['Share design','Export parts','Open controls'])await expect(page.getByRole('button',{name,exact:true})).toBeInViewport({ratio:1});
  const trigger=page.getByRole('button',{name:'Open controls'});
  await trigger.click();
  await expect(page.getByRole('button',{name:'Close controls'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#design-sidebar summary').filter({hasText:'Project settings'})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button',{name:'Close controls'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});
