import { BufferGeometry, BufferAttribute, Mesh } from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { zipSync, strToU8 } from 'fflate';
import {
  colorIndex,
  dimensions,
  footprintDimensions,
  PRINTERS,
  validateProject,
} from '../engine/project.js';
import { activeCells, includesCell } from '../engine/layout.js';
import { generateTile, measureTile, tilePlacement, validateMesh } from '../engine/geometry.js';
import { engraveBack } from './engraving.js';
import { encodePlate } from './plates.js';
import { packPlates, validateFilaments } from './packing.js';
import { readNativeTemplate } from './nativeTemplate.js';

function forPrinting(project, row, column) {
  const tile = generateTile(project, row, column, true),
    mark = engraveBack(tile, project);
  // Rear recesses verify their new geometry before accepting it.
  if (mark.positions === tile.positions) {
    const check = validateMesh(mark.positions);
    if (!check.valid) throw Error(`${tile.id}: ${check.errors.join('; ')}`);
  }
  return {
    ...tile,
    positions: mark.positions,
    mark: { text: mark.text, marked: mark.marked, reason: mark.reason },
    magnet: mark.magnet,
  };
}
function encodeTile(tile) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(tile.positions, 3));
  const mesh = new Mesh(geometry);
  try {
    const data = new STLExporter().parse(mesh, { binary: true });
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  } finally {
    geometry.dispose();
    mesh.material.dispose();
  }
}
export function tileSTL(project, row, column) {
  const p = validateProject(project);
  if (!includesCell(p.layout, row, column))
    throw Error('This tile is outside the current silhouette.');
  return encodeTile(forPrinting(p, row, column));
}
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c],
  );
