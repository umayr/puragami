// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { HEIGHT_MAP_SIZE } from './engine/fields.js';
import { STENCIL_SIZE } from './engine/layout.js';
import { checkImageDimensions } from './imageDimensions.js';
import { readHeightMap, readStencil } from './stencil.js';

afterEach(() => vi.unstubAllGlobals());

const png = (w, h) => {
  const b = new Uint8Array(33),
    v = new DataView(b.buffer);
  b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
  v.setUint32(16, w);
  v.setUint32(20, h);
  return b;
};
function riff(chunks) {
  const body = chunks.flatMap(([tag, data]) => {
    const size = data.length,
      bytes = [...tag].map((c) => c.charCodeAt(0));
    return [
      ...bytes,
      size & 255,
      (size >> 8) & 255,
      (size >> 16) & 255,
      size >>> 24,
      ...data,
      ...(size % 2 ? [0] : []),
    ];
  });
  const total = 4 + body.length;
  return new Uint8Array([
    ...[...'RIFF'].map((c) => c.charCodeAt(0)),
    total & 255,
    (total >> 8) & 255,
    (total >> 16) & 255,
    total >>> 24,
    ...[...'WEBP'].map((c) => c.charCodeAt(0)),
    ...body,
  ]);
}
const u24 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];

describe('image dimension checks', () => {
  it('reads JPEG frames after other segments', () => {
    const app0 = [255, 224, 0, 4, 0, 0];
    const sof = (w, h) => [255, 192, 0, 8, 8, h >> 8, h & 255, w >> 8, w & 255, 0];
    const jpeg = (w, h) => new Uint8Array([255, 216, ...app0, ...sof(w, h)]).buffer;
    expect(() => checkImageDimensions(jpeg(640, 480))).not.toThrow();
    expect(() => checkImageDimensions(jpeg(5000, 5000))).toThrow(/megapixels/);
  });

  it('reads extended and lossless WebP sizes and rejects animation', () => {
    const vp8l = (w, h) => {
      const bits = (w - 1) | ((h - 1) << 14);
      return ['VP8L', [0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, bits >>> 24]];
    };
    expect(() => checkImageDimensions(riff([vp8l(300, 200)]).buffer)).not.toThrow();
    const vp8x = (w, h) => ['VP8X', [0, 0, 0, 0, ...u24(w - 1), ...u24(h - 1)]];
    expect(() => checkImageDimensions(riff([vp8x(300, 200), vp8l(300, 200)]).buffer)).not.toThrow();
    expect(() => checkImageDimensions(riff([vp8x(9000, 9000), vp8l(10, 10)]).buffer)).toThrow(
      /megapixels/,
    );
    expect(() =>
      checkImageDimensions(riff([vp8x(10, 10), ['ANIM', [0, 0, 0, 0, 0, 0]]]).buffer),
    ).toThrow(/still WebP/);
  });

  it('rejects unknown, empty or truncated images', () => {
    expect(() => checkImageDimensions(new Uint8Array([1, 2, 3]).buffer)).toThrow(
      /PNG, JPEG or WebP/,
    );
    expect(() => checkImageDimensions(png(0, 10).buffer)).toThrow(/megapixels/);
    expect(() => checkImageDimensions(new Uint8Array([255, 216, 255]).buffer)).toThrow(
      /readable dimensions/,
    );
  });
});

describe('stencil and height-map images', () => {
  // A fake 2D canvas that reports one fixed RGBA pixel everywhere.
  function stubDecoding([r, g, b, a], bitmap = { width: 64, height: 64 }) {
    const close = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ ...bitmap, close })),
    );
    vi.restoreAllMocks();
    const original = Document.prototype.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = original(tag);
      if (tag === 'canvas')
        element.getContext = () => ({
          drawImage: vi.fn(),
          getImageData: (x, y, w, h) => ({
            data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => [r, g, b, a][i % 4]),
          }),
        });
      return element;
    });
    return close;
  }
  const file = () => new File([png(64, 64)], 'image.png', { type: 'image/png' });
  afterEach(() => vi.restoreAllMocks());

  it('thresholds light pixels into a stencil mask', async () => {
    const close = stubDecoding([255, 255, 255, 255]);
    const mask = await readStencil(file());
    expect(mask).toHaveLength(STENCIL_SIZE * STENCIL_SIZE);
    expect(new Set(mask)).toEqual(new Set(['1']));
    expect(close).toHaveBeenCalled();
    stubDecoding([255, 255, 255, 0]);
    expect(new Set(await readStencil(file()))).toEqual(new Set(['0']));
  });

  it('quantises luminance into sixteen height levels', async () => {
    stubDecoding([128, 128, 128, 255]);
    const grid = await readHeightMap(file());
    expect(grid).toHaveLength(HEIGHT_MAP_SIZE * HEIGHT_MAP_SIZE);
    expect(new Set(grid)).toEqual(new Set(['8']));
  });

  it('rejects oversized files, undecodable images and huge bitmaps', async () => {
    await expect(readStencil({ size: 9 * 1024 * 1024 })).rejects.toThrow(/under 8 MiB/);
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => Promise.reject(Error('bad'))),
    );
    await expect(readStencil(file())).rejects.toThrow(/Could not decode/);
    const close = stubDecoding([0, 0, 0, 255], { width: 5000, height: 5000 });
    await expect(readStencil(file())).rejects.toThrow(/16 megapixels/);
    expect(close).toHaveBeenCalled();
  });
});
