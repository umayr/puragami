import { zipSync } from 'fflate';

import { addNativeMetadata } from './nativeArchive.js';
export { packPlates } from './packing.js';
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

/** Encode one packed plate as a generic 3MF Core package. */
export function encodePlate(plate, partsById, title = 'Plate', { template, slots = {} } = {}) {
  if (!plate || !Array.isArray(plate.parts) || !(partsById instanceof Map))
    throw new TypeError('plate and partsById Map are required');
  const objects = [],
    build = [],
    nativeObjects = [];
  let nextId = 1;
  for (const placement of plate.parts) {
    const source = partsById.get(placement.id);
    if (
      !source ||
      !(source.positions instanceof Float32Array) ||
      source.positions.length === 0 ||
      source.positions.length % 9 !== 0
    )
      throw new TypeError(`Invalid mesh for part ${placement.id}`);
    if (!Number.isFinite(placement.x) || !Number.isFinite(placement.y))
      throw new TypeError(`Invalid placement for part ${placement.id}`);
    const verts = [],
      lookup = new Map(),
      tris = [];
    for (let i = 0; i < source.positions.length; i += 3) {
      const x = source.positions[i],
        y = source.positions[i + 1],
        z = source.positions[i + 2];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z))
        throw new TypeError(`Non-finite mesh coordinate for part ${placement.id}`);
      const key = `${x},${y},${z}`;
      let idx = lookup.get(key);
      if (idx === undefined) {
        idx = verts.length;
        lookup.set(key, idx);
        verts.push([x, y, z]);
      }
      tris.push(idx);
    }
    const id = nextId++;
    const vxml = verts.map((v) => `<vertex x="${v[0]}" y="${v[1]}" z="${v[2]}"/>`).join('');
    let tx = '';
    for (let i = 0; i < tris.length; i += 3)
      tx += `<triangle v1="${tris[i]}" v2="${tris[i + 1]}" v3="${tris[i + 2]}"/>`;
    objects.push(
      `<object id="${id}" type="model" name="${esc(source.id ?? placement.id)}"><mesh><vertices>${vxml}</vertices><triangles>${tx}</triangles></mesh></object>`,
    );
    const x = placement.x + (template?.bed.originX ?? 0),
      y = placement.y + (template?.bed.originY ?? 0);
    build.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${x} ${y} 0"/>`);
    if (template)
      nativeObjects.push({
        id,
        name: source.id,
        triangles: tris.length / 3,
        slot: slots[source.paletteIndex],
      });
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" unit="millimeter" xml:lang="en-US"><metadata name="Title">${esc(title)}</metadata><resources>${objects.join('')}</resources><build>${build.join('')}</build></model>`;
  const files = {
    '[Content_Types].xml': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    ),
    '_rels/.rels': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
    ),
    '3D/3dmodel.model': new TextEncoder().encode(model),
  };
  if (template) addNativeMetadata(files, template, nativeObjects, plate.label ?? title);
  return zipSync(files, { level: 6 });
}
