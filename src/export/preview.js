import { colorIndex } from '../engine/project.js';
import { packPlates, validateFilaments } from './packing.js';

export function plateParts(tiles, palette) {
  return (tiles ?? []).map((tile) => ({
    id: tile.id,
    row: tile.row,
    paletteIndex: colorIndex({ palette }, tile),
    dimensions: tile.dimensions,
  }));
}

export function plateSettings(group, heightBand, reserve) {
  return {
    group,
    heightBand: group === 'height' ? Number(heightBand) : 10,
    reserve: Number(reserve),
  };
}

export function planPlates(print, parts, settings) {
  try {
    return { plates: packPlates(print, parts, settings), error: '' };
  } catch (error) {
    return { plates: [], error: error.message };
  }
}

export function filamentMappingError(parts, template, mapping, group) {
  try {
    validateFilaments(parts, template, mapping, group);
    return '';
  } catch (error) {
    return error.message;
  }
}

export function plateOutlines(plate, parts, bedHeight) {
  if (!plate) return [];
  const byId = new Map(parts.map((part) => [part.id, part]));
  const paths = new Map();
  for (const { id, x, y } of plate.parts) {
    const part = byId.get(id);
    if (!part) continue;
    const [width, height] = part.dimensions;
    const index = part.paletteIndex;
    const outline = `M${x} ${bedHeight - y - height}h${width}v${height}h${-width}Z`;
    paths.set(index, (paths.get(index) ?? '') + outline);
  }
  return [...paths];
}
