import { gunzipSync, strFromU8 } from 'fflate';

const hex = /^#[0-9a-f]{6}$/i;
export const FILAMENT_THEMES = [
  ['Current palette', null],
  ['Warm reef', ['#f2ddbd', '#da9476', '#cd6749', '#ae4249', '#74334a']],
  ['Coastal', ['#dde8dc', '#afd1c0', '#72a8ab', '#537988', '#354855']],
  ['Stone neutrals', ['#ede5d3', '#d6c9af', '#a99d88', '#7f786d', '#4e4740']],
  ['Forest floor', ['#d9ce9e', '#b5ae76', '#849458', '#5c7953', '#344d43']],
];

let snapshot;
export function loadFilamentCatalog() {
  if (!snapshot)
    snapshot = fetch(new URL('filaments/catalog.bin', document.baseURI))
      .then(async (response) => {
        if (!response.ok) throw Error('The bundled filament catalog could not be loaded.');
        const file = JSON.parse(
          strFromU8(gunzipSync(new Uint8Array(await response.arrayBuffer()))),
        );
        if (file.version !== 1 || !Array.isArray(file.entries))
          throw Error('The bundled filament catalog is not compatible.');
        return {
          info: file.info,
          records: file.entries.map(
            ([id, make, name, material, finish, colors, identifiers, diameters]) => ({
              id,
              make,
              name,
              material,
              finish,
              colors,
              identifiers,
              diameters,
            }),
          ),
        };
      })
      .catch((error) => {
        snapshot = null;
        throw error;
      });
  return snapshot;
}

// Standard OKLab, applied to the nominal sRGB swatches rather than claiming a
// measured color match. No conversion affects the stored/exported HEX values.
export function colorLab(value) {
  const n = Number.parseInt(value.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function suggestFilaments(records, hexes) {
  const candidates = records
    .filter((r) => r.colors.length === 1)
    .map((r) => [r, colorLab(r.colors[0])]);
  const used = new Set();
  return hexes.map((hex) => {
    const target = colorLab(hex);
    let best = null,
      distance = Infinity;
    for (const [candidate, lab] of candidates) {
      if (used.has(candidate.colors[0])) continue;
      const score =
        (target[0] - lab[0]) ** 2 + (target[1] - lab[1]) ** 2 + (target[2] - lab[2]) ** 2;
      if (score < distance) {
        best = candidate;
        distance = score;
      }
    }
    if (best) used.add(best.colors[0]);
    return best;
  });
}

export function personalSpool(input, id) {
  const { make, name, material, finish, color, code } = input ?? {};
  const bounded = (s, required = false) => {
    if (typeof s !== 'string' || s.trim().length > 72 || (required && !s.trim()))
      throw Error('Fill in the make, colour name and material (up to 72 characters each).');
    return s.trim();
  };
  if (!hex.test(color)) throw Error('Enter an RGB swatch such as #4eb3ae.');
  const key =
    id ??
    `own:${Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(16).padStart(8, '0')).join('')}`;
  if (!/^own:[\da-f]{16}$/.test(key)) throw Error('Invalid personal spool ID.');
  return {
    id: key,
    make: bounded(make, true),
    name: bounded(name, true),
    material: bounded(material, true),
    finish: bounded(finish ?? ''),
    colors: [color.toLowerCase()],
    identifiers: code ? [bounded(code)] : [],
  };
}

function readSpoolEntries(entries) {
  if (!Array.isArray(entries) || entries.length > 1000)
    throw Error('The saved spool list is invalid.');
  const ids = new Set();
  return entries.map((row) => {
    if (!row?.id || ids.has(row.id)) throw Error('Missing or duplicate saved spool ID.');
    ids.add(row.id);
    return personalSpool({ ...row, color: row.colors?.[0], code: row.identifiers?.[0] }, row.id);
  });
}
export function changeSpoolEntries(current, change) {
  let entries;
  try {
    entries = readSpoolEntries(current());
  } catch (error) {
    if (!change?.reset) throw error;
    entries = [];
  }
  if (change?.add) entries.push(change.add);
  if (change?.remove) entries = entries.filter((row) => row.id !== change.remove);
  if (entries.length > 1000) throw Error('The local spool list is limited to 1000 entries.');
  return entries;
}
