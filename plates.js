import puppeteer from "puppeteer-core";
import { works, section, volume, design, N } from "./forms";
import { pathToFileURL } from "node:url";
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || Bun.which("chromium"),
  args: ["--enable-unsafe-swiftshader"],
});
const plates = [],
  thumbs = [];
try {
  const page = await b.newPage();
  page.on("pageerror", console.error);
  await page.goto(
    pathToFileURL(process.cwd() + "/index.html").href + "?render"
  );
  await page.waitForFunction(() => !!window.renderStudy);
  for (let id = 0; id < works.length; id++) {
    const [name, , seed] = works[id];
    const data = volume(design(id, seed));
    // Seek visually distinct, occupied slabs on each axis. Store their exact locations.
    const cuts = [0, 1, 2].map((axis) => {
      let best = -1,
        depth = 96;
      for (let d = 43; d < 153; d += 5) {
        const slab = section(data, axis, d, 15);
        let bins = [0, 0, 0, 0, 0, 0],
          edges = 0;
        for (let i = 0; i < slab.length; i++) {
          bins[slab[i]]++;
          edges += Number(slab[i] !== slab[i - 1]);
        }
        const score =
          bins.reduce((sum, count) => sum + Math.sqrt(count), 0) +
          0.06 * edges -
          0.23 * Math.abs(d - 96);
        if (score > best) {
          best = score;
          depth = d;
        }
      }
      return depth;
    });
    const row = await page.evaluate(
      async ({ id, cuts }) => {
        const result = [];
        await window.renderStudy(id, { show: false });
        const copy = (selector = "#cube") => {
          const tmp = document.createElement("canvas");
          tmp.width = tmp.height = 340;
          tmp
            .getContext("2d")
            .drawImage(document.querySelector(selector), 0, 0, 340, 340);
          return tmp.toDataURL("image/webp", 0.94);
        };
        result.push(copy());
        for (let style = 1; style < 3; style++) {
          document.querySelectorAll("#styles button")[style].click();
          result.push(copy());
        }
        for (let i = 0; i < 3; i++) {
          document.querySelectorAll("#axes button")[i].click();
          const slider = document.querySelector("#depth");
          slider.value = cuts[i];
          slider.dispatchEvent(new Event("input"));
          await window.sectionReady();
          result.push(copy("#image"));
        }
        return result;
      },
      { id, cuts }
    );
    thumbs.push(row.shift());
    plates.push({ images: row, cuts });
    console.log(name, cuts);
  }
  await Bun.write("plates.json", JSON.stringify({ thumbs, plates }));
} finally {
  await b.close();
}
