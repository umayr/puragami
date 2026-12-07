import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';

const ready = page => expect(page.getByText('Preview ready')).toBeVisible({ timeout: 30000 });
const openSection = async (page, title) => {
  const summary = page.locator('summary').filter({ hasText: title });
  if ((await summary.locator('..').getAttribute('open')) === null) await summary.click();
};
const setNumber = async (page, label, value) => {
  const input = page.getByRole('spinbutton', { name: `${label} value` });
  await input.fill(String(value));
  await input.press('Tab');
};
const downloaded = async (page, action) => {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  const path = await download.path();
  return { name: download.suggestedFilename(), bytes: await readFile(path) };
};

const pageErrors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const errors = [];
  pageErrors.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  const origin=new URL(process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:5173').origin;
  page.on('request',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==origin)errors.push(`Unexpected external request: ${request.url()}`);});
  await page.goto('/');
  await ready(page);
});
test.afterEach(async ({page}) => {expect(pageErrors.get(page)).toEqual([]);});

test('canvas, dimensions, shape, pattern, palette and edit history work', async ({ page }) => {
  await expect(page.locator('canvas')).toBeVisible();
  await openSection(page, 'Layout');
  await setNumber(page, 'Rows', 12);
  await expect(page.getByText('619 × 371 mm').first()).toBeVisible();
  await openSection(page, 'Shape');
  await page.getByLabel('Shape', { exact: true }).selectOption('peak');
  await openSection(page, 'Pattern');
  await page.getByLabel('Pattern', { exact: true }).selectOption('rings');
  await expect(page.getByLabel('Radius value')).toBeVisible();
  await expect(page.getByLabel('Phase value')).toBeVisible();
  await openSection(page, 'Palette');
  await page.getByRole('button', { name: 'Use Ocean palette' }).click();
  await expect(page.getByLabel('Colour 1',{exact:true})).toHaveValue('#d8f3dc');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('Colour 1',{exact:true})).toHaveValue('#f1d4bc');
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(page.getByLabel('Colour 1',{exact:true})).toHaveValue('#d8f3dc');
  await ready(page);
});

test('save JSON, local autosave, reload and validated reimport', async ({ page }) => {
  await page.getByLabel('Project title').fill('E2E study');
  const save = await downloaded(page, () => page.getByRole('button', { name: 'Save' }).click());
  expect(save.name).toContain('.puragami.json');
  expect(JSON.parse(save.bytes.toString()).title).toBe('E2E study');
  await expect(page.getByText('Saved locally')).toBeVisible({ timeout: 10000 });
  await page.reload();
  await ready(page);
  await expect(page.getByLabel('Project title')).toHaveValue('E2E study');
  await page.locator('input[aria-label="Open project file"]').setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: save.bytes });
  await expect(page.getByLabel('Project title')).toHaveValue('E2E study');
  await page.locator('input[aria-label="Open project file"]').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('alert')).toBeVisible();
  await page.locator('input[aria-label="Open project file"]').setInputFiles({ name: 'large.json', mimeType: 'application/json', buffer: Buffer.alloc(1024 * 1024 + 1) });
  await expect(page.getByRole('alert')).toContainText('exceeds 1 MiB');
});

test('selected part exports binary STL', async ({ page }) => {
  await page.getByRole('button', { name: 'Inspect first tile' }).click();
  await expect(page.getByRole('heading', {name:'R01-C01',exact:true})).toBeVisible();
  const result = await downloaded(page, () => page.getByRole('button', { name: 'Export selected STL' }).click());
  expect(result.name).toMatch(/\.stl$/i);
  expect(result.bytes.length).toBeGreaterThan(84);
  expect(result.bytes.subarray(0, 5).toString()).not.toBe('solid');
  expect(result.bytes.readUInt32LE(80)).toBeGreaterThan(0);
});

test('package ZIP contains manifest, assembly SVG and parts', async ({ page }) => {
  await page.getByRole('button', { name: 'Export parts' }).click();
  const result = await downloaded(page, () => page.getByRole('button', { name: 'Download package' }).click());
  const files = unzipSync(result.bytes);
  expect(strFromU8(files['manifest.json'])).toContain('"parts"');
  expect(strFromU8(files['assembly.svg'])).toContain('<svg');
  expect(Object.keys(files).some(name => /^parts\/.+\.stl$/.test(name))).toBeTruthy();
});

