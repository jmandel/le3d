import { renderSection } from "./fine";
import { parseView, shareView } from "./share";
import { atlas } from "./atlas";
import { works, design, volume, N, section, rgb, palettes, pad } from "./forms";
import { studio, fallback } from "./scene";
import { RGB_SIZE } from "./rgb-volume";
const $ = (id) => document.getElementById(id),
  all = (s) => [...document.querySelectorAll(s)];
const paths = {
  share: "M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  star: "M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z",
  down: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  mix: "M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3",
  tune: "M2 7h6m4 0h10M2 17h10m4 0h6M8 4h4v6H8zM12 14h4v6h-4z",
  rotate: "M19 8a8 8 0 1 0 1 8M20 3v6h-6",
  home: "M4 10V4m0 6h6M4 10a8 8 0 1 1 1 7",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  expand: "M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6",
  play: "M6 4v16l13-8Z",
  pause: "M8 5v14m8 0V5",
  prev: "M20 12H4m6-7-7 7 7 7",
  next: "M4 12h16m-6-7 7 7-7 7",
  close: "M5 5l14 14M5 19 19 5",
  info: "M12 11v6m0-10v.5M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0",
};
const icon = (i) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  paths[i] +
  '"/></svg>';
all("[data-icon]").forEach((b) => {
  if (b.textContent) b.setAttribute("aria-label", b.textContent);
  b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon));
});
const { thumbs, plates } = EMBEDDED_GALLERY;
const view = $("cube").getContext("webgl2", {
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
})
  ? studio($("cube"))
  : fallback($("cube"));
const defaults = { yaw: -0.91, tilt: 0.55, zoom: 1 };
const s = {
  ...defaults,
  id: 0,
  style: 0,
  axis: 2,
  mode: 0,
  depth: 100,
  cut: false,
  show: true,
  spin: false,
  play: false,
};
let data,
  model,
  marks = [],
  animating = false,
  last = 0,
  timer,
  loading = false;
try {
  marks = JSON.parse(localStorage.getItem("sections:v1")) || [];
} catch {}
const pressed = (e, v) => e.setAttribute("aria-pressed", !!v);
const browserSave = () => {
  try {
    localStorage.setItem("sections:v1", JSON.stringify(marks));
  } catch {
    notice("Saved for this session only");
  }
};
const key = (o) => [o.id, o.seed, o.pal, o.density].join("-");
const isSaved = () => marks.findIndex((m) => key(m) === key(s));
function notice(msg) {
  clearTimeout(timer);
  $("toast").textContent = msg;
  $("toast").hidden = false;
  timer = setTimeout(() => ($("toast").hidden = true), 2400);
}
function sync() {
  const [name, rule] = works[s.id];
  $("name").textContent = name;
  $("rule").textContent = rule;
  $("number").textContent =
    "Study " + pad(s.id + 1) + " / " + works.length + "   ·   Seed " + s.seed;
  $("seed").value = s.seed;
  $("density").value = s.density;
  $("count").textContent = marks.length || "";
  pressed($("heart"), isSaved() >= 0);
  $("heart").title = isSaved() >= 0 ? "Remove from saved" : "Save variation";
  $("heart").setAttribute("aria-label", $("heart").title);
  for (let [id, k] of [
    ["styles", "style"],
    ["axes", "axis"],
    ["modes", "mode"],
    ["strip", "id"],
    ["swatches", "pal"],
  ])
    all("#" + id + " button").forEach((b, i) => pressed(b, i === s[k]));
  for (let id of ["spin", "cut", "plane"])
    pressed($(id), s[id === "plane" ? "show" : id]);
  $("scale").textContent = Math.round(s.zoom * 100) + "%";
  $("play").innerHTML = icon(s.play ? "pause" : "play");
  $("play").title = s.play ? "Pause" : "Play slices";
  $("play").setAttribute("aria-label", $("play").title);
  for (let id of ["depth", "play", "position"]) $(id).hidden = s.mode === 2;
  $("projected").hidden = s.mode !== 2;
  $("plane").disabled = s.mode === 2;
  if (s.mode === 2) {
    pressed($("plane"), false);
    pressed($("cut"), false);
  }
  $("cut").disabled = s.mode === 2;
}
function draw() {
  if (data)
    view.draw({
      ...s,
      show: s.show && s.mode !== 2,
      cut: s.cut && s.mode !== 2,
    });
}
// Keep a native raster for immediate scrubbing and DICOM comparisons.
// A worker replaces it with a supersampled drawing when the controls settle.
const native = document.createElement("canvas");
native.width = native.height = N;
let detailJob,
  detailTimer,
  sectionKey,
  finishDetail,
  ready = Promise.resolve();
