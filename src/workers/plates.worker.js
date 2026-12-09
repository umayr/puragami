import { activeCells } from '../engine/layout.js';
import { measureTile } from '../engine/geometry.js';
import { MAX_TEMPLATE_BYTES, readNativeTemplate } from '../export/nativeTemplate.js';
import { plateParts, planPlates } from '../export/preview.js';

let cachedFile, cachedTemplate;
self.onmessage = async ({ data: { id, project, format, file, fileId, settings } }) => {
  try {
    if (file?.size > MAX_TEMPLATE_BYTES)
      throw Error('Choose a small, unsliced native project under 16 MiB.');
    if (cachedFile !== fileId) {
      cachedFile = fileId;
      cachedTemplate = file
        ? file.arrayBuffer().then((bytes) => readNativeTemplate(new Uint8Array(bytes), format))
        : null;
    }
    const template = await cachedTemplate;
    const tiles = activeCells(project.layout).map((cell) =>
      measureTile(
        project,
        Math.floor(cell / project.layout.columns),
        cell % project.layout.columns,
      ),
    );
    const parts = plateParts(tiles, project.palette);
    const print = template ? { ...project.print, ...template.bed } : project.print;
    self.postMessage({ id, parts, template, ...planPlates(print, parts, settings) });
  } catch (error) {
    self.postMessage({ id, parts: [], plates: [], error: error.message });
  }
};
