import { volume, design, rgb } from "./forms";

export const RGB_SIZE = 320;

// Average eight subvoxels in RGB space, never the numeric palette indices.
// Short Z slabs keep the high-resolution field out of memory between batches.
export function rgbPixels({ id, seed, density, pal }) {
  const recipe = design(id, seed, density);
  const colors = [0xffffff, ...rgb(pal)];
  const n = RGB_SIZE * 2,
    plane = n * n;
  const offsets = [0, 1, n, n + 1, plane, plane + 1, plane + n, plane + n + 1];
  const pixels = new Uint8Array(3 * RGB_SIZE ** 3);
  let at = 0;
  for (let z = 0; z < n; z += 32) {
    const end = Math.min(n, z + 32);
    const slab = volume(recipe, n, null, z, end);
    for (let k = 0; k < slab.length; k += 2 * plane)
      for (let y = k; y < k + plane; y += 2 * n)
        for (let i = y; i < y + n; i += 2) {
          let r = 4,
            g = 4,
            b = 4;
          for (let j = 0; j < 8; j++) {
            const c = colors[slab[i + offsets[j]]];
            r += c >> 16;
            g += (c >> 8) & 255;
            b += c & 255;
          }
          pixels[at++] = r >> 3;
          pixels[at++] = g >> 3;
          pixels[at++] = b >> 3;
        }
  }
  return pixels;
}

// The stored planes run in +Z. Match the studio's X and Y viewing directions.
export function colorSlice(cube, axis, k) {
  const { pixels: src, count: n } = cube,
    stride = n * n * 3;
  if (axis === 2)
    return { ...cube, pixels: src.subarray(k * stride, (k + 1) * stride) };
  const pixels = new Uint8Array(stride);
  let at = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const offset =
        (n - 1 - y) * stride +
        3 * (axis === 0 ? (n - 1 - x) * n + k : k * n + x);
      pixels[at++] = src[offset];
      pixels[at++] = src[offset + 1];
      pixels[at++] = src[offset + 2];
    }
  return { ...cube, pixels };
}