test('PNG capture downloads an image', async ({ page }) => {
  const result = await downloaded(page, () => page.getByRole('button', { name: 'Download PNG' }).click());
  expect(result.name).toMatch(/\.png$/i);
  expect(result.bytes.subarray(0, 8)).toEqual(Buffer.from([137,80,78,71,13,10,26,10]));
});

test('export cancellation at the stress limit recovers the editor', async ({ page }) => {
  await openSection(page, 'Print profile');
  await page.getByLabel('Engrave rear IDs',{exact:true}).uncheck();
  await setNumber(page, 'Rows', 100);
  await setNumber(page, 'Columns', 100);
  await ready(page);
  await page.getByRole('button', { name: 'Export parts', exact: true }).click();
  await page.getByRole('button', { name: 'Download package' }).click();
  await page.getByRole('button', { name: 'Cancel export', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Download package' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await setNumber(page, 'Rows', 2);
  await setNumber(page, 'Columns', 2);
  await ready(page);
  await expect(page.getByLabel('Rows value',{exact:true})).toHaveValue('2');
  await expect(page.getByRole('button',{name:'Inspect first tile',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Inspect first tile',exact:true}).click();
  await expect(page.getByRole('button',{name:'Export selected STL',exact:true})).toBeEnabled();
});

test('mobile controls open, edit, and close without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open controls' }).click();
  await expect(page.getByRole('complementary', { name: 'Design controls' })).toBeVisible();
  await setNumber(page, 'Rows', 8);
  await page.getByRole('button', { name: 'Close controls', exact:true }).click();
  await expect(page.getByRole('button', { name: 'Open controls' })).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('local storage failure preserves editing and JSON download', async ({page}) => {
  await page.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{get(){throw Error('Storage denied');}});});
  await page.reload();
  await ready(page);
  await expect(page.getByText('Local save unavailable', {exact:true})).toBeVisible();
  await setNumber(page,'Rows',3);
  const saved=await downloaded(page,()=>page.getByRole('button',{name:'Save',exact:true}).click());
  expect(JSON.parse(saved.bytes.toString()).layout.rows).toBe(3);
});

test('numeric fields support clearing, typing and one-step undo', async ({page}) => {
  const input=page.getByRole('spinbutton',{name:'Rows value',exact:true});
  await input.focus();await input.fill('');await expect(input).toHaveValue('');
  await input.pressSequentially('12');await input.press('Tab');await expect(input).toHaveValue('12');
  await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(input).toHaveValue('20');
  await page.getByRole('button',{name:'Redo',exact:true}).click();await expect(input).toHaveValue('12');
});

test('unsupported autosave is preserved until explicit recovery', async ({page}) => {
  await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();
  await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('relief-studio',1);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
    await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put({schemaVersion:99,title:'Original future project'},'autosave');tx.oncomplete=resolve;tx.onerror=reject;});db.close();
  });
  await page.reload();await ready(page);
  await expect(page.getByText('Autosave needs recovery',{exact:true})).toBeVisible();
  await page.getByLabel('Project title').fill('New working copy');
  await expect(page.getByText('Autosave needs recovery',{exact:true})).toBeVisible();
  const original=await downloaded(page,()=>page.getByRole('button',{name:'Download original autosave'}).click());
  expect(JSON.parse(original.bytes.toString()).schemaVersion).toBe(99);
  const stored=await page.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('relief-studio',1);r.onsuccess=()=>resolve(r.result);});const value=await new Promise(resolve=>{const r=db.transaction('projects').objectStore('projects').get('autosave');r.onsuccess=()=>resolve(r.result);});db.close();return value;});
  expect(stored.schemaVersion).toBe(99);
});

test('delayed autosave opens cannot overwrite the newest document', async ({page}) => {
  await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();
  await page.evaluate(()=>{
    const original=IDBFactory.prototype.open;window.__saveOpens=0;window.__delayedOpenDone=false;
    IDBFactory.prototype.open=function(...args){const request=original.apply(this,args),delay=window.__saveOpens++===0?800:0;return new Proxy(request,{
      get(target,key){const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;},
      set(target,key,value){if(key==='onsuccess'&&delay){target[key]=event=>setTimeout(()=>{value(event);window.__delayedOpenDone=true;},delay);}else target[key]=value;return true;}
    });};
  });
  await page.getByLabel('Project title').fill('Older write');await page.getByRole('button',{name:'Fit to view'}).click();
  await page.waitForFunction(()=>window.__saveOpens>=1);
  await page.getByLabel('Project title').fill('Newest write');await page.getByRole('button',{name:'Fit to view'}).click();
  await page.waitForFunction(()=>window.__delayedOpenDone);
  await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();
  await page.reload();await ready(page);await expect(page.getByLabel('Project title')).toHaveValue('Newest write');
});

