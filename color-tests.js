import assert from "node:assert/strict";
import picks from "./colors.json";
import { makeData } from "./imaging";
import { N, rgb, section } from "./forms";
import { decode, colorSlice } from "./decode";
import { colorVolume } from "./dicom";
for (const o of picks) {
  const data = makeData(o),
    bytes = colorVolume(o, data),
    cube = decode(bytes);
  assert.equal(cube.count, N);
  const colors = [0xffffff, ...rgb(o.pal)];
  for (let a = 0; a < 3; a++)
    for (let k = 0; k < N; k++) {
      const labels = section(data, a, k),
        { pixels } = colorSlice(cube, a, k);
      for (let j = 0; j < labels.length; j++) {
        const c =
          pixels[3 * j] * 65536 + pixels[3 * j + 1] * 256 + pixels[3 * j + 2];
        if (c !== colors[labels[j]]) throw Error([o.name, a, k, j].join(" "));
      }
    }
  console.log(o.name, "verified");
  if (process.env.DICOM_DIR)
    await Bun.write(process.env.DICOM_DIR + "/RGB-" + o.id + ".dcm", bytes);
}
