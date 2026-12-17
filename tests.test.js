import { test, expect } from "bun:test";
import { volume, design, section, works, palettes, N } from "./forms";
import { dicom } from "./dicom";
import { unzipSync } from "fflate";
test("X Y Z voxel mapping follows the exported image orientation", () => {
  const n = 5,
    data = Uint8Array.from({ length: n ** 3 }, (_, i) => i + 1);
  for (let axis = 0; axis < 3; axis++)
    for (let i = 0; i < n; i++) {
      let slice = section(data, axis, i, 1, n);
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          let [x, y, z] = [
            [i, n - 1 - c, n - 1 - r],
            [c, i, n - 1 - r],
            [c, r, i],
          ][axis];
          expect(slice[r * n + c]).toBe(data[x + y * n + z * n * n]);
        }
    }
});
test("Projection stops at the nearest nonempty voxel. Slabs clip at the cube boundary", () => {
  const data = new Uint8Array(125);
  data[25] = 2;
  data[75] = 4;
  expect(section(data, 2, 0, 10, 5)[0]).toBe(4);
  expect(section(data, 2, 0, 3, 5)[0]).toBe(2);
  expect(section(data, 2, 2, 1, 5)[0]).toBe(0);
});
test("All drawings generate nonempty, deterministic volumes for sparse and dense variations", () => {
  for (let i = 0; i < works.length; i++)
    for (let density of [0.7, 1.35]) {
      const d = design(i, works[i][2], density);
      const data = volume(d, 72);
      expect(data.some((v) => v > 0)).toBe(true);
      expect(data.every((v) => v >= 0 && v <= 5)).toBe(true);
      expect(
        Buffer.compare(data, volume(design(i, works[i][2], density), 72))
      ).toBe(0);
    }
});
test("An export contains one Part 10 object per layer", () => {
  const state = { id: 4, seed: 32, pal: 0, axis: 1, density: 1 };
  const data = volume(design(state.id, state.seed));
  const files = unzipSync(dicom(state, data));
  expect(Object.keys(files)).toHaveLength(N);
  for (let file of Object.values(files))
    expect(new TextDecoder().decode(file.slice(128, 132))).toBe("DICM");
});

test("Continuous surface samples agree with the voxel labels", () => {
  for (const id of [2, 5, 10]) {
    const recipe = design(id, works[id][2]);
    const n = 64,
      signal = new Float32Array(n ** 3);
    const labels = volume(recipe, n, signal);
    expect(Buffer.compare(labels, volume(recipe, n))).toBe(0);
    expect(
      signal.every((v, i) => Number.isFinite(v) && v >= 0 === !!labels[i])
    ).toBe(true);
  }
});

import { viewHash, parseView } from "./share";
test("Share links preserve drawing, camera and slice but freeze motion", () => {
  const frame = {
    id: 5,
    seed: 456,
    density: 0.7,
    pal: 4,
    style: 2,
    axis: 1,
    mode: 0,
    depth: 122,
    show: true,
    cut: true,
    yaw: 1.231234561,
    tilt: -0.35,
    zoom: 1.5,
  };
  for (const large of [false, true]) {
    expect(
      parseView(viewHash({ ...frame, spin: true, play: true }, large))
    ).toEqual({ ...frame, large });
  }
  for (const invalid of [
    { depth: N },
    { density: 20 },
    { zoom: Infinity },
    { id: -1 },
    { pal: palettes.length },
  ]) {
    expect(
      parseView(viewHash({ ...frame, ...invalid }, false))
    ).toBeUndefined();
  }
  expect(parseView("#atlas")).toBeUndefined();
});

import { sampler } from "./fine";
test("Fine rendering agrees at native sample centers across every design, axis and mode", () => {
  for (const [id, [name, , seed]] of works.entries()) {
    const recipe = design(id, seed),
      raw = volume(recipe);
    for (let axis = 0; axis < 3; axis++)
      for (let mode = 0; mode < 3; mode++) {
        const sample = sampler(recipe, axis, 100, mode);
        const flat = section(
          raw,
          axis,
          mode === 2 ? 0 : 100,
          [1, 15, N * 2][mode]
        );
        for (let i = 0; i < flat.length; i += 31) {
          const label = sample(
            ((i % N) + 0.5) / N,
            (Math.floor(i / N) + 0.5) / N
          );
          if (label !== flat[i])
            throw Error([name, axis, mode, i, label, flat[i]].join(" "));
        }
      }
  }
}, 20000);
