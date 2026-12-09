import { checkImageDimensions } from './imageDimensions.js';
import { STENCIL_SIZE } from './engine/layout.js';
import { HEIGHT_MAP_SIZE } from './engine/fields.js';

export const readStencil = (file) =>
  readGrid(file, STENCIL_SIZE, (luma) => (luma >= 128 ? '1' : '0'));
export const readHeightMap = (file) =>
  readGrid(file, HEIGHT_MAP_SIZE, (luma) => Math.round((luma * 15) / 255).toString(16));

async function readGrid(file, size, encode) {
  if (file.size > 8 * 1024 * 1024) throw Error('Stencil images must be under 8 MiB.');
  checkImageDimensions(await file.arrayBuffer());
  const image = await createImageBitmap(file).catch(() => {
    throw Error('Could not decode the stencil image.');
  });
  try {
    if (image.width * image.height > 16000000)
      throw Error('Stencil images must be smaller than 16 megapixels.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, size, size);
    const bytes = ctx.getImageData(0, 0, size, size).data;
    let mask = '';
    for (let i = 0; i < bytes.length; i += 4) {
      const luma =
        ((0.2126 * bytes[i] + 0.7152 * bytes[i + 1] + 0.0722 * bytes[i + 2]) * bytes[i + 3]) / 255;
      mask += encode(luma);
    }
    return mask;
  } finally {
    image.close();
  }
}
