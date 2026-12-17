// A drawing is a recipe in the unit cube. Lengths and radii are fractions of its side.
export const N = 192;
export const palettes = [
  ["Signal", "214ad8", "ef4624", "ffb700", "151923", "139581"],
  ["Mineral", "164b59", "c77b64", "e5bf81", "2b3448", "8fae95"],
  ["Ultraviolet", "5936b4", "ff655e", "faadcf", "2a1644", "4794fd"],
  ["Carbon", "121313", "393939", "858781", "171717", "b4b4ad"],
  ["Tide", "074278", "1489b5", "82d3c8", "11294a", "ff6430"],
  ["Orchard", "ef511f", "fec11b", "577428", "421829", "fb8779"],
];
export const rgb = (pal) => palettes[pal].slice(1).map((h) => parseInt(h, 16));
export const works = [
  [
    "Counterpoint",
    "Pass three families of parallel lines through the cube. Rotate each family a little more at every level.",
    714,
    0,
    0,
    66,
  ],
  [
    "Orbitals",
    "Set points on nested shells. Stagger the latitude and phase of each new orbit.",
    437,
    4,
    1,
    96,
  ],
  [
    "Soft union",
    "Scatter islands of color. Let nearby droplets of the same color fuse into one surface.",
    829,
    2,
    2,
    106,
  ],
  [
    "Open intervals",
    "Nest incomplete square frames. Turn each frame about its own center and omit one side.",
    331,
    0,
    2,
    97,
  ],
  [
    "Switchyard",
    "Route paths between opposite faces. Change direction only at intersections of an invisible grid.",
    819,
    0,
    1,
    90,
  ],
  [
    "Interference",
    "Fold a continuous, triply periodic sheet through the cube. Color each band by its height.",
    805,
    1,
    1,
    100,
  ],
  [
    "Chromatic rain",
    "Arrange dots in columns. A wave passing through the lattice changes their size and color.",
    81,
    0,
    2,
    93,
  ],
  [
    "Four corners",
    "Connect four fixed points to shifting rows along the opposite edges. Leave the center open.",
    370,
    3,
    1,
    80,
  ],
  [
    "Fault lines",
    "Cut a square grid into towers. Raise the blocks according to two waves moving in different directions.",
    474,
    5,
    2,
    96,
  ],
  [
    "Braided light",
    "Wind fine strands around a common axis. Offset adjacent bundles so that their paths interlock.",
    847,
    2,
    2,
    110,
  ],
  [
    "Negative space",
    "Bore intersecting cylindrical tunnels through a stack of colored sheets.",
    656,
    4,
    1,
    136,
  ],
  [
    "A field of signs",
    "Place a stroke, a node or a short bar at every site. Let a single current turn the marks.",
    197,
    0,
    0,
    89,
  ],
];
const { sin, cos, sqrt, abs, PI } = Math,
  T = 2 * PI;
