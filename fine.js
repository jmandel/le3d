import { N, rgb } from "./forms";

// Cast from the positive end of the chosen axis, in the same order as section().
// Only the in-plane coordinates change. Depth samples stay at voxel centers.
export function sampler(recipe, axis, depth, mode) {
  const first = mode === 2 ? 0 : Math.max(0, depth - (mode ? 7 : 0));
  const last = mode === 2 ? N - 1 : Math.min(N - 1, depth + (mode ? 7 : 0));
  const u = axis === 0 ? 1 : 0,
    v = axis === 2 ? 1 : 2;
  const { field } = recipe;
  const edge = Math.floor(N * 0.065) / N;
  const coord = [0, 0, 0];
  const z = Array.from({ length: N }, (_, i) => (i + 0.5) / N);
  // Restrict intersection tests to the shapes in a small tile of the section.
  const grid = 32,
    bins = Array.from({ length: grid * grid }, () => []);
  function insert(a, b, r, item) {
    const low = (i) =>
      Math.max(0, Math.floor((Math.min(a[i], b[i]) - r) * grid));
    const high = (i) =>
      Math.min(grid - 1, Math.floor((Math.max(a[i], b[i]) + r) * grid));
    for (let j = low(v); j <= high(v); j++)
      for (let i = low(u); i <= high(u); i++) bins[j * grid + i].push(item);
  }
  for (const { t, a, b, s, c } of recipe.shapes) {
    const box = t === 2;
    const start = box ? a.map((x, i) => x - b[i] / 2) : a;
    const end = box ? a.map((x, i) => x + b[i] / 2) : t ? b : a;
    const radius = box ? 0 : s;
    const lo = Math.max(
      first,
      Math.floor((Math.min(start[axis], end[axis]) - radius) * N)
    );
    const hi = Math.min(
      last,
      Math.floor((Math.max(start[axis], end[axis]) + radius) * N)
    );
    if (lo > hi) continue;
    // Fault Lines fills the entire cell at each inclusive box boundary.
    if (box)
      for (const i of [u, v]) {
        start[i] = Math.floor(start[i] * N) / N;
        end[i] = (Math.floor(end[i] * N) + 1) / N;
      }
    const dx = end[u] - start[u],
      dy = end[v] - start[v],
      dz = end[axis] - start[axis];
    const len = dx * dx + dy * dy + dz * dz;
    const item = {
      box,
      x: start[u],
      y: start[v],
      d: start[axis],
      dx,
      dy,
      dz,
      len,
      r2: radius ** 2,
      lo,
      hi,
      label: c + 1,
    };
    if (box) {
      insert(start, end, 0, item);
      continue;
    }
    // Split the bounding box for long diagonals, keeping each segment in a bin only once.
    const steps = Math.max(1, Math.ceil(Math.sqrt(len) * grid));
    let prev = start;
    for (let i = 1; i <= steps; i++) {
      const next = start.map((x, k) => x + ((end[k] - x) * i) / steps);
      insert(prev, next, radius, item);
      prev = next;
    }
  }
  if (field?.lumps)
    for (const lump of field.lumps) insert(lump, lump, lump[3] * 2, lump);
  const tiles = bins.map((bin) => [...new Set(bin)].reverse());
  const sums = new Float64Array(6);
  const angles = field?.freq ? [field.p, field.k, 0] : null;
  const sin = angles && z.map((t) => Math.sin(t * field.freq + angles[axis]));
  const cos = angles && z.map((t) => Math.cos(t * field.freq + angles[axis]));
  return (col, row) => {
    const x = axis === 0 ? 1 - col : col,
      y = axis === 2 ? row : 1 - row;
    const items = tiles[Math.floor(y * grid) * grid + Math.floor(x * grid)];
    if (!field) {
      let hit = -1,
        label = 0;
      for (const shape of items) {
        const { box, x: a, y: b, d, dx, dy, dz, len, r2, lo, hi } = shape;
        if (hi <= hit) continue;
        const X = x - a,
          Y = y - b;
        if (box) {
          if (X >= 0 && X <= dx && Y >= 0 && Y <= dy) {
            hit = hi;
            label = shape.label;
          }
          continue;
        }
        const dot = X * dx + Y * dy;
        for (let j = hi; j >= lo && j > hit; j--) {
          const Z = z[j] - d;
          const w = len ? Math.min(1, Math.max(0, (dot + Z * dz) / len)) : 0;
          if ((X - w * dx) ** 2 + (Y - w * dy) ** 2 + (Z - w * dz) ** 2 <= r2) {
            hit = j;
            label = shape.label;
            break;
          }
        }
        if (hit === last) break;
      }
      return label;
    }
    coord[u] = x;
    coord[v] = y;
    if (field.lumps) {
      if (!items.length) return 0;
      for (let j = last; j >= first; j--) {
        sums.fill(0);
        for (const l of items) {
          const t =
            1 -
            ((x - l[u]) ** 2 + (y - l[v]) ** 2 + (z[j] - l[axis]) ** 2) /
              (4 * l[3] * l[3]);
          if (t > 0) sums[l[4]] += t * t * t;
        }
        for (let c = 5; c; c--) if (sums[c] > 0.422) return c;
      }
      return 0;
    }
    if (x < edge || y < edge || x >= 1 - edge || y >= 1 - edge) return 0;
    const low = Math.max(first, edge * N),
      high = Math.min(last, N - edge * N - 1);
    if (angles) {
      // The gyroid is cyclic in x,y,z. Precompute the fixed terms along each ray.
      const next = (axis + 1) % 3,
        prev = (axis + 2) % 3;
      const a = coord[next] * field.freq + angles[next],
        b = coord[prev] * field.freq + angles[prev];
      const A = Math.cos(a),
        B = Math.sin(b),
        C = Math.sin(a) * Math.cos(b);
      for (let j = high; j >= low; j--)
        if (Math.abs(sin[j] * A + B * cos[j] + C) < 0.26)
          return 1 + (Math.floor((axis === 2 ? z[j] : coord[2]) * 10) % 5);
      return 0;
    }
    ray: for (let j = high; j >= low; j--) {
      coord[axis] = z[j];
      const h = coord[2] * field.layers;
      if (h % 1 < 0.22) continue;
      for (const hole of field.holes) {
        if (
          (coord[hole[0] === 0 ? 1 : 0] - hole[1]) ** 2 +
            (coord[hole[0] === 2 ? 1 : 2] - hole[2]) ** 2 <
          hole[3] ** 2
        )
          continue ray;
      }
      return 1 + (Math.floor(h) % 5);
    }
    return 0;
  };
}

