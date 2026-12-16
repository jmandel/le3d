import { works, design, volume, pad } from "./forms";
import { series, study } from "./dicom";
import { zipSync } from "fflate";
import { mkdirSync } from "node:fs";
mkdirSync("exports", { recursive: true });
const files = {};
for (const [id, axes] of [
  [0, [0]],
  [2, [2]],
  [5, [0, 1, 2]],
  [6, [2]],
]) {
  const [name, , seed, pal] = works[id],
    data = volume(design(id, seed)),
    details = study();
  for (let axis of axes) {
    const folder =
      pad(id + 1) + "-" + name.replaceAll(" ", "-") + "/" + "XYZ"[axis];
    let objects = series({ id, seed, pal, density: 1, axis }, data, details);
    for (let [file, bytes] of Object.entries(objects))
      files[folder + "/" + file] = bytes;
    console.log(folder, Object.keys(objects).length);
    if (id === 5 && axis === 1)
      await Bun.write("exports/Interference-Y-100.dcm", objects["Y0100.dcm"]);
  }
}
await Bun.write(
  "exports/Section-Studies-DICOM.zip",
  zipSync(files, { level: 4 })
);
