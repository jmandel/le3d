import puppeteer from "puppeteer-core";
import { pathToFileURL } from "node:url";
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || Bun.which("chromium"),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  await p.setViewport({ width: 1360, height: 3000, deviceScaleFactor: 1.5 });
  await p.goto(
    pathToFileURL(process.cwd() + "/index.html").href + "?render#atlas"
  );
  await p.waitForSelector(".atlas img", { timeout: 4000 });
  await p.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode()))
  );
  await (await p.$(".atlas")).screenshot({ path: "exports/Atlas.png" });
  await p.keyboard.press("Escape");
  await p.setViewport({ width: 1400, height: 900 });
  await p.evaluate(() =>
    window.renderStudy(5, { axis: 1, depth: 103, show: true })
  );
  await p.screenshot({ path: "exports/Studio.png", fullPage: true });
} finally {
  await b.close();
}