// Subdivide at transitions, leaving broad regions of solid ink alone.
export function renderSection(recipe, state) {
  const size = N * 8;
  const sample = sampler(recipe, state.axis, state.depth, state.mode);
  const colors = [0xffffff, ...rgb(state.pal)].map(
    (c) => 0xff000000 | ((c & 255) << 16) | (c & 65280) | (c >> 16)
  );
  const pixels = new Uint32Array(size * size);
  function tile(x, y, w) {
    const a = (x + 0.25) / size,
      b = (y + 0.25) / size,
      c = (x + w - 0.25) / size,
      d = (y + w - 0.25) / size;
    const i = sample(a, b),
      j = sample(c, b),
      k = sample(a, d),
      l = sample(c, d);
    if (
      i === j &&
      i === k &&
      i === l &&
      (w === 1 || sample((a + c) / 2, (b + d) / 2) === i)
    ) {
      for (let m = y * size + x; m < (y + w) * size + x; m += size)
        pixels.fill(colors[i], m, m + w);
    } else if (w === 1) {
      const q = colors[i],
        r = colors[j],
        s = colors[k],
        t = colors[l];
      const avg = (shift) =>
        Math.round(
          (((q >>> shift) & 255) +
            ((r >>> shift) & 255) +
            ((s >>> shift) & 255) +
            ((t >>> shift) & 255)) /
            4
        );
      pixels[y * size + x] =
        0xff000000 | avg(0) | (avg(8) << 8) | (avg(16) << 16);
    } else {
      const h = w / 2;
      tile(x, y, h);
      tile(x + h, y, h);
      tile(x, y + h, h);
      tile(x + h, y + h, h);
    }
  }
  const stride = size / N;
  for (let y = 0; y < size; y += stride)
    for (let x = 0; x < size; x += stride) tile(x, y, stride);
  return new Uint8ClampedArray(pixels.buffer);
}
