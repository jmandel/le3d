const paths = new Set([
  "/index.html",
  "/dicom.html",
  "/exports/Color-Cubes.zip",
  "/exports/Atlas.png",
  "/exports/Studio.png",
  "/exports/Section-Studies-DICOM.zip",
  "/exports/Interference-Y-100.dcm",
  "/exports/Section-Studies.zip",
]);
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 4317,
  fetch(request) {
    let path = new URL(request.url).pathname;
    if (path === "/") path = "/index.html";
    if (!paths.has(path)) return new Response("Not found", { status: 404 });
    const file = Bun.file(import.meta.dir + path);
    return new Response(file, { headers: { "Cache-Control": "no-cache" } });
  },
});
console.log(server.url.href);
