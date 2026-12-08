import { generatePanel } from '../engine/geometry.js';
let latestRevision = 0;
const yieldTask = () =>
  globalThis.scheduler?.yield
    ? globalThis.scheduler.yield()
    : new Promise((resolve) => setTimeout(resolve, 0));
async function generate(project, revision, geometryKey) {
  const panel = await generatePanel(project, {
    preview: true,
    checkpoint: async () => {
      await yieldTask();
      return revision === latestRevision;
    },
  });
  if (panel && revision === latestRevision)
    self.postMessage({ type: 'panel', revision, geometryKey, panel }, [panel.positions.buffer]);
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'generate') {
      latestRevision = data.revision;
      await generate(data.project, data.revision, data.geometryKey);
    }
    if (data.type === 'export') {
      const { tileSTL, buildPackage } = await import('../export/fabrication.js');
      let bytes, filename, mime;
      if (data.kind === 'package' || data.kind === 'plates') {
        const packed = data.kind === 'plates';
        const output = await buildPackage(data.project, {
          ...data.options,
          packed,
          onProgress: (progress) => self.postMessage({ type: 'progress', id: data.id, progress }),
        });
        if (packed && data.options?.plateIndex !== undefined) {
          bytes = output.bytes;
          filename = `${data.filename}-${output.name}`;
          mime = 'model/3mf';
        } else {
          const suffix =
            packed && data.options?.format && data.options.format !== 'portable'
              ? `-${data.options.format}`
              : '';
          bytes = output;
          filename = `${data.filename}-${packed ? 'printer-plates' : 'parts'}${suffix}.zip`;
          mime = 'application/zip';
        }
      } else {
        bytes = tileSTL(data.project, data.row, data.column);
        filename = `R${String(data.row + 1).padStart(2, '0')}-C${String(data.column + 1).padStart(2, '0')}.stl`;
        mime = 'model/stl';
      }
      self.postMessage({ type: 'download', id: data.id, bytes, filename, mime }, [bytes.buffer]);
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      revision: data.type === 'generate' ? data.revision : undefined,
      id: data.id,
      message: error.message || 'Generation failed',
    });
  }
};
