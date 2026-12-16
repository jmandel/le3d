import { works, volume, design, section, rgb, N } from "./forms";
const picks = [
  [9, 2, 148],
  [5, 0, 78],
  [2, 2, 98],
  [8, 2, 63],
  [6, 0, 127],
  [10, 1, 113],
  [1, 2, 108],
  [11, 2, 130],
];
const items = [];
for (const [id, axis, depth] of picks) {
  const [name, , seed, pal] = works[id],
    data = volume(design(id, seed)),
    colors = [0xffffff, ...rgb(pal)];
  function render(d) {
    const labels = section(data, axis, d),
      pixels = Buffer.alloc(N * N * 3);
    labels.forEach((v, i) => pixels.writeUIntBE(colors[v], 3 * i, 3));
    return pixels;
  }
  const thumb = Bun.spawnSync(
    [
      "magick",
      "-size",
      "192x192",
      "-depth",
      "8",
      "rgb:-",
      "-define",
      "webp:lossless=true",
      "webp:-",
    ],
    { stdin: render(depth) }
  );
  if (!thumb.success) throw Error("ImageMagick required");
  items.push({
    mod: "RGB",
    id,
    name,
    seed,
    pal,
    axis,
    depth,
    series: axis,
    density: 1,
    thumb: "data:image/webp;base64," + thumb.stdout.toString("base64"),
  });
  if (process.env.BOARD)
    for (let j = 0; j < 5; j++)
      await Bun.write(
        process.env.BOARD + "/" + id + "-" + j + ".ppm",
        Buffer.concat([
          Buffer.from("P6\n192 192\n255\n"),
          render(depth + (j - 2) * 12),
        ])
      );
}
await Bun.write("colors.json", JSON.stringify(items));