const sectionURL = URL.createObjectURL(
  new Blob([SECTION_WORKER], { type: "text/javascript" })
);
function cancelDetail() {
  clearTimeout(detailTimer);
  detailJob?.terminate();
  detailJob = null;
  finishDetail?.();
  sectionKey = null;
}
function refine() {
  const current = [
    s.id,
    s.seed,
    s.density,
    s.pal,
    s.axis,
    s.mode,
    s.depth,
  ].join("/");
  if (current === sectionKey) return;
  cancelDetail();
  sectionKey = current;
  const out = $("image");
  out.width = out.height = N;
  out.getContext("2d").drawImage(native, 0, 0);
  out.setAttribute("aria-busy", "true");
  const state = { ...s };
  ready = new Promise((resolve) => {
    finishDetail = resolve;
  });
  function complete(bytes) {
    if (current !== sectionKey) return;
    const side = Math.sqrt(bytes.length / 4);
    out.width = out.height = side;
    out.getContext("2d").putImageData(new ImageData(bytes, side, side), 0, 0);
    detailJob?.terminate();
    detailJob = null;
    out.removeAttribute("aria-busy");
    finishDetail();
  }
  detailTimer = setTimeout(
    () => {
      try {
        const task = (detailJob = new Worker(sectionURL));
        task.onmessage = (e) => {
          if (task === detailJob) complete(e.data);
        };
        task.onerror = (e) => {
          e.preventDefault();
          if (task === detailJob) complete(renderSection(model, state));
        };
        task.postMessage(state);
      } catch {
        complete(renderSection(model, state));
      }
    },
    s.play ? 125 : 35
  );
}
function flat() {
  if (!data) return;
  let a = "XYZ"[s.axis],
    depth = s.mode === 2 ? 0 : s.depth;
  let labels = section(data, s.axis, depth, [1, 15, N * 2][s.mode]);
  let ctx = native.getContext("2d"),
    im = ctx.createImageData(N, N);
  let colors = [0xffffff, ...rgb(s.pal)];
  for (let i = 0; i < N * N; i++) {
    let c = colors[labels[i]],
      j = i * 4;
    im.data[j] = c >> 16;
    im.data[j + 1] = (c >> 8) & 255;
    im.data[j + 2] = c & 255;
    im.data[j + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  refine();
  $("tag").textContent =
    a +
    "   /   " +
    [
      "1 layer",
      Math.min(N - 1, s.depth + 7) - Math.max(0, s.depth - 7) + 1 + " layers",
      "192 layers",
    ][s.mode];
  $("coords").textContent =
    s.mode === 2 ? "All layers" : a + " = " + ((s.depth + 0.5) / N).toFixed(3);
  $("position").textContent = String(s.depth + 1).padStart(3, "0") + " / " + N;
  $("depth").value = s.depth;
  $("depth").setAttribute("aria-valuetext", String(s.depth + 1) + " of " + N);
}
$("image").width = $("image").height = N;
$("image").title = "Drag vertically or scroll to move through the volume";
$("cube").title = "Drag to rotate · Scroll to zoom";
$("depth").setAttribute("aria-valuetext", String(s.depth + 1));
new ResizeObserver(draw).observe($("cube"));
// A window can move between displays without changing its CSS dimensions.
function watchScale() {
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
    "change",
    () => {
      watchScale();
      draw();
    },
    { once: true }
  );
}
watchScale();
new ResizeObserver(() => {
  $("flat").style.setProperty(
    "--size",
    Math.max(1, $("flat").clientHeight - 48) + "px"
  );
}).observe($("flat"));
function paint() {
  view.model(model, data, s.pal, s.style, s.axis);
  draw();
  flat();
  sync();
}
let job;
const workerSource = EMBEDDED_WORKER;
function build() {
  cancelDetail();
  sync();
  job?.terminate();
  loading = true;
  $("space").setAttribute("aria-busy", "true");
  $("share").disabled =
    $("share-flat").disabled =
    $("download").disabled =
      true;
  const version = { ...s };
  function apply(result) {
    data = result;
    model = design(version.id, version.seed, version.density);
    paint();
    $("space").removeAttribute("aria-busy");
    $("share").disabled =
      $("share-flat").disabled =
      $("download").disabled =
      loading =
        false;
    job?.terminate();
    job = null;
  }
  const compute = () =>
    apply(volume(design(version.id, version.seed, version.density)));
  try {
    const url = URL.createObjectURL(
      new Blob([workerSource], { type: "text/javascript" })
    );
    job = new Worker(url);
    URL.revokeObjectURL(url);
    job.onmessage = (e) => apply(e.data);
    job.onerror = (e) => {
      e.preventDefault();
      compute();
    };
    job.postMessage(version);
  } catch {
    compute();
  }
}
function choose(i, opts = {}) {
  i = (i + works.length) % works.length;
  let [, , seed, pal, axis, depth] = works[i];
  Object.assign(
    s,
    defaults,
    {
      id: i,
      seed,
      pal,
      axis,
      depth,
      density: 1,
      style: 0,
      mode: 1,
      show: true,
      cut: false,
      spin: false,
      play: false,
    },
    opts
  );
  $("dialog").close();
  const tile = $("strip").children[i];
  $("strip").scrollLeft =
    tile.offsetLeft -
    $("strip").offsetLeft -
    ($("strip").clientWidth - tile.offsetWidth) / 2;
  build();
  if (window.scrollY > $("space").getBoundingClientRect().height / 2)
    $("name").scrollIntoView({ block: "start" });
}
function tile(i, entry) {
  const b = document.createElement("button");
  b.className = "tile";
  const img = new Image();
  img.alt = "";
  if (entry?.preview || thumbs[i]) img.src = entry?.preview || thumbs[i];
  const t = document.createElement("b");
  t.textContent = works[i][0] + (entry ? " · " + entry.seed : "");
  const tag = document.createElement("span");
  tag.className = "idx";
  tag.textContent = pad(i + 1);
  b.append(img, tag, t);
  b.onclick = () => choose(i, entry);
  return b;
}
works.forEach((w, i) => $("strip").append(tile(i)));
palettes.forEach(([name, ...colors], i) => {
  let b = document.createElement("button");
  b.title = name;
  b.setAttribute("aria-label", name);
  b.innerHTML = colors
    .map((c) => '<i style="background:#' + c + '"></i>')
    .join("");
  b.onclick = () => {
    s.pal = i;
    if (!loading) paint();
    else sync();
  };
  $("swatches").append(b);
});
function tab(id, prop) {
  all("#" + id + " button").forEach(
    (b, i) =>
      (b.onclick = () => {
        s[prop] = i;
        if (s.mode === 2) s.play = false;
        if ((prop === "style" || (prop === "axis" && s.style)) && !loading)
          paint();
        else {
          sync();
          draw();
          flat();
        }
      })
  );
}
tab("styles", "style");
tab("axes", "axis");
tab("modes", "mode");
let lastSpin;
function animate(t) {
  const elapsed = lastSpin === undefined ? 0 : Math.min(50, t - lastSpin);
  lastSpin =
    s.spin && !loading && !$("dialog").open && !document.hidden ? t : undefined;
  animating = false;
  if (loading || $("dialog").open || document.hidden) {
    last = t;
  } else {
    if (s.spin) s.yaw += 0.00066 * elapsed;
    if (s.play && t - last >= 65) {
      s.depth = (s.depth + 1) % N;
      flat();
      last = t;
    }
    if (s.spin || (s.play && t === last)) draw();
  }
  if (s.spin || s.play) start();
}
function start() {
  if (!animating) {
    animating = true;
    requestAnimationFrame(animate);
  }
}
for (const id of ["spin", "cut", "plane", "play"])
  $(id).onclick = () => {
    let k = id === "plane" ? "show" : id;
    s[k] = !s[k];
    sync();
    draw();
    start();
  };
$("reset").onclick = () => choose(s.id);
$("home").onclick = () => {
  Object.assign(s, defaults, { spin: false });
  sync();
  draw();
};
$("prev").onclick = () => choose(s.id - 1);
$("next").onclick = () => choose(s.id + 1);
$("remix").onclick = () => {
  s.seed = Math.floor(1e6 * Math.random());
  build();
};
$("edit").onclick = () => {
  let el = $("settings");
  el.hidden = !el.hidden;
  pressed($("edit"), !el.hidden);
};
$("seed").onchange = (e) => {
  s.seed = Math.max(0, Math.min(999999, Math.floor(+e.target.value)));
  build();
};
$("density").onchange = (e) => {
  s.density = +e.target.value;
  build();
};
function zoom(dir) {
  s.zoom = Math.max(0.6, Math.min(2.5, s.zoom + dir * 0.1));
  draw();
  sync();
}
$("minus").onclick = () => zoom(-1);
$("plus").onclick = () => zoom(1);
function depth(d) {
  if (s.mode === 2) s.mode = 0;
  s.play = false;
  s.depth = Math.max(0, Math.min(N - 1, Math.round(d)));
  sync();
  draw();
  flat();
}
$("depth").oninput = (e) => depth(+e.target.value);
$("full").onclick = () => {
  let v = document.body.classList.toggle("large");
  $("full").innerHTML = icon(v ? "close" : "expand");
  $("full").setAttribute(
    "aria-label",
    v ? "Close enlarged view" : "Enlarge 2D view"
  );
  $("full").title = $("full").getAttribute("aria-label");
  document
    .querySelectorAll("header,.intro,#settings,.volume,#strip,#stripbar,footer")
    .forEach((e) => (e.inert = v));
};
for (let id of ["cube", "image"]) {
  let el = $(id),
    drag;
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, s.yaw, s.tilt, s.depth];
    if (id === "cube") {
      s.spin = false;
      lastSpin = undefined;
    }
    sync();
  };
  el.onpointermove = (e) => {
    if (!drag) return;
    if (id === "image") depth(drag[4] + (e.clientY - drag[1]) * 0.5);
    else {
      s.yaw = drag[2] - (e.clientX - drag[0]) * 0.009;
      s.tilt = Math.max(
        -1.54,
        Math.min(1.54, drag[3] + (e.clientY - drag[1]) * 0.009)
      );
      draw();
    }
  };
  el.onlostpointercapture = () => (drag = null);
  el.onwheel = (e) => {
    e.preventDefault();
    id === "image"
      ? depth(s.depth + Math.sign(e.deltaY))
      : zoom(-Math.sign(e.deltaY));
  };
}
document.addEventListener("keydown", (e) => {
  if (
    $("dialog").open ||
    ["INPUT", "SELECT"].includes(e.target.tagName) ||
    e.metaKey ||
    e.ctrlKey
  )
    return;
  if (e.key === "Escape" && document.body.classList.contains("large"))
    $("full").click();
  let a = "xyz".indexOf(e.key.toLowerCase());
  if (a >= 0) $("axes").children[a].click();
  if (e.key.startsWith("Arrow")) {
    e.preventDefault();
    const d = ["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1;
    if (e.target === $("cube")) {
      s.yaw += 0.1 * d;
      draw();
    } else depth(s.depth + d);
  }
});
$("heart").onclick = () => {
  if (loading) return;
  let i = isSaved();
  if (i >= 0) {
    marks.splice(i, 1);
    notice("Removed from saved");
  } else {
    let thumb = document.createElement("canvas");
    thumb.width = thumb.height = 220;
    thumb.getContext("2d").drawImage($("cube"), 0, 0, 220, 220);
    marks.unshift({
      ...s,
      play: false,
      spin: false,
      preview: thumb.toDataURL("image/webp", 0.8),
    });
    notice("Variation saved");
  }
  browserSave();
  sync();
};
function popup(title, body = "", grid = false) {
  $("dialogTitle").textContent = title;
  $("inside").className = grid ? "gallery" : "";
  $("inside").innerHTML = body;
  $("dialog").showModal();
}
$("close").onclick = () => $("dialog").close();
$("index").onclick = () => {
  popup("Study index");
  atlas($("inside"), thumbs, plates, choose);
};
$("saved").onclick = () => {
  popup(
    "Saved variations",
    marks.length
      ? ""
      : "<p>Use the star beside a study to save its seed, palette, camera and section in this browser.</p>",
    !!marks.length
  );
  marks.forEach((m) => $("inside").append(tile(m.id, m)));
};
$("help").onclick = () =>
  popup(
    "How to explore",
    "<p>Choose Solid for the original geometry, Contours for outlines sampled every seven layers, or Points for a lattice sampled every four voxels. All three views share one volume and the same 2D sections.</p><p>Start with a drawing rule. Adjust its seed, density or palette to make a variation. The star saves the current view on this device.</p><p>Drag the cube to turn it. The blue plane marks the current depth. Cut away removes everything above that coordinate. Use the wheel over the cube to zoom.</p><p>The flat view looks from the positive end of X, Y or Z. Slice shows one layer. Slab looks through up to 15 layers around it. Projection looks through all 192. Each ray stops at the first colored voxel.</p><p>Drag vertically or scroll over the flat view to move through the volume. The arrow keys step by one layer. X, Y and Z switch axes. Escape closes the enlarged view.</p>"
  );
function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
$("download").onclick = () => {
  popup(
    "Export · " + works[s.id][0],
    "<p>Seed " +
      s.seed +
      " · " +
      palettes[s.pal][0] +
      " · " +
      N +
      "³ voxels</p>"
  );
  const filename =
    works[s.id][0].replaceAll(" ", "-") + "-" + s.seed + "-" + "XYZ"[s.axis];
  const add = (title, f) => {
    let b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => {
      f();
      $("dialog").close();
    };
    $("inside").append(b);
  };
  add("3D drawing · PNG", () => {
    view.refine?.();
    $("cube").toBlob((b) => save(b, filename + "-cube.png"));
  });
  const png = document.createElement("button");
  png.textContent = "Current flat view · PNG";
  png.onclick = async () => {
    png.disabled = true;
    png.textContent = "Preparing PNG…";
    await ready;
    if (!png.isConnected || !$("dialog").open) return;
    $("image").toBlob((b) => save(b, filename + "-section.png"));
    $("dialog").close();
  };
  $("inside").append(png);
  const zip = document.createElement("button");
  zip.textContent =
    "All " + RGB_SIZE + " slices along " + "XYZ"[s.axis] + " · DICOM ZIP";
  zip.onclick = () => {
    const url = URL.createObjectURL(
      new Blob([EXPORT_WORKER], { type: "text/javascript" })
    );
    const worker = new Worker(url);
    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
      $("dialog").removeEventListener("close", cleanup);
    };
    $("dialog").addEventListener("close", cleanup);
    zip.disabled = true;
    zip.textContent = "Sampling " + RGB_SIZE + " slices… Close to cancel";
    worker.onmessage = ({ data }) => {
      save(new Blob([data], { type: "application/zip" }), filename + ".zip");
      $("dialog").close();
    };
    worker.onerror = () => {
      cleanup();
      zip.textContent = "DICOM export failed · Retry";
      zip.disabled = false;
    };
    worker.postMessage(s);
  };
  $("inside").append(zip);
  $("inside").insertAdjacentHTML(
    "beforeend",
    "<p>Synthetic art only. DICOM exports contain single-frame RGB Secondary Capture images of the full volume, independent of slab thickness, camera angle and clipping.</p>"
  );
  if (location.protocol === "https:") {
    $("inside").insertAdjacentHTML(
      "beforeend",
      '<p><a href="./exports/Section-Studies-DICOM.zip" download>RGB sample collection</a> · <a href="./dicom.html">XR, MR and CT viewer →</a> · <a href="./exports/Section-Studies.zip" download>Offline studio and source</a></p>'
    );
  }
};
$("share").onclick = $("share-flat").onclick = async () => {
  if ($("image").hasAttribute("aria-busy")) {
    popup("Share · " + works[s.id][0], "<p>Preparing image…</p>");
    const pending = ready;
    await pending;
    if (pending !== ready || !$("dialog").open) return;
    $("dialog").close();
  }
  view.refine?.();
  shareView(s, popup, save);
};
function openLocation() {
  const { id = 0, large = false, ...settings } = parseView(location.hash) ?? {};
  choose(id, settings);
  if (large !== document.body.classList.contains("large")) $("full").click();
  if (location.hash === "#atlas") $("index").click();
}
openLocation();
window.addEventListener("hashchange", openLocation);
if (new URLSearchParams(location.search).has("render")) {
  window.nativeSection = native;
  window.sectionReady = () => ready;
  window.renderStudy = async (id, opts = {}) => {
    choose(id, opts);
    while (loading) await new Promise((r) => setTimeout(r, 25));
    await ready;
    view.refine?.();
    return $("cube").toDataURL();
  };
}
