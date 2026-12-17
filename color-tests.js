import assert from "node:assert/strict";
import picks from "./colors.json";
import { rgbPixels, RGB_SIZE as N } from "./rgb-volume";
import { decode, colorSlice } from "./decode";
import { colorVolume } from "./dicom";
for (const o of picks) {
  const data = rgbPixels(o),
    bytes = colorVolume(o, data),
    cube = decode(bytes);
  assert.equal(cube.count, N);
  assert.equal(Buffer.compare(data, cube.pixels), 0);
  for (let a = 0; a < 3; a++)
    for (let k = 0; k < N; k++) {
      const { pixels } = colorSlice(cube, a, k);
      for (let j = 0; j < N * N; j += 113) {
        const x = j % N,
          y = Math.floor(j / N);
        const [u, v, w] = [
          [k, N - 1 - x, N - 1 - y],
          [x, k, N - 1 - y],
          [x, y, k],
        ][a];
        const i = 3 * (u + N * (v + N * w));
        for (let c = 0; c < 3; c++)
          if (pixels[3 * j + c] !== data[i + c])
            throw Error([o.name, a, k, j].join(" "));
      }
    }
  console.log(o.name, "verified");
  if (process.env.DICOM_DIR)
    await Bun.write(
      process.env.DICOM_DIR + "/" + o.name.replaceAll(" ", "-") + ".dcm",
      bytes
    );
}
