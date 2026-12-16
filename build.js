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
