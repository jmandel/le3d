import { readFileSync as read, writeFileSync, existsSync } from "node:fs";
const text = (f) => read(f, "utf8");
async function bundle(file, define = {}) {
  let b = await Bun.build({
    entrypoints: [file],
    define,
    target: "browser",
    minify: true,
    format: "iife",
  });
  if (!b.success) throw b.logs;
  return b.outputs[0].text();
}
const worker = await bundle("worker.js");
const js = await bundle("app.js", {
  EMBEDDED_GALLERY: existsSync("plates.json")
    ? text("plates.json")
    : '{"thumbs":[],"plates":[]}',
  EMBEDDED_WORKER: JSON.stringify(worker),
  SECTION_WORKER: JSON.stringify(await bundle("fine-worker.js")),
  EXPORT_WORKER: JSON.stringify(await bundle("export-worker.js")),
});
const license = ["three", "fflate"]
  .map((pkg) => text("node_modules/" + pkg + "/LICENSE"))
  .join("\n");
writeFileSync(
  "index.html",
  text("page.html")
    .replace("/*STYLE*/", () => text("style.css"))
    .replace("/*JS*/", () => js.replaceAll("</script", "<\\/script"))
    .replace("</body>", () => "<!--\n" + license + "\n--></body>")
);
const template = text("page.html");
const viewer = await bundle("reader.js", {
  CATALOG: JSON.stringify({
    ...JSON.parse(text("editions.json")),
    RGB: JSON.parse(text("colors.json")),
  }),
  SCAN_WORKER: JSON.stringify(await bundle("scan-worker.js")),
});
writeFileSync(
  "dicom.html",
  text("reader.html")
    .replace("ICON", () => template.match(/<link rel="icon".*?>/)[0])
    .replace("LOGO", () => template.match(/<svg .*?<\/svg>/)[0])
    .replace("/*STYLE*/", () => text("reader.css"))
    .replace("/*JS*/", () => viewer.replaceAll("</script", "<\\/script"))
    .replace(
      "</body>",
      () =>
        "<!--\n" +
        text("node_modules/dicom-parser/LICENSE") +
        "\n" +
        text("node_modules/fflate/LICENSE") +
        "\n--></body>"
    )
);