const number = (v) => Number(v.toFixed(5));
export function assemblySVG(project, tiles, { rear = false } = {}) {
  const p = validateProject(project),
    { width, height } = dimensions(p),
    [nominal] = footprintDimensions(p.layout);
  const margin = Math.max(15, nominal * 0.5);
  const view = rear ? 'Rear view (−Z), mirrored left–right, top ↑' : 'Front view (+Z), top ↑';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width + margin * 2}mm" height="${height + margin * 2}mm" viewBox="${-margin} ${-margin} ${width + margin * 2} ${height + margin * 2}"><title>${escape(p.title)} — ${rear ? 'rear' : 'front'} assembly map</title><rect x="${-margin}" y="${-margin}" width="${width + 2 * margin}" height="${height + 2 * margin}" fill="white"/><text x="0" y="${-margin * 0.45}" font-family="sans-serif" font-size="${Math.min(margin * 0.3, 5)}">${view} · mm · ${escape(p.title)}</text>${tiles
    .map((tile) => {
      const index = tile.paletteIndex ?? colorIndex(p, tile),
        placement = tilePlacement(p, tile.row, tile.column),
        x = width / 2 + (rear ? -placement.x : placement.x),
        y = height / 2 - placement.y;
      const { w, h, ring } = placement,
        font = Math.min(4, w * (p.layout.footprint === 'triangle' ? 0.095 : 0.125));
      const angle = (rear ? 1 : -1) * placement.assemblyAngle,
        mark = tile.mark,
        label = rear ? (mark?.marked ? mark.text : 'UNMARKED') : tile.id;
      const m = placement.transform,
        points = ring
          .map(
            ([a, b]) =>
              `${number((rear ? -1 : 1) * (m[0] * a + m[4] * b))},${number(-(m[1] * a + m[5] * b))}`,
          )
          .join(' ');
      const outline = `<polygon points="${points}"`;
      return `<g data-part="${escape(tile.id)}" transform="translate(${number(x)} ${number(y)})"><title>${escape(tile.id)}${mark?.reason ? ` — ${escape(mark.reason)}` : ''}</title>${outline} fill="${p.palette.colors[index]}" stroke="#555" stroke-width="0.15"/><path d="M 0 ${number(-h * 0.17)} V ${number(-h * 0.39)} m ${number(-w * 0.07)} ${number(h * 0.07)} l ${number(w * 0.07)} ${number(-h * 0.07)} l ${number(w * 0.07)} ${number(h * 0.07)}" fill="none" stroke="#222" stroke-width="${w * 0.018}" transform="rotate(${angle})"/><rect x="${-w * 0.38}" y="${h * 0.07}" width="${w * 0.76}" height="${font * 1.15}" fill="#fff" fill-opacity=".9"/><text x="0" y="${h * 0.07 + font * 0.86}" text-anchor="middle" font-family="monospace" font-size="${font}">${escape(label)}</text>${rear ? `<text x="0" y="${h * 0.07 + font * 2}" text-anchor="middle" font-family="monospace" font-size="${font * 0.68}">${escape(tile.id)}</text>` : ''}</g>`;
    })
    .join('')}</svg>`;
}
const limit = 128 * 1024 * 1024;
const yieldOnce = () => new Promise((resolve) => setTimeout(resolve, 0));
export async function buildPackage(
  project,
  {
    onProgress = () => {},
    packed = false,
    format = 'portable',
    group = 'color',
    heightBand = 10,
    reserve = 0,
    filaments = {},
    templateBytes,
    prepared,
    plateIndex,
  } = {},
) {
  if (!['portable', 'bambu', 'prusa'].includes(format)) throw Error('Unknown plate format.');
  const p = validateProject(project),
    cells = activeCells(p.layout),
    count = cells.length,
    [w] = footprintDimensions(p.layout),
    { columns } = p.layout;
  const template =
    packed && format !== 'portable'
      ? (prepared?.template ?? readNativeTemplate(templateBytes, format))
      : null;
  const print = template ? { ...p.print, ...template.bed, nozzle: template.nozzle } : p.print;
  // Project files retain the original UI print settings; native engraving uses
  // the actual template nozzle and reports that setting in the manifest.
  const printProject = template ? { ...p, print } : p;
  const grouping = { group, heightBand, reserve };
  if (!count) throw Error('No tiles match the current silhouette.');
  if (plateIndex === undefined) {
    const sample = generateTile(p, 0, 0, true);
    const bodyTriangles = sample.positions.length / 9;
    const possibleMark =
      !sample.perforated &&
      print.engrave &&
      (w >= 20 || p.layout.footprint === 'organic') &&
      print.nozzle <= 0.6 &&
      (p.shape.paramVariation > 0 || p.shape.baseThickness >= 1.35);
    // A 32-sided magnet pocket adds walls, a floor and extra bottom triangles.
    const upperTriangleLimit = bodyTriangles + (possibleMark ? 570 : 0) + (print.magnets ? 200 : 0);
    if (count * (84 + 50 * upperTriangleLimit + 5600) > limit)
      throw Error(
        'This design exceeds the export memory budget. Reduce the number of tiles or turn off engraving.',
      );
  }
  onProgress(0);
  const files = {},
    parts = [],
    plates = [];
  const metadata = (tile) => {
    const paletteIndex = colorIndex(p, tile);
    const spool = p.palette.spools[paletteIndex];
    return {
      id: tile.id,
      row: tile.row,
      column: tile.column,
      height: tile.height,
      paletteIndex,
      color: p.palette.colors[paletteIndex],
      transform: tile.transform,
      dimensions: tile.dimensions,
      ...(spool?.startsWith('sm:') ? { filamentCatalogId: spool } : null),
    };
  };
  // Non-packed exports stream each part to its ZIP entry. Packed exports group
  // only metadata at first and hold meshes for just one build plate at a time.
  for (let i = 0; i < count; i++) {
    const cell = cells[i],
      row = Math.floor(cell / columns),
      column = cell % columns;
    const tile = packed ? measureTile(p, row, column) : forPrinting(p, row, column),
      part = metadata(tile);
    if (!packed) {
      part.filename = `parts/${tile.id}-colour${part.paletteIndex + 1}.stl`;
      part.mark = tile.mark;
      if (p.print.magnets) part.magnet = tile.magnet;
      files[part.filename] = encodeTile(tile);
    }
    parts.push(part);
    if ((i + 1) % 32 === 0) {
      onProgress(((i + 1) / count) * (packed ? 0.15 : 0.85));
      await yieldOnce();
    }
  }
  if (packed) {
    const placements = prepared?.placements ?? packPlates(print, parts, grouping),
      slots = validateFilaments(placements, template, filaments),
      byId = new Map(parts.map((part) => [part.id, part]));
    const makePlate = async (plate, onPart) => {
      const name = `plate-${String(plate.index).padStart(3, '0')}-${plate.tag}${template ? `-${template.vendor}` : ''}.3mf`;
      const filename = `plates/${name}`;
      const meshes = new Map();
      let triangles = 0;
      for (const entry of plate.parts) {
        const part = byId.get(entry.id),
          tile = forPrinting(printProject, part.row, part.column);
        triangles += tile.positions.length / 9;
        if (triangles > 280000)
          throw Error(
            'A plate has too many triangles to encode at once. Increase spacing or turn off engraving.',
          );
        meshes.set(tile.id, { ...tile, paletteIndex: part.paletteIndex });
        part.mark = tile.mark;
        if (p.print.magnets) part.magnet = tile.magnet;
        part.plate = plate.index;
        part.filename = filename;
        part.printOrigin = [entry.x + (print.originX ?? 0), entry.y + (print.originY ?? 0), 0];
        if (template) part.filamentSlot = slots[part.paletteIndex];
        if (onPart()) await yieldOnce();
      }
      const output = encodePlate(plate, meshes, `${p.title} — plate ${plate.index}`, {
        template,
        slots,
      });
      if (output.byteLength > limit) throw Error('Plate exceeds 128 MiB.');
      return { name, filename, output };
    };
    if (plateIndex !== undefined) {
      const plate = placements.find((item) => item.index === plateIndex);
      if (!plate) throw Error('That plate is no longer in the current layout.');
      let processed = 0;
      const { name, output } = await makePlate(plate, () => {
        onProgress(0.15 + (++processed / plate.parts.length) * 0.8);
        return processed % 32 === 0;
      });
      onProgress(1);
      return { name, bytes: output };
    }
    let processed = 0,
      archiveBytes = 0;
    for (const plate of placements) {
      const { filename, output } = await makePlate(plate, () => {
        if (++processed % 32 !== 0) return false;
        onProgress(0.15 + (processed / count) * 0.7);
        return true;
      });
      archiveBytes += output.byteLength;
      if (archiveBytes > limit)
        throw Error(
          'Packed plates exceed the export memory budget. Try downloading individual plates.',
        );
      files[filename] = output;
      plates.push({
        filename,
        number: plate.index,
        group: plate.group,
        label: plate.label,
        paletteIndex: plate.paletteIndex,
        color: plate.paletteIndex === null ? null : p.palette.colors[plate.paletteIndex],
        paletteIndices: plate.paletteIndices,
        parts: plate.parts,
      });
      await yieldOnce();
    }
  }
  const printer =
    template?.printer ?? PRINTERS.find((item) => item.id === p.print.preset)?.name ?? 'Custom';
  const unmarked = parts.filter((part) => !part.mark.marked).length;
  const pocketed = p.print.magnets ? parts.filter((part) => part.magnet?.placed).length : 0;
  const magnetNote = p.print.magnets
    ? ` Magnet pockets: ${pocketed} of ${parts.length} part(s) have a ${p.print.magnetDiameter} × ${p.print.magnetDepth} mm pocket for a disc magnet on the rear; check the fit on one test print first. Parts without a pocket list the reason in manifest.json.`
    : '';
  files['project.json'] = strToU8(JSON.stringify(p, null, 2));
  files['manifest.json'] = strToU8(
    JSON.stringify({
      units: 'mm',
      view: 'front (+Z)',
      projectVersion: p.schemaVersion,
      generatorVersion: p.generatorVersion,
      printer: { ...print, name: printer },
      unmarked,
      ...(p.print.magnets
        ? {
            magnets: {
              diameter: p.print.magnetDiameter,
              thickness: p.print.magnetDepth,
              placed: pocketed,
              missing: parts.length - pocketed,
            },
          }
        : {}),
      parts,
      ...(packed ? { plates, format, grouping } : {}),
    }),
  );
  files['assembly.svg'] = strToU8(assemblySVG(p, parts));
  files['assembly-rear.svg'] = strToU8(assemblySVG(p, parts, { rear: true }));
  files['README.txt'] = strToU8(
    `PURAGAMI — ${p.title}\n\nMillimetres throughout. Keep part IDs through printing and assembly. Recessed six-digit marks, when enabled and feasible, encode row then column (e.g. 001002 = R01-C02). The arrow points to local +Y. Match each mark and arrow to assembly-rear.svg with the back facing you and top up, or use assembly.svg for the front. ${unmarked} part(s) are unmarked; label them as they come off the plate using filenames/manifest and placement coordinates. Marks are not tested on physical hardware.${magnetNote}\n\n${packed ? `${template ? 'Native ' + (template.vendor === 'bambu' ? 'Bambu Studio' : 'PrusaSlicer') + ' project' : 'Portable geometry-only 3MF'} for ${printer} (${print.bedX} × ${print.bedY} × ${print.bedZ} mm). ${template ? 'Each plate uses the supplied template settings. Confirm the configured filament slots against the actual spools before slicing.' : 'Open as geometry and assign the printer, profile and colours from the manifest yourself.'} Check keep-outs, purge/wipe-tower placement, brims, support and clearances in your slicer. No sliced toolpaths included.` : 'STL has no unit or colour fields. Import in mm. Colour assignments and local-to-assembly transforms are in the manifest.'}\n`,
  );
  onProgress(0.95);
  await yieldOnce();
  const output = zipSync(files, { level: 1 });
  if (output.byteLength > limit) throw Error('Package exceeds 128 MiB.');
  onProgress(1);
  return output;
}
