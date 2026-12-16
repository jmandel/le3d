import { works } from "./forms";
import { makeData, pixels, gray, recipe, modalities, specs } from "./imaging";
const options = [];
for (let i = 0; i < 12; i++)
  for (let k = 0; k < 3; k++) {
    const seed = k ? [3107, 40181][k - 1] + i * 817 : works[i][2];
    const o = recipe(i, seed, 0, 96, [1, 1.35, 0.7][k], k * 13);
    const data = makeData(o);
    for (const mod of modalities) {
      const candidate = {
        ...o,
        axis: mod === "XR" ? [2, 1, 0][k] : [2, 0, 1][k],
        mod,
      };
      if (mod !== "XR" && [4, 6, 8, 10, 11].includes(i))
        candidate.tilt = k === 1 ? [23, -32, 1.31] : [29, 19, 1.3];
      const s = specs(mod, o)[mod === "MR" && k === 1 ? 1 : 0];
      let best = -1,
        frame;
      for (
        let d = mod === "XR" ? 0 : Math.floor(0.26 * s.count);
        d < (mod === "XR" ? 1 : 0.73 * s.count);
        d += 3
      ) {
        const px = pixels(mod, candidate, data, s, d),
          img = Uint8Array.from(px, (v) =>
            gray(v - (mod === "CT" ? 1024 : 0), s.window, s.level)
          );
        let score = 0;
        for (let i = 1; i < img.length; i++)
          score +=
            Math.abs(img[i] - img[i - 1]) +
            Math.abs(img[i] - (img[i - s.size] || 0)) +
            0.095 * img[i];
        if (score > best) {
          best = score;
          frame = img;
          candidate.depth = d;
          candidate.series = s.label === "T2" ? 1 : 0;
        }
      }
      candidate.preview = Buffer.concat([
        Buffer.from("P5\n" + s.size + " " + s.size + "\n255\n"),
        frame,
      ]);
      options.push(candidate);
    }
  }

import { selections } from "./editions";
const output = {};
for (let mod of modalities) {
  const all = options.filter((o) => o.mod === mod);
  output[mod] = selections[mod].map((index) => {
    const { preview, ...o } = all[index];
    const thumb = Bun.spawnSync(
      ["magick", "pgm:-", "-resize", "184x184", "-quality", "89", "webp:-"],
      { stdin: preview }
    );
    if (!thumb.success)
      throw Error("Generating contact sheets requires ImageMagick");
    return {
      ...o,
      thumb: "data:image/webp;base64," + thumb.stdout.toString("base64"),
    };
  });
}
await Bun.write("editions.json", JSON.stringify(output));
