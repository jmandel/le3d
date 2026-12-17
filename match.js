import { RGB_SIZE as size } from "./rgb-volume";
import puppeteer from "puppeteer-core";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || Bun.which("chromium"),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const files = unzipSync(readFileSync("exports/Section-Studies-DICOM.zip"));
  const page = await b.newPage();
  await page.goto(
    pathToFileURL(process.cwd() + "/index.html").href + "?render"
  );
  for (let [id, folder, axes] of [
    [0, "01-Counterpoint", "X"],
    [2, "03-Soft-union", "Z"],
    [5, "06-Interference", "XYZ"],
    [6, "07-Chromatic-rain", "Z"],
  ]) {
    await page.evaluate((id) => window.renderStudy(id, { mode: 0 }), id);
    for (let axis of axes)
      for (let depth of [66, 99, 133]) {
        let image = await page.evaluate(
          ({ axis, depth }) => {
            document
              .querySelectorAll("#axes button")
              ["XYZ".indexOf(axis)].click();
            const input = document.getElementById("depth");
            input.value = depth;
            input.dispatchEvent(new Event("input"));
            const raw = window.nativeSection
              .getContext("2d")
              .getImageData(0, 0, 192, 192).data;
            let text = "";
            for (let i = 0; i < raw.length; i += 4)
              text += String.fromCharCode(raw[i], raw[i + 1], raw[i + 2]);
            return btoa(text);
          },
          { axis, depth }
        );
        const name =
          folder +
          "/" +
          axis +
          "/" +
          axis +
          String(Math.floor(((depth + 0.5) * size) / 192) + 1).padStart(
            4,
            "0"
          ) +
          ".dcm";
        // In our Part 10 writer Pixel Data is the final attribute.
        const rgb = files[name].subarray(-size * size * 3);
        const native = Buffer.from(image, "base64");
        // Compare at matching physical locations, allowing for partial-volume
        // coverage where a boundary passes between the two sampling grids.
        let same = 0;
        const map = (v) => Math.floor(((v + 0.5) * size) / 192);
        for (let y = 0; y < 192; y++)
          for (let x = 0; x < 192; x++) {
            const i = 3 * (map(y) * size + map(x)),
              j = 3 * (y * 192 + x);
            if (
              rgb[i] === native[j] &&
              rgb[i + 1] === native[j + 1] &&
              rgb[i + 2] === native[j + 2]
            )
              same++;
          }
        assert(same / 192 ** 2 > 0.9, name + " agreement " + same / 192 ** 2);
        console.log(name, "matches browser");
      }
  }
} finally {
  await b.close();
}
