import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || Bun.which("chromium"),
  args: process.env.CPU ? ["--disable-webgl"] : ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 250));
  });
  p.setDefaultTimeout(8000);
  await p.goto("file://" + process.cwd() + "/index.html?render");
  await p.waitForFunction(
    () => window.renderStudy && !document.querySelector("#download").disabled
  );
  for (let w of [320, 375, 390, 412, 768, 820, 960, 1120, 1440]) {
    await p.setViewport({ width: w, height: 920 });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r))
        )
    );
    const result = await p.evaluate(() => [
      document.body.scrollWidth,
      [...document.querySelectorAll(".bar, .foot, header, .tools,.stage")]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.outerHTML.slice(0, 40)),
      document.querySelector("#image").clientWidth,
    ]);
    assert.equal(result[0], w);
    assert.deepEqual(result[1], []);
    assert.ok(result[2] > 200);
    if (w === 390 && process.env.SNAPSHOTS)
      await p.screenshot({ path: "/tmp/phone.jpg", fullPage: true });
  }
  await p.click("#share");
  await p.waitForSelector("#save-png:enabled");
  assert.equal(await p.$eval("#image", (el) => el.width), 1536);
  const link = await p.$eval(".link-line input", (el) => el.value);
  assert.ok(link.startsWith("https://joshuamandel.com/le3d/#v1="));
  assert.ok(await p.$eval("#snapshot", (el) => el.width === el.height * 2));
  await p.click("#close");
  await p.click("#edit");
  await p.click("#remix");
  await p.waitForFunction(() => !document.querySelector("#download").disabled);
  await p.select("#density", "1.35");
  await p.waitForFunction(() => !document.querySelector("#download").disabled);
  await p.click("#heart");
  await p.click("#next");
  await p.click("#saved");
  await p.click("#inside .tile");
  await p.waitForFunction(() => !document.querySelector("#download").disabled);
  assert.equal(await p.$eval("#density", (e) => e.value), "1.35");
  await p.click("#full");
  await p.keyboard.press("x");
  await p.keyboard.press("ArrowUp");
  await p.click("#share-flat");
  await p.waitForSelector("#save-png:enabled");
  assert.equal(await p.$eval("#image", (el) => el.width), 1536);
  assert.ok(await p.$eval("#snapshot", (el) => el.width === el.height));
  await p.click("#close");
  await p.keyboard.press("Escape");
  await p.click("#index");
  await p.click("#inside .plate:nth-child(7) button:nth-child(6)");
  await p.waitForFunction(() => !document.querySelector("#download").disabled);
  for (let i = 0; i < 3; i++) {
    await p.click("#styles button:nth-child(" + (i + 1) + ")");
    await p.click("#modes button:nth-child(" + (i + 1) + ")");
    if (process.env.SNAPSHOTS)
      await p.screenshot({ path: "/tmp/view" + i + ".jpg", quality: 92 });
  }
  await p.click("#modes button:first-child");
  await p.click("#cut");
  await p.click("#play");
  await Bun.sleep(350);
  await p.click("#play");
  await p.click("#download");
  assert.equal(await p.$$eval("#inside button", (els) => els.length), 3);
  console.log("errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await b.close();
}
