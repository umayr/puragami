import { test, expect, vi } from 'vite-plus/test';
import { readStencil } from './stencil.js';
import { checkImageDimensions } from './imageDimensions.js';

function header(kind, w, h) {
  const b = new Uint8Array(kind === 'png' ? 33 : kind === 'jpeg' ? 12 : 30),
    v = new DataView(b.buffer);
  if (kind === 'png') {
    b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
    v.setUint32(16, w);
    v.setUint32(20, h);
  } else if (kind === 'jpeg') {
    b.set([255, 216, 255, 194, 0, 8, 8]);
    v.setUint16(7, h);
    v.setUint16(9, w);
  } else {
    b.set([
      82, 73, 70, 70, 22, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 32, 10, 0, 0, 0, 0, 0, 0, 157, 1, 42,
    ]);
    v.setUint16(26, w, true);
    v.setUint16(28, h, true);
  }
  return b;
}
test.each(['png', 'jpeg', 'webp'])(
  'checks %s pixel budget before bitmap allocation',
  async (kind) => {
    expect(() => checkImageDimensions(header(kind, 256, 128).buffer)).not.toThrow();
    const decode = vi.fn();
    vi.stubGlobal('createImageBitmap', decode);
    try {
      await expect(readStencil(new Blob([header(kind, 5000, 5000)]))).rejects.toThrow(/megapixels/);
      expect(decode).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  },
);