test('falsy invalid autosaves are preserved rather than overwritten', async ({page}) => {
  await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();
  await page.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('relief-studio',1);r.onsuccess=()=>resolve(r.result);});await new Promise(resolve=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(false,'autosave');tx.oncomplete=resolve;});db.close();});
  await page.reload();await ready(page);await expect(page.getByText('Autosave needs recovery',{exact:true})).toBeVisible();
  const original=await downloaded(page,()=>page.getByRole('button',{name:'Download original autosave'}).click());expect(original.bytes.toString()).toBe('false');
});

test('worker failure disables stale exports and retry restores them', async ({page}) => {
  await page.addInitScript(()=>{const Original=window.Worker;window.Worker=class extends Original {postMessage(data,...rest){if(data.type==='generate'&&window.__failNextGeneration){window.__failNextGeneration=false;queueMicrotask(()=>this.dispatchEvent(new ErrorEvent('error',{cancelable:true,message:'Injected worker failure'})));return;}return super.postMessage(data,...rest);}};});
  await page.reload();await ready(page);await page.getByRole('button',{name:'Inspect first tile'}).click();
  await page.evaluate(()=>{window.__failNextGeneration=true;});await setNumber(page,'Rows',3);
  await expect(page.getByRole('alert')).toContainText('worker stopped');
  await expect(page.getByRole('button',{name:'Export selected STL'})).toBeDisabled();
  await page.getByRole('button',{name:'Retry',exact:true}).click();await ready(page);
  await expect(page.getByRole('button',{name:'Export selected STL'})).toBeEnabled();
});

