// Inspect the bounded file before asking the browser to allocate decoded pixels.
export function checkImageDimensions(buffer) {
  const bytes = new Uint8Array(buffer),
    v = new DataView(buffer);
  const tag = (offset) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  const check = (w, h) => {
    if (!w || !h || w * h > 16_000_000)
      throw Error('Stencil images must be smaller than 16 megapixels.');
  };
  if (
    bytes.length >= 33 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(8) === 13 &&
    tag(12) === 'IHDR'
  )
    return check(v.getUint32(16), v.getUint32(20));
  if (bytes[0] === 255 && bytes[1] === 216) {
    let i = 2;
    while (i + 4 <= bytes.length && bytes[i++] === 255) {
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (i + 2 > bytes.length || marker === 0xda || marker === 0xd9) break;
      const size = v.getUint16(i);
      if (size < 2 || i + size > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && size >= 8)
        return check(v.getUint16(i + 5), v.getUint16(i + 3));
      i += size;
    }
  }
  if (
    bytes.length >= 20 &&
    tag(0) === 'RIFF' &&
    tag(8) === 'WEBP' &&
    v.getUint32(4, true) === bytes.length - 8
  ) {
    let found = false;
    for (let i = 12; i + 8 <= bytes.length;) {
      const chunk = tag(i),
        length = v.getUint32(i + 4, true),
        p = i + 8;
      if (p + length > bytes.length) break;
      if (chunk === 'ANIM' || chunk === 'ANMF') throw Error('Use a still WebP image.');
      if (chunk === 'VP8X' && length === 10) {
        const u24 = (at) => bytes[at] + 256 * bytes[at + 1] + 65536 * bytes[at + 2];
        check(1 + u24(p + 4), 1 + u24(p + 7));
      } else if (
        chunk === 'VP8 ' &&
        length >= 10 &&
        bytes[p + 3] === 0x9d &&
        bytes[p + 4] === 1 &&
        bytes[p + 5] === 0x2a
      ) {
        check(v.getUint16(p + 6, true) & 16383, v.getUint16(p + 8, true) & 16383);
        found = true;
      } else if (chunk === 'VP8L' && length >= 5 && bytes[p] === 0x2f) {
        const bits = v.getUint32(p + 1, true);
        check(1 + (bits & 16383), 1 + ((bits >>> 14) & 16383));
        found = true;
      }
      i = p + length + (length % 2);
      if (i === bytes.length && found) return;
    }
  }
  throw Error('Use a PNG, JPEG or WebP raster image with readable dimensions.');
}
