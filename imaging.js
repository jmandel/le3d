// Synthetic instruments. The five inks stand for five fictional materials.
// Intensities are illustrative, not estimates for any tissue or scanner.
import { N as EXTENT, volume, design, works, orientation } from "./forms";
import { study, uid, part10 } from "./dicom";
const N = EXTENT * 2;
export const modalities = ["XR", "MR", "CT"];
export function recipe(id, seed, axis, depth = 96, density = 1, turn = 0) {
  return { id, seed, axis, depth, density, turn, name: works[id][0] };
}
export function makeData(o) {
  return volume(design(o.id, o.seed, o.density), N);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function noise(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return (
      ((n & 1023) + ((n >>> 10) & 1023) + ((n >>> 20) & 1023) - 1534) / 512
    );
  };
}
export function specs(mod, o) {
  if (mod === "XR")
    return [
      { label: "Projection", count: 3, size: 640, window: 3900, level: 1920 },
    ];
  if (mod === "CT")
    return [
      {
        label: "Density",
        count: 96,
        size: N,
        step: 2,
        window: 2250,
        level: 115,
      },
    ];
  return [
    { label: "T1", tr: 475, te: 12 },
    { label: "T2", tr: 3400, te: 98 },
  ].map((v) => ({
    ...v,
    size: N,
    count: 64,
    step: 3,
    window: 2150,
    level: 1075,
  }));
}
const atten = [0, 1, 0.52, 1.45, 0.36, 0.82];
export const ct = [-1000, 420, -140, 1130, 60, 720];
export const materials = [
  [0, 1, 1],
  [0.91, 420, 64],
  [1, 2100, 230],
  [0.72, 710, 28],
  [0.93, 1040, 99],
  [0.62, 285, 52],
];
function blur(a, n, k) {
  const b = new Float32Array(a.length);
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const q = j * n + i;
      b[q] = a[q] * (1 - 2 * k) + k * (a[q - 1] + a[q + 1]);
    }
  for (let q = n; q < a.length - n; q++)
    a[q] = b[q] * (1 - 2 * k) + k * (b[q - n] + b[q + n]);
}
const size = N * N;
function basis(ax) {
  return [
    [(N - 1) * (N + size), -N, -size, 1],
    [(N - 1) * size, 1, -size, N],
    [0, 1, N, size],
  ][ax];
}
function radiograph(data, o, idx) {
  // Bilinear parallel-beam splat. Integrate positive material attenuation
  // along the ray, then compress detector response with 1-exp(-optical depth).
  const n = 640,
    a = new Float32Array(n * n),
    [origin, u, v, w] = basis(o.axis);
  const angle = ((o.turn + [0, 37, 90][idx]) * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle),
    scale = 1.5 / (Math.abs(c) + Math.abs(s));
  const half = (N - 1) / 2;
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++) {
      let q = origin + z * w + y * v;
      const cy = (y - half) * scale + n / 2 - 0.5,
        row = Math.floor(cy),
        dy = cy - row;
      for (let x = 0; x < N; x++, q += u) {
        if (!data[q]) continue;
        const cx = ((x - half) * c + (z - half) * s) * scale + n / 2 - 0.5,
          col = Math.floor(cx),
          dx = cx - col,
          i = row * n + col,
          m = atten[data[q]];
        a[i] += m * (1 - dy) * (1 - dx);
        a[i + 1] += m * (1 - dy) * dx;
        a[i + n] += m * dy * (1 - dx);
        a[i + n + 1] += m * dy * dx;
      }
    }
  blur(a, n, 0.22);
  const max = a.reduce((p, v) => (v > p ? v : p), 0);
  const rand = noise(o.seed + idx),
    px = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i++)
    px[i] = clamp(
      Math.round(
        3810 * (1 - Math.exp((-3.65 * a[i]) / max)) + 75 + rand() * 23
      ),
      0,
      4095
    );
  return px;
}
// Rotate the object in scanner space. The DICOM frame remains fixed.
// Interpolate signal, since palette slot numbers have no scalar meaning.
export function slab(o, data, step, index, signal) {
  step *= 2; // Two voxel samples per simulated millimeter.
  const [base, u, v, w] = basis(o.axis);
  const a = new Float32Array(size);
  const [pitch, yaw, scale] = o.tilt || [0, 0, 1];
  const p = (pitch * Math.PI) / 180,
    r = (yaw * Math.PI) / 180;
  const cp = Math.cos(p),
    sp = Math.sin(p),
    cr = Math.cos(r),
    sr = Math.sin(r);
  const half = (N - 1) / 2;
  function sample(x, y, z) {
    if (!o.tilt) return signal[data[base + x * u + y * v + z * w]];
    const i = (x - half) * scale,
      j = (y - half) * scale,
      k = (z - half) * scale;
    const b = sp * j + cp * k;
    const X = cr * i + sr * b + half,
      Y = cp * j - sp * k + half,
      Z = cr * b - sr * i + half;
    if (X < 0 || Y < 0 || Z < 0 || X >= N - 1 || Y >= N - 1 || Z >= N - 1)
      return signal[0];
    const l = X | 0,
      m = Y | 0,
      n = Z | 0,
      dx = X - l,
      dy = Y - m,
      dz = Z - n;
    const q = base + l * u + m * v + n * w;
    const mix = (q) => signal[data[q]] * (1 - dx) + signal[data[q + u]] * dx;
    return (
      ((1 - dy) * mix(q) + dy * mix(q + v)) * (1 - dz) +
      ((1 - dy) * mix(q + w) + dy * mix(q + w + v)) * dz
    );
  }
  for (let y = 0, i = 0; y < N; y++)
    for (let x = 0; x < N; x++, i++) {
      let sum = 0;
      for (let d = 0; d < step; d++) sum += sample(x, y, index * step + d);
      a[i] = sum / step;
    }
  return a;
}
export function mrSignals({ tr, te }) {
  return materials.map(
    ([m, t1, t2]) => 3850 * m * (1 - Math.exp(-tr / t1)) * Math.exp(-te / t2)
  );
}
export function pixels(mod, o, data, spec, index) {
  if (mod === "XR") return radiograph(data, o, index);
  const mr = mod === "MR",
    { step, te } = spec;
  const a = slab(o, data, step, index, mr ? mrSignals(spec) : ct);
  for (let y = 0, i = 0; y < N; y++)
    for (let x = 0; x < N; x++, i++) {
      const value = a[i];
      // A continuous low-frequency pattern varies the material inside large solids.
      // Keep the field registered across the paired MR contrasts.
      let pattern = 0;
      if (value > (mr ? 0 : ct[0])) {
        const t = index * step;
        pattern =
          Math.sin(x * 0.046 + Math.cos(y * 0.037 + t * 0.071) * 2) +
          0.75 * Math.cos(y * 0.075 - t * 0.08 + Math.sin(x * 0.1));
      }
      a[i] = mr
        ? value * (1 + pattern * (te > 50 ? 0.155 : -0.11))
        : 1024 + value + pattern * 92;
    }
  blur(a, N, mr ? 0.21 : 0.105);
  if (mr) blur(a, N, 0.105);
  const result = new Uint16Array(size),
    rand = noise(o.seed + index * 7 + (te || 0));
  for (let i = 0; i < size; i++) {
    const x = (i % N) / N - 0.5,
      y = ((i / N) | 0) / N - 0.5;
    const val = mr
      ? Math.hypot(
          a[i] * (1.07 - 0.45 * (x * x + y * y) + 0.1 * x) + rand() * 23,
          rand() * 23
        )
      : a[i] + rand() * 14;
    result[i] = clamp(Math.round(val), 0, 4095);
  }
  return result;
}
export function gray(v, width, center) {
  return clamp(
    Math.round(255 * ((v - center + 0.5) / (width - 1) + 0.5)),
    0,
    255
  );
}
export function makeStudy(o, session = study()) {
  const { mod, seed, name, axis } = o,
    data = makeData(o);
  const { studyId, frameId, date, time } = session;
  const mr = mod === "MR",
    xr = mod === "XR",
    ct = mod === "CT";
  const sop = "1.2.840.10008.5.1.4.1.1." + (mr ? "4" : ct ? "2" : "1");
  return specs(mod, o).map((spec, series) => {
    const seriesId = uid(),
      frames = [];
    const { step, size, window, level, label, count } = spec;
    for (let i = 0; i < count; i++) {
      const instance = uid(),
        px = pixels(mod, o, data, spec, i);
      const d = step * i + (step - 1) / 2;
      const pos = [
        [d, EXTENT - 0.75, EXTENT - 0.75],
        [-0.25, d, EXTENT - 0.75],
        [-0.25, -0.25, d],
      ][axis];
      const angle = o.turn + [0, 37, 90][i];
      const group = xr
        ? "Projection " + angle + " deg"
        : label + " / " + "XYZ"[axis];
      const entries = [
        [
          0x00080008,
          "CS",
          mr
            ? "DERIVED\\SECONDARY\\OTHER"
            : ct
            ? "DERIVED\\SECONDARY\\AXIAL"
            : "DERIVED\\SECONDARY",
        ],
        [0x00080016, "UI", sop],
        [0x00080018, "UI", instance],
        [0x00080020, "DA", date],
        [0x00080021, "DA", date],
        [0x00080023, "DA", date],
        [0x00080030, "TM", time],
        [0x00080031, "TM", time],
        [0x00080033, "TM", time],
        [0x00080050, "SH", "ART" + mod + seed + "-" + o.id],
        [0x00080060, "CS", xr ? "CR" : mod],
        [0x00080070, "LO", "Section Studies"],
        [0x00080090, "PN", ""],
        [0x00080201, "SH", "+0000"],
        [0x00081030, "LO", "Synthetic " + mod + " - " + name],
        [0x0008103e, "LO", name + " / " + label + " / " + seed],
        [0x00081090, "LO", "le3d"],
        [
          0x00082111,
          "ST",
          "Procedural artwork. Simulated " +
            mod +
            ". No patient or scanner. Seed " +
            seed +
            ", density " +
            o.density +
            ", " +
            group +
            (o.tilt
              ? " / object tilt " +
                o.tilt.slice(0, 2).join(",") +
                " deg, field scale " +
                o.tilt[2]
              : "") +
            ".",
        ],
        [0x00100010, "PN", "Phantom^SectionStudies"],
        [0x00100020, "LO", "LE3D-ART"],
        [0x00100030, "DA", ""],
        [0x00100040, "CS", ""],
        [0x00181020, "LO", "2.0"],
        [0x0020000d, "UI", studyId],
        [0x0020000e, "UI", seriesId],
        [0x00200010, "SH", mod + "-" + seed],
        [0x00200011, "IS", String(series + 1)],
        [0x00200013, "IS", String(i + 1)],
        [0x00200060, "CS", ""],
        [0x00280002, "US", 1],
        [0x00280004, "CS", "MONOCHROME2"],
        [0x00280010, "US", size],
        [0x00280011, "US", size],
        [0x00280100, "US", 16],
        [0x00280101, "US", 12],
        [0x00280102, "US", 11],
        [0x00280103, "US", 0],
        [0x00280301, "CS", "NO"],
        [0x00281050, "DS", String(level)],
        [0x00281051, "DS", String(window)],
        [0x7fe00010, "OW", new Uint8Array(px.buffer)],
      ];
      if (!xr)
        entries.push(
          [0x00180050, "DS", String(step)],
          [0x00185100, "CS", "HFS"],
          [0x00200012, "IS", "1"],
          [0x00200032, "DS", pos.join("\\")],
          [0x00200037, "DS", orientation[axis].join("\\")],
          [0x00200052, "UI", frameId],
          [0x00201040, "LO", ""],
          [0x00280030, "DS", "0.5\\0.5"]
        );
      if (mr)
        entries.push(
          [0x00180020, "CS", "SE"],
          [0x00180021, "CS", "NONE"],
          [0x00180022, "CS", ""],
          [0x00180023, "CS", "2D"],
          [0x00180080, "DS", String(spec.tr)],
          [0x00180081, "DS", String(spec.te)],
          [0x00180087, "DS", "1.5"],
          [0x00180088, "DS", String(step)],
          [0x00180091, "IS", "1"]
        );
      if (ct)
        entries.push(
          [0x00180060, "DS", "120"],
          [0x00181210, "SH", "STANDARD"],
          [0x00281052, "DS", "-1024"],
          [0x00281053, "DS", "1"],
          [0x00281054, "LO", "HU"]
        );
      if (xr)
        entries.push(
          [0x00180015, "CS", ""],
          [0x00185101, "CS", ""],
          [0x00200020, "CS", ""]
        );
      frames.push(
        part10(
          sop,
          instance,
          entries.sort((a, b) => a[0] - b[0])
        )
      );
    }
    return { label, frames };
  });
}