test('desktop preview fills the viewport and supports rear view, wires and maximize', async ({page}) => {
  await expect(page).toHaveTitle(/Puragami/);
  const canvas=page.locator('canvas');await expect(page.getByRole('button',{name:'Download PNG'})).toBeEnabled();
  await expect.poll(async()=>(await canvas.boundingBox()).height).toBeGreaterThan(750);
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await expect(page.getByText('REAR ASSEMBLY GUIDE')).toBeVisible();
  const before=await canvas.screenshot();
  await page.getByRole('button',{name:'Wireframe',exact:true}).click();
  await expect(page.getByRole('button',{name:'Wireframe',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await page.getByRole('button',{name:'Maximize preview',exact:true}).click();
  await expect(page.getByRole('button',{name:'Exit maximized preview'})).toBeVisible();
  await expect.poll(async()=>Math.round((await canvas.boundingBox()).height)).toBe(1000);
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Maximize preview',exact:true})).toBeVisible();
});

test('new shapes and rotation preserve appearance colours; randomizers undo', async ({page}) => {
  await page.getByRole('button',{name:'Inspect first tile'}).click();const rgb=await page.locator('.selected-colour').innerText();
  await page.getByLabel('Footprint',{exact:true}).selectOption('hex');
  await page.getByLabel('Shape',{exact:true}).selectOption('coral');
  await page.getByLabel('Base profile',{exact:true}).selectOption('bevel');
  await expect(page.getByRole('slider',{name:'Rotation',exact:true})).toBeVisible();await setNumber(page,'Rotation',37);
  await expect(page.getByLabel('Cup depth value')).toBeVisible();
  await page.getByRole('button',{name:'Randomize pattern',exact:true}).click();await ready(page);
  await expect(page.locator('.selected-colour')).toHaveText(rgb);
  const before=await page.getByLabel('Project title').inputValue();
  await page.getByRole('button',{name:'Randomize design',exact:true}).click();
  await expect(page.getByLabel('Project title')).not.toHaveValue(before);
  await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(page.getByLabel('Project title')).toHaveValue(before);
  await expect(page.getByRole('spinbutton',{name:'Rotation value',exact:true})).toHaveValue('37');
});

test('printer preset exports numbered engraved parts in packed 3MF files', async ({page})=>{
  await setNumber(page,'Rows',2);await setNumber(page,'Columns',3);
  await openSection(page,'Print profile');
  await page.getByLabel('Printer',{exact:true}).selectOption('a1-mini');
  await expect(page.getByLabel('Bed width value',{exact:true})).toHaveValue('180');await ready(page);
  await page.getByRole('button',{name:'Export parts',exact:true}).click();
  const result=await downloaded(page,()=>page.getByRole('button',{name:'Download 3MF plates',exact:true}).click());
  const files=unzipSync(result.bytes),manifest=JSON.parse(strFromU8(files['manifest.json']));
  expect(result.name).toMatch(/-printer-plates\.zip$/);
  expect(manifest.printer.name).toBe('Bambu Lab A1 mini');expect(manifest.parts).toHaveLength(6);expect(manifest.unmarked).toBe(0);
  expect(strFromU8(files['assembly-rear.svg'])).toContain('001001');
  const plate=unzipSync(files[manifest.plates[0].filename]);expect(strFromU8(plate['3D/3dmodel.model'])).toContain('unit="millimeter"');
});

test('grouped study recipes load real procedural shapes and preserve project palette',async({page})=>{
  await page.getByLabel('Study collection',{exact:true}).selectOption('Polygons');
  await page.getByRole('button',{name:'Turning Pentagons',exact:true}).click();await ready(page);
  await expect(page.getByLabel('Footprint',{exact:true})).toHaveValue('pentagon');
  await expect(page.getByLabel('Shape',{exact:true})).toHaveValue('twist');
  await setNumber(page,'Twist',-36);await ready(page);
  const saved=await downloaded(page,()=>page.getByRole('button',{name:'Save',exact:true}).click());
  expect(JSON.parse(saved.bytes).shape.twist).toBe(-36);expect(JSON.parse(saved.bytes).palette.colors[0]).toBe('#f1d4bc');
  await page.getByLabel('Study collection',{exact:true}).selectOption('Radial');
  await page.getByRole('button',{name:'Orbiting Helix',exact:true}).click();await ready(page);
  await expect(page.getByLabel('Shape',{exact:true})).toHaveValue('helix');
  await expect(page.getByLabel('Pattern',{exact:true})).toHaveValue('spiral');
  await expect(page.getByLabel('Spiral arms value',{exact:true})).toBeVisible();
});

test('a local image stencil drives sparse plate and rear map exports',async({page})=>{
  await setNumber(page,'Rows',2);await setNumber(page,'Columns',4);
  await page.getByLabel('Footprint',{exact:true}).selectOption('triangle');
  await page.getByLabel('Silhouette',{exact:true}).selectOption('stencil');
  await expect(page.getByText('No tiles match this silhouette.',{exact:false})).toBeVisible();
  const base64=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=48;
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,24,48);return c.toDataURL().split(',')[1];
  });
  await page.getByLabel('Load stencil image',{exact:true}).setInputFiles({name:'mask.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')});
  await expect(page.getByText('No tiles match this silhouette.',{exact:false})).toBeHidden();await ready(page);
  await page.getByLabel('Invert stencil',{exact:true}).check();await ready(page);
  await page.getByRole('button',{name:'Inspect first tile',exact:true}).click();
  await expect(page.getByRole('heading',{name:'R01-C03',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Export parts',exact:true}).click();
  const downloadedZip=await downloaded(page,()=>page.getByRole('button',{name:'Download 3MF plates',exact:true}).click());
  const zip=unzipSync(downloadedZip.bytes),m=JSON.parse(strFromU8(zip['manifest.json']));
  expect(m.parts.map(t=>t.id)).toEqual(['R01-C03','R01-C04','R02-C03','R02-C04']);
  expect(strFromU8(zip['assembly-rear.svg'])).toContain('R02-C04');
  expect(strFromU8(zip['assembly-rear.svg'])).not.toContain('R01-C01');
});

test('camera orbit and front view change the rendered image', async ({page}) => {
  const canvas=page.locator('canvas');
  const before=await canvas.screenshot();
  const rect=await canvas.boundingBox();
  await page.mouse.move(rect.x+rect.width*.4,rect.y+rect.height*.4);
  await page.mouse.down();await page.mouse.move(rect.x+rect.width*.6,rect.y+rect.height*.5,{steps:8});await page.mouse.up();
  const orbited=await canvas.screenshot();
  expect(orbited.equals(before)).toBe(false);
  await page.getByRole('button',{name:'Front',exact:true}).click();
  await expect(page.getByRole('button',{name:'Front',exact:true})).toHaveAttribute('aria-pressed','true');
  expect((await canvas.screenshot()).equals(orbited)).toBe(false);
});