export const pad = (v) => ("0" + v).slice(-2);
export function design(id, seed, density = 1) {
  let n = seed | 0;
  const r = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  const int = (n) => Math.floor(r() * n),
    p = r() * T,
    k = r() * T,
    m = (x) => Math.max(2, Math.round(x * density));
  const shapes = [];
  const dot = (a, s, c) => shapes.push({ t: 0, a, s, c });
  const line = (a, b, s, c) => shapes.push({ t: 1, a, b, s, c });
  const block = (a, b, c) => shapes.push({ t: 2, a, b, c });
  const grid = (i, n) => 0.075 + (0.85 * i) / (n - 1);
  const curve = (f, s, c, n = 60) => {
    let a = f(0);
    for (let i = 1; i <= n; i++) {
      let b = f(i / n);
      line(a, b, s, c);
      a = b;
    }
  };
  let field;
  switch (id) {
    case 0: {
      const q = m(10),
        count = 7 + int(5),
        angle = 0.5 + r() * 1.8;
      for (let j = 0; j < count; j++) {
        let a = p + (j * angle) / count + (T * (j % 3)) / 3,
          d = cos(a),
          e = sin(a);
        for (let i = 0; i < q; i++) {
          const h = (i / (q - 1) - 0.5) * 0.75,
            l = sqrt(0.46 ** 2 - h * h);
          const pt = (u) => [
            0.5 - h * e + u * d,
            0.5 + h * d + u * e,
            grid(j, count) + 0.1 * u * sin(k + j),
          ];
          line(pt(-l), pt(l), 0.0075, [0, 1, 3, 2, 0, 1][j % 6]);
        }
      }
      break;
    }
    case 1: {
      for (let j = 0; j < 4; j++) {
        let radius = 0.13 + 0.106 * j,
          q = m(28 + 16 * j * j);
        for (let i = 0; i < q; i++) {
          let h = ((i + 0.5) / q) * 2 - 1,
            a = i * 2.39996 + p + j * k,
            b = sqrt(1 - h * h);
          if (cos(a + 3 * h + k) < -0.65 && j > 1) continue;
          dot(
            [
              0.5 + radius * b * cos(a),
              0.5 + radius * b * sin(a),
              0.5 + radius * h,
            ],
            (0.013 + 0.017 * (0.5 + 0.5 * cos(a * 3 + k + h * 6))) *
              (1.18 - j * 0.07),
            j === 0 ? 4 : j - 1
          );
        }
      }
      break;
    }
    case 2: {
      const lumps = [];
      for (let j = 0; j < 5; j++) {
        let a = p + (j * T) / 5,
          h = 0.36 + 0.28 * r();
        for (let i = 0; i < m(6); i++) {
          let u = a + 0.78 * (r() - 0.5);
          lumps.push([
            0.5 + (0.19 + 0.13 * r()) * cos(u),
            0.5 + (0.19 + 0.13 * r()) * sin(u),
            h + 0.51 * (r() - 0.5),
            0.076 + 0.082 * r(),
            j + 1,
          ]);
        }
      }
      field = { lumps };
      break;
    }
    case 3: {
      const q = m(30),
        twist = (0.5 + r()) * PI;
      for (let i = 0; i < q; i++) {
        let u = i / (q - 1),
          a = twist * u + p,
          h = 0.43 / Math.max(1, abs(cos(a)) + abs(sin(a))),
          z = 0.06 + 0.88 * u;
        const pt = (x, y) => [
          0.5 + h * (x * cos(a) - y * sin(a)),
          0.5 + h * (x * sin(a) + y * cos(a)),
          z,
        ];
        const v = [pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1)];
        for (let j = 0; j < 3; j++)
          line(v[j], v[j + 1], 0.009, [0, 3, 1, 2, 0][Math.floor(u * 4.999)]);
      }
      break;
    }
    case 4: {
      let q = 7 + int(4);
      for (let i = 0; i < m(21); i++) {
        let ax = i % 3,
          c = i % 5,
          a = [int(q), int(q), int(q)];
        a[ax] = 0;
        const pt = (v) => v.map((j) => grid(j, q));
        for (let j = 1; j < 6; j++) {
          const b = [...a];
          let h = j % 2 ? ax : (ax + 1 + int(2)) % 3;
          b[h] = j % 2 ? Math.floor(((q - 1) * (j + 1)) / 6) : int(q);
          if (b[h] !== a[h]) line(pt(a), pt(b), 0.012, c);
          if (j === 1 || j === 4) dot(pt(b), 0.024, c);
          a = b;
        }
      }
      break;
    }
    case 5:
      field = { freq: T * (1.48 + r() * 0.68) * density, p, k };
      break;
    case 6: {
      const q = m(11);
      for (let i = 0; i < q; i++)
        for (let j = 0; j < q; j++)
          for (let l = 0; l < q; l++) {
            let x = grid(i, q),
              y = grid(j, q),
              z = grid(l, q),
              v = sin(8 * x + 4 * z + p) + cos(9 * y - 6 * z + k);
            let s = ((0.008 + 0.028 * (0.5 + 0.25 * v)) * 11) / q;
            if (s > 0.01)
              dot(
                [x, y, z],
                s,
                v > 1.35 ? 1 : v > 0.65 ? 2 : v > -0.15 ? 0 : 3
              );
          }
      break;
    }
    case 7: {
      let q = m(34),
        flip = int(2);
      for (let j = 0; j < 4; j++) {
        let a = p + (j * PI) / 2,
          pt = (u, v, z) => [
            0.5 + 0.31 * (u * cos(a) - v * sin(a)),
            0.5 + 0.31 * (u * sin(a) + v * cos(a)),
            z,
          ];
        for (let i = 0; i < q; i++) {
          let h = (i / (q - 1)) * 2 - 1;
          line(pt(-1, -1, 0.06), pt(h, 1, 0.94), 0.0044, j);
          line(
            pt(h, -1, 0.06),
            pt(flip ? 1 : -1, 1, 0.94),
            0.0037,
            (j + 1) % 4
          );
        }
      }
      break;
    }
    case 8: {
      let q = m(9),
        gap = 0.82 / q;
      for (let i = 0; i < q; i++)
        for (let j = 0; j < q; j++) {
          let x = grid(i, q),
            y = grid(j, q),
            h = 0.47 + 0.21 * sin(x * 7 + p) + 0.2 * cos(8 * y + k + 2 * x);
          block(
            [x, y, 0.06 + h / 2],
            [gap, gap, h],
            Math.floor((5 * h) / 0.94)
          );
        }
      break;
    }
    case 9: {
      let q = m(10),
        freq = T * (1.1 + 0.58 * r());
      for (let i = 0; i < q; i++)
        for (let j = 0; j < 5; j++)
          curve(
            (u) => {
              let a = p + (T * j) / 5 + u * freq + 0.35 * sin(k + u * T),
                b = (i * T) / q + 3 * a;
              return [
                0.5 + 0.287 * cos(a) + 0.087 * cos(b),
                0.5 + 0.287 * sin(a) + 0.087 * sin(b),
                0.06 + 0.88 * u,
              ];
            },
            0.008,
            j,
            76
          );
      break;
    }
    case 10:
      field = {
        holes: Array.from({ length: m(13) }, (_, i) => [
          i % 3,
          0.15 + 0.7 * r(),
          0.15 + 0.7 * r(),
          0.065 + 0.13 * r(),
        ]),
        layers: m(16),
      };
      break;
    case 11: {
      let q = m(8);
      for (let i = 0; i < q; i++)
        for (let j = 0; j < q; j++)
          for (let l = 0; l < q; l++) {
            let x = grid(i, q),
              y = grid(j, q),
              z = grid(l, q),
              a = p + x * 4 + y * 5 + sin(6 * z + k),
              d = (cos(a) * 0.39) / q,
              e = (sin(a) * 0.39) / q,
              c = int(5);
            if (r() < 0.25) dot([x, y, z], 0.16 / q, c);
            else
              line(
                [x - d, y - e, z],
                [x + d, y + e, z],
                (c === 1 ? 0.115 : 0.053) / q,
                c
              );
          }
      break;
    }
  }
  return { shapes, field };
}
// Store one palette index per voxel. Zero means paper.
// When building a surface, also keep the continuous value on either side
// of the boundary. Slices and DICOM use only the original discrete labels.
export function volume(
  { shapes, field },
  n = N,
  signal = null,
  z0 = 0,
  z1 = n,
  marginFraction = 0.065
) {
  const nn = n * n,
    out = new Uint8Array(nn * (z1 - z0)),
    axis = Float64Array.from({ length: n }, (_, i) => (i + 0.5) / n);
  function bounds(a, b, r = 0) {
    return [
      Math.max(0, Math.floor((Math.min(a, b) - r) * n)),
      Math.min(n - 1, Math.floor((Math.max(a, b) + r) * n)),
    ];
  }
  for (const { a, b, s, t, c } of shapes) {
    if (t === 2) {
      const [[l, h], [u, v], [f, g]] = a.map((x, i) => bounds(x, x, b[i] / 2));
      for (let z = Math.max(z0, f); z <= g && z < z1; z++)
        for (let y = u; y <= v; y++)
          out.fill(
            c + 1,
            (z - z0) * nn + y * n + l,
            (z - z0) * nn + y * n + h + 1
          );
      continue;
    }
    let [x, y, z] = a,
      [dx, dy, dz] = t ? b.map((v, i) => v - a[i]) : [0, 0, 0];
    const len = dx * dx + dy * dy + dz * dz,
      steps = Math.max(1, Math.ceil(Math.sqrt(len) / (0.03 + s))),
      r = s * s;
    for (let j = 0; j < steps; j++) {
      const span = (a, d) =>
        bounds(a + (d * j) / steps, a + (d * (j + 1)) / steps, s);
      let [l, h] = span(x, dx),
        [u, v] = span(y, dy),
        [f, g] = span(z, dz);
      for (let k = Math.max(z0, f); k <= g && k < z1; k++)
        for (let m = u; m <= v; m++) {
          let Y = axis[m] - y,
            Z = axis[k] - z;
          for (let i = l; i <= h; i++) {
            let X = axis[i] - x,
              w = len
                ? Math.min(1, Math.max(0, (X * dx + Y * dy + Z * dz) / len))
                : 0;
            if ((X - dx * w) ** 2 + (Y - dy * w) ** 2 + (Z - dz * w) ** 2 <= r)
              out[(k - z0) * nn + m * n + i] = c + 1;
          }
        }
    }
  }
  if (!field) return out;
  const { lumps, freq, p, k, holes, layers } = field;
  if (signal) signal.fill(-1);
  if (lumps) {
    let d = new Float32Array(out.length);
    for (const col of [...new Set(lumps.map((l) => l[4]))].sort()) {
      d.fill(0);
      for (let [a, b, c, r, label] of lumps) {
        if (label !== col) continue;
        let [l, h] = bounds(a, a, 2 * r),
          [u, v] = bounds(b, b, 2 * r),
          [f, g] = bounds(c, c, 2 * r);
        for (let z = Math.max(z0, f); z <= g && z < z1; z++)
          for (let y = u; y <= v; y++) {
            let w = (axis[y] - b) ** 2 + (axis[z] - c) ** 2;
            for (let x = l; x <= h; x++) {
              let t = 1 - ((axis[x] - a) ** 2 + w) / (4 * r * r);
              if (t > 0) d[(z - z0) * nn + y * n + x] += t * t * t;
            }
          }
      }
      for (let i = 0; i < out.length; i++) {
        if (d[i] > 0.422) out[i] = col;
        if (signal) signal[i] = Math.max(signal[i], d[i] - 0.422);
      }
    }
  } else {
    const a = axis.map((x) => x * freq + p),
      b = axis.map((x) => x * freq + k),
      w = axis.map((x) => x * freq);
    const sx = a.map(sin),
      cx = a.map(cos),
      sy = b.map(sin),
      cy = b.map(cos),
      sz = w.map(sin),
      cz = w.map(cos);
    let edge = Math.floor(marginFraction * n);
    if (holes && !signal) {
      // Each cylindrical cut depends on just two coordinates. Rasterize its
      // footprint once instead of testing every hole at every subvoxel.
      const masks = Array.from({ length: 3 }, () => new Uint8Array(nn));
      for (const [dir, u, v, r] of holes) {
        const [l, h] = bounds(u, u, r),
          [f, g] = bounds(v, v, r);
        for (let j = f; j <= g; j++)
          for (let i = l; i <= h; i++)
            if ((axis[i] - u) ** 2 + (axis[j] - v) ** 2 < r * r)
              masks[dir][j * n + i] = 1;
      }
      const [yz, xz, xy] = masks;
      for (let z = Math.max(z0, edge); z < n - edge && z < z1; z++) {
        const h = axis[z] * layers;
        if (h % 1 < 0.22) continue;
        const ink = 1 + (Math.floor(h) % 5);
        for (let y = edge; y < n - edge; y++) {
          if (yz[z * n + y]) continue;
          const start = (z - z0) * nn + y * n;
          for (let x = edge; x < n - edge; x++)
            if (!xz[z * n + x] && !xy[y * n + x]) out[start + x] = ink;
        }
      }
      return out;
    }
    if (signal) signal.fill(freq ? -freq / (2 * n) : -0.5 / n);
    for (let z = Math.max(z0, edge); z < n - edge && z < z1; z++)
      for (let y = edge; y < n - edge; y++)
        for (let x = edge; x < n - edge; x++) {
          let i = (z - z0) * nn + y * n + x;
          if (freq) {
            const value =
              0.26 - abs(sx[x] * cy[y] + sy[y] * cz[z] + sz[z] * cx[x]);
            if (signal) signal[i] = value;
            if (value > 0) out[i] = 1 + (Math.floor(axis[z] * 10) % 5);
          } else {
            let a = axis[x],
              b = axis[y],
              c = axis[z],
              h = c * layers;
            let margin = Math.min((h % 1) - 0.22, 1 - (h % 1)) / layers;
            for (let j = 0; j < holes.length; j++) {
              let hole = holes[j],
                dir = hole[0];
              const distance2 =
                ((dir === 0 ? b : a) - hole[1]) ** 2 +
                ((dir === 2 ? b : c) - hole[2]) ** 2;
              margin = Math.min(margin, Math.sqrt(distance2) - hole[3]);
            }
            signal[i] = margin;
            if (margin >= 0) out[i] = 1 + (Math.floor(h) % 5);
          }
        }
  }
  return out;
}
// section columns, rows and normal form a right-handed coordinate frame
export const orientation = [
  [0, -1, 0, 0, 0, -1],
  [1, 0, 0, 0, 0, -1],
  [1, 0, 0, 0, 1, 0],
];
export function section(data, axis, depth, width = 1, n = N) {
  const nn = n * n,
    out = new Uint8Array(nn);
  const base = [(n - 1) * (n + nn), nn * (n - 1), 0][axis],
    du = [-n, 1, 1][axis],
    dv = [-nn, -nn, n][axis],
    step = [1, n, nn][axis];
  const low = Math.max(0, depth - Math.floor(width / 2)),
    high = Math.min(n, depth + Math.ceil(width / 2));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let q = base + j * dv + i * du;
      for (let d = high - 1; d >= low; d--) {
        let label = data[q + d * step];
        if (label) {
          out[j * n + i] = label;
          break;
        }
      }
    }
  return out;
}
