import puppeteer from "puppeteer-core";
import { pathToFileURL } from "node:url";
import { mkdtempSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const path = mkdtempSync(tmpdir() + "/le3d-");
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || Bun.which("chromium"),
});
try {
  const p = await b.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  p.setDefaultTimeout(30000);
  await (
    await p.createCDPSession()
  ).send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: path });
  await p.goto(
    process.env.SITE || pathToFileURL(process.cwd() + "/dicom.html").href
  );
  const ready = () => p.waitForSelector("#state[hidden]");
  const read = (id) => p.$eval("#" + id, (e) => e.textContent);
  await ready();
  for (const [mode, width, n, max] of [
    ["XR", 1370, 1, 3],
    ["CT", 320, 3, 96],
    ["MR", 390, 2, 64],
  ]) {
    await p.setViewport({ width, height: 820 });
    await p.click("#tabs button:nth-child(" + n + ")");
    await ready();
    assert(
      await p.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          document.querySelector("#list").offsetHeight > 60 &&
          document.querySelectorAll("#list button").length === 12
      )
    );
    assert((await read("number")).endsWith("/ " + max));
    await p.click("#tags");
    assert((await read("body")).includes("SOP class UID"));
    await p.click("#close");
    await p.click("#expand");
    await p.click("#invert");
    await p.click("#reset");
    await p.click("#expand");
    console.log(mode, "ok");
  }
  await p.click("#materials");
  assert.equal(
    await p.$$eval("#body > table.materials tbody tr", (els) => els.length),
    5
  );
  await p.click("#close");
  const position = await read("number");
  await p.click("#series button:first-child");
  assert.equal(await read("number"), position);
  await p.click("#save");
  await p.click("#body button:last-of-type");
  const zip = path + "/MR-02.zip";
  for (let i = 0; i < 100 && !existsSync(zip); i++) await Bun.sleep(100);
  assert(existsSync(zip));
  const upload = async (file) => (await p.$("#file")).uploadFile(file);
  await upload(zip);
  await p.waitForFunction(
    () => document.querySelector("#number").textContent === "1 / 64"
  );
  assert.equal(await read("series"), "T1T2");
  await upload(process.cwd() + "/exports/Interference-Y-100.dcm");
  await p.waitForFunction(
    () => document.querySelector("#bottomRight").textContent === "RGB"
  );
  assert.equal(await read("number"), "1 / 1");
  await p.click("#tabs button:last-child");
  await ready();
  assert.equal(await read("series"), "XYZ");
  const slice = () => p.$eval("#display", (e) => e.toDataURL());
  const z = await slice();
  await p.click("#series button:first-child");
  const x = await slice();
  assert(x !== z);
  await p.click("#save");
  await p.click("#body button:first-of-type");
  const dcm = path + "/RGB-01.dcm";
  for (let i = 0; i < 100 && !existsSync(dcm); i++) await Bun.sleep(100);
  await upload(dcm);
  await p.waitForFunction(
    () => document.querySelector("#number").textContent === "161 / 320"
  );
  await p.$eval("#position", (e) => {
    e.value = 247;
    e.dispatchEvent(new Event("input"));
  });
  assert(z === (await slice()));
  await p.click("#series button:first-child");
  assert(x === (await slice()));
  assert.deepEqual(errors, []);
  console.log("ZIP and RGB import ok");
} finally {
  await b.close();
  rmSync(path, { recursive: true, force: true });
}
