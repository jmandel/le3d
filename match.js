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
            const raw = document
              .getElementById("image")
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
          String(depth + 1).padStart(4, "0") +
          ".dcm";
        // In our Part 10 writer Pixel Data is the final attribute.
        const rgb = files[name].subarray(-192 * 192 * 3);
        assert.equal(
          Buffer.compare(rgb, Buffer.from(image, "base64")),
          0,
          name
        );
        console.log(name, "matches browser");
      }
  }
} finally {
  await b.close();
}
