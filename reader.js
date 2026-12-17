import { decode, raster } from "./decode";
import { zipSync, unzipSync } from "fflate";
import { colorSlice } from "./decode";
import { works, palettes } from "./forms";
import { ct, materials, mrSignals, specs, gray } from "./imaging";
const library = CATALOG,
  $ = (id) => document.getElementById(id);
const modalities = Object.keys(library);
const descriptions = {
  RGB: "8 full-color cubes · Choose X, Y or Z to cut through the original artwork. Each file holds all 320 layers.",
  XR: "12 XR studies · Three angles per cube. Overlapping forms accumulate brightness.",
  MR: "12 MR studies · Switch between T1 and T2 at the same position in a 64-slice stack.",
  CT: "12 CT studies · Scroll through 96 density slices or narrow the window to see subtle changes.",
};
let study = [],
  series = 0,
  index = 0,
  frame,
  worker,
  playing,
  title = "",
  dx = 0,
  dy = 0,
  drag,
  local = false,
  mod,
  active;
const canvas = $("display"),
  context = canvas.getContext("2d");
const press = (b, state) => b.setAttribute("aria-pressed", String(state));
const frames = () => study[series].frames;
let cube;
const lengthOfSeries = () => (cube ? cube.count : frames().length);
const stop = () => {
  clearInterval(playing);
  playing = null;
  $("play").textContent = "▶";
  $("play").setAttribute("aria-label", "Play series");
};
function busy(text) {
  stop();
  worker?.terminate();
  worker = null;
  $("state").hidden = !text;
  $("state").textContent = text;
  for (let id of [
    "play",
    "position",
    "tags",
    "save",
    "width",
    "center",
    "zoom",
    "reset",
    "invert",
  ])
    $(id).disabled = !!text;
  if (text) {
    cube = null;
    frame = null;
    study = [];
    canvas.width = 1;
    $("series").replaceChildren();
    for (let id of [
      "topLeft",
      "topRight",
      "bottomLeft",
      "bottomRight",
      "number",
      "w",
      "c",
      "z",
    ])
      $(id).textContent = "";
  }
}
function offset() {
  const zoom = +$("zoom").value / 100;
  dx = Math.max(-1, Math.min(1, dx));
  dy = Math.max(-1, Math.min(1, dy));
  canvas.style.transform =
    "translate(" +
    dx * (zoom - 1) * 50 +
    "%," +
    dy * (zoom - 1) * 50 +
    "%) scale(" +
    zoom +
    ")";
  $("z").textContent = Math.round(zoom * 100) + "%";
}
function paint() {
  if (!frame) return;
  const width = +$("width").value,
    center = +$("center").value;
  const rgba = raster(
    frame,
    width,
    center,
    $("invert").getAttribute("aria-pressed") === "true"
  );
  context.putImageData(new ImageData(rgba, frame.cols, frame.rows), 0, 0);
  $("w").textContent = frame.rgb ? "—" : width;
  $("c").textContent = frame.rgb ? "—" : center;
  $("bottomRight").textContent = frame.rgb
    ? "RGB"
    : "W " + width + "  L " + center;
  offset();
}
function reset() {
  if (!frame) return;
  $("width").max = Math.max(6000, 2 * frame.width || 0);
  $("center").min = Math.min(-1200, frame.center - frame.width || 0);
  $("center").max = Math.max(4095, frame.center + frame.width || 0);
  $("width").value = frame.width || 256;
  $("center").value = frame.center ?? 128;
  $("width").disabled = $("center").disabled = frame.rgb;
  $("zoom").value = 100;
  dx = dy = 0;
  press($("invert"), false);
  paint();
}
function display(n, fresh = false) {
  if (!study.length) return;
  index = Math.min(lengthOfSeries() - 1, Math.max(0, n));
  frame = cube ? colorSlice(cube, series, index) : decode(frames()[index]);
  $("sliders").classList.toggle("rgb", frame.rgb);
  $("screen").classList.toggle("rgb", frame.rgb);
  canvas.width = frame.cols;
  canvas.height = frame.rows;
  $("position").max = lengthOfSeries() - 1;
  $("position").value = index;
  $("number").textContent = index + 1 + " / " + lengthOfSeries();
  $("topLeft").textContent =
    (local ? "Local" : "Synthetic") +
    " · " +
    frame.str("00080060") +
    "\n" +
    study[series].label;
  $("topRight").textContent = frame.cols + " × " + frame.rows;
  $("bottomLeft").textContent = cube
    ? "XYZ"[series] + " plane"
    : local
    ? ""
    : mod === "XR"
    ? active.turn + [0, 37, 90][index] + "°"
    : (active.tilt ? "Tilted · " : "") +
      "XYZ"[active.axis] +
      " · " +
      frame.str("00180050") +
      " mm";
  $("play").disabled = $("position").disabled = lengthOfSeries() === 1;
  if (fresh)
    $("hint").textContent = frame.rgb
      ? "Drag vertically to browse · Zoom in to pan"
      : matchMedia("(pointer:coarse)").matches
      ? "Swipe vertically to browse · Zoom in to pan"
      : "Scroll to browse · Drag to adjust contrast · Shift-drag to pan";
  if (fresh) reset();
  else paint();
}
function pickSeries(i, first = false) {
  stop();
  series = i;
  for (const [j, b] of [...$("series").children].entries()) press(b, i === j);
  display(
    first
      ? local
        ? cube
          ? Math.floor(cube.count / 2)
          : 0
        : cube
        ? Math.floor(((active.depth + 0.5) * cube.count) / 192)
        : active.depth
      : index,
    true
  );
}
function ready(items) {
  busy("");
  $("series").replaceChildren();
  const source = decode(items[0].frames[0]);
  cube = source.count > 1 ? source : null;
  study = cube
    ? ["X", "Y", "Z"].map((label) => ({ label, frames: items[0].frames }))
    : items;
  for (const [j, s] of study.entries()) {
    const b = document.createElement("button");
    b.textContent = s.label;
    b.onclick = () => pickSeries(j);
    $("series").append(b);
  }
  pickSeries(local ? (cube ? 2 : 0) : active.series, true);
}
const featured = { CT: [4, 6, 5, 2], MR: [1, 0, 6, 2] };
function load(m, i) {
  $("materials").hidden = !featured[m];
  mod = m;
  active = library[m][i];
  local = false;
  busy("Generating study…");
  title = m + "-" + String(i + 1).padStart(2, "0");
  $("title").textContent = active.name;
  $("kicker").textContent = title + "  /  Seed " + active.seed;
  $("description").textContent = descriptions[m];
  for (const [j, b] of [...$("tabs").children].entries())
    press(b, modalities[j] === mod);
  const list = $("list");
  if (list.dataset.m !== m) {
    list.replaceChildren();
    list.dataset.m = m;
    const first = featured[m] || [];
    const order = [
      ...first,
      ...library[m].map((_, j) => j).filter((j) => !first.includes(j)),
    ];
    for (const j of order) {
      const item = library[m][j];
      const b = document.createElement("button"),
        img = new Image(),
        name = document.createElement("span");
      img.src = item.thumb;
      img.alt = "";
      name.textContent = item.name;
      b.append(img, name);
      b.onclick = () => load(m, j);
      b.dataset.index = j;
      list.append(b);
    }
  }
  for (const b of list.children) press(b, +b.dataset.index === i);
  const target = list.querySelector('[aria-pressed="true"]');
  if (target === list.firstChild) {
    list.scrollTop = list.scrollLeft = 0;
  } else {
    const rect = target.getBoundingClientRect(),
      box = list.getBoundingClientRect();
    if (rect.top < box.top || rect.bottom > box.bottom)
      list.scrollTop += rect.top - box.top;
    if (rect.left < box.left || rect.right > box.right)
      list.scrollLeft += rect.left - box.left;
  }
  history.replaceState(null, "", "#" + title);
  const url = URL.createObjectURL(
    new Blob([SCAN_WORKER], { type: "text/javascript" })
  );
  const task = new Worker(url);
  worker = task;
  URL.revokeObjectURL(url);
  task.onmessage = ({ data }) => {
    if (task !== worker) return;
    if (data.error) busy(data.error);
    else ready(data.studies);
  };
  task.onerror = () =>
    busy("Could not generate this study. Select another to retry.");
  task.postMessage(active);
}
function route() {
  const [, m, n] =
    location.hash.match(/^#(XR|MR|CT|RGB)-(0[1-9]|1[0-2])$/) || [];
  load(m || "XR", library[m]?.[Number(n) - 1] ? Number(n) - 1 : 0);
}
window.onhashchange = route;
for (const [i, b] of [...$("tabs").children].entries())
  b.onclick = () => load(modalities[i], featured[modalities[i]]?.[0] ?? 0);
$("position").oninput = (e) => {
  stop();
  display(+e.target.value);
};
$("play").onclick = () => {
  if (playing) return stop();
  $("play").textContent = "Ⅱ";
  $("play").setAttribute("aria-label", "Pause");
  playing = setInterval(
    () => display((index + 1) % lengthOfSeries()),
    lengthOfSeries() <= 3 ? 850 : 100
  );
};
$("invert").onclick = () => {
  press($("invert"), $("invert").getAttribute("aria-pressed") !== "true");
  paint();
};
$("reset").onclick = reset;
$("zoom").oninput = offset;
$("width").oninput = $("center").oninput = paint;
$("screen").onwheel = (e) => {
  if (frame) {
    e.preventDefault();
    stop();
    display(index + Math.sign(e.deltaY));
  }
};
$("screen").onpointerdown = (e) => {
  if (!frame) return;
  $("screen").setPointerCapture(e.pointerId);
  drag = {
    x: e.clientX,
    y: e.clientY,
    dx,
    dy,
    width: +$("width").value,
    level: +$("center").value,
    pan:
      e.shiftKey ||
      (frame.rgb && +$("zoom").value > 100) ||
      (e.pointerType === "touch" && +$("zoom").value > 100),
    index,
  };
};
$("screen").onlostpointercapture = () => (drag = null);
$("screen").onpointermove = (e) => {
  if (!frame || !drag) return;
  const x = e.clientX - drag.x,
    y = e.clientY - drag.y;
  if (drag.pan) {
    dx = drag.dx + x / 190;
    dy = drag.dy + y / 190;
    offset();
  } else if (frame.rgb || e.pointerType === "touch") {
    stop();
    display(drag.index + Math.round(y / 6));
  } else {
    $("width").value = drag.width + x * 9;
    $("center").value = drag.level - y * 7;
    paint();
  }
};
$("expand").onclick = () => {
  const big = document.body.classList.toggle("big");
  $("expand").textContent = big ? "×" : "⛶";
  $("expand").title = big ? "Close enlarged view" : "Enlarge viewer";
  $("expand").setAttribute("aria-label", $("expand").title);
  for (const el of document.querySelectorAll("aside,header,footer"))
    el.inert = big;
};
const dialog = document.querySelector("dialog");
function popup(heading) {
  stop();
  $("heading").textContent = heading;
  $("body").replaceChildren();
  dialog.showModal();
}
$("close").onclick = () => dialog.close();
document.onkeydown = (e) => {
  if (dialog.open) return;
  if (e.key === "Escape" && document.body.classList.contains("big"))
    $("expand").click();
  if (!frame || e.target.tagName === "INPUT") return;
  if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    stop();
    display(index + (["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1));
  }
};
$("tags").onclick = () => {
  popup("DICOM tags");
  const dl = document.createElement("dl");
  for (let [id, name] of Object.entries({
    "00020010": "Transfer syntax UID",
    "00080016": "SOP class UID",
    "00080018": "SOP instance UID",
    "00080060": "Modality",
    "00280008": "Number of frames",
    "00081030": "Study description",
    "0008103e": "Series description",
    "00082111": "Derivation",
    "00180050": "Slice thickness",
    "00180080": "Repetition time",
    "00180081": "Echo time",
    "0020000d": "Study instance UID",
    "0020000e": "Series instance UID",
    "00200013": "Instance number",
    "00200032": "Image position",
    "00200037": "Image orientation",
    "00280004": "Photometric interpretation",
    "00280030": "Pixel spacing",
    "00280101": "Bits stored",
    "00281050": "Window center",
    "00281051": "Window width",
    "00281052": "Rescale intercept",
    "00281053": "Rescale slope",
  })) {
    const v = id === "00280101" ? frame.stored : frame.str(id);
    if (!v) continue;
    let dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = name + " · " + id.slice(0, 4) + "," + id.slice(4);
    dd.textContent = v;
    dl.append(dt, dd);
  }
  $("body").append(dl);
};
function download(bytes, file) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([bytes], {
      type: file.endsWith(".zip") ? "application/zip" : "application/dicom",
    })
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$("save").onclick = () => {
  popup("Download DICOM");
  const add = (name, fn) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => {
      fn();
      dialog.close();
    };
    $("body").append(b);
  };
  if (cube) {
    add("Full RGB volume · " + cube.count + " frames · .dcm", () =>
      download(frames()[0], title + ".dcm")
    );
    add("Compressed volume · ZIP", () =>
      download(zipSync({ [title + ".dcm"]: frames()[0] }), title + ".zip")
    );
    if (!local) {
      const link = document.createElement("a");
      link.href = "./exports/Color-Cubes.zip";
      link.download = "Color-Cubes.zip";
      link.textContent = "Download all eight cubes · ZIP ↧";
      $("body").append(link);
    }
    const note = document.createElement("p");
    note.textContent =
      "One Multi-frame True Color Secondary Capture file contains the whole cube. Frames run along Z. This viewer reconstructs X and Y. For the full collection, unzip first and open one cube at a time.";
    $("body").append(note);
    return;
  }
  add("Current image · .dcm", () =>
    download(
      frames()[index],
      title + "-S" + (series + 1) + "-" + (index + 1) + ".dcm"
    )
  );
  const zip = (items) => {
    let files = {};
    items.forEach((s) =>
      s.frames.forEach(
        (bytes, i) =>
          (files[
            "Series-" +
              (study.indexOf(s) + 1) +
              "/" +
              String(i + 1).padStart(4, "0") +
              ".dcm"
          ] = bytes)
      )
    );
    download(
      zipSync(files, { level: 2 }),
      title + (items.length === 1 ? "-S" + (series + 1) : "") + ".zip"
    );
  };
  if (study.length > 1)
    add("Current series · " + lengthOfSeries() + " files", () =>
      zip([study[series]])
    );
  add(
    "Whole study · " +
      study.reduce((n, g) => n + g.frames.length, 0) +
      " files · ZIP",
    () => zip(study)
  );
  const note = document.createElement("p");
  note.textContent =
    "Downloads preserve original pixel values and metadata. Window, level, zoom and inversion only change this display.";
  $("body").append(note);
};
// Show the palette of this artwork and the same signal model used for its pixels.
$("materials").onclick = () => {
  popup("From color to signal");
  const pal = palettes[works[active.id][3]];
  const [a, b] = specs("MR", active),
    t1 = mrSignals(a),
    t2 = mrSignals(b);
  const text = document.createElement("p");
  text.textContent =
    active.name +
    " uses the " +
    pal[0] +
    " palette. Each ink slot represents one fictional material. Changing the ink’s hue leaves its scan values unchanged.";
  const grid = document.createElement("table");
  grid.className = "materials";
  grid.innerHTML =
    "<thead><tr><th>Ink</th><th>CT · HU</th><th>T1</th><th>T2</th></tr></thead>";
  const rows = document.createElement("tbody");
  const swatch = (color) => '<i style="background:' + color + '"></i>';
  const cell = (n, level, width) => {
    const v = gray(n, width, level);
    return (
      "<td>" +
      swatch("rgb(" + v + "," + v + "," + v + ")") +
      Math.round(n) +
      "</td>"
    );
  };
  for (let i = 1; i <= 5; i++) {
    const row = document.createElement("tr");
    row.innerHTML =
      "<th>" +
      swatch("#" + pal[i]) +
      i +
      "</th>" +
      cell(ct[i], 115, 2250) +
      cell(t1[i], a.level, a.window) +
      cell(t2[i], b.level, b.window);
    rows.append(row);
  }
  grid.append(rows);
  const note = document.createElement("p");
  note.textContent =
    "CT uses simulated Hounsfield units. T1 and T2 show relative MR signal for the same five materials. Swatches use the default windows. Empty space starts at −1000 HU and zero MR signal.";
  const details = document.createElement("details");
  details.innerHTML =
    "<summary>How the values are calculated</summary><p>MR signal = 3850 × proton density × (1 − exp(−TR/T1)) × exp(−TE/T2). TR and TE are " +
    a.tr +
    " and " +
    a.te +
    " ms for T1 weighting, " +
    b.tr +
    " and " +
    b.te +
    ' ms for T2 weighting.</p><table class="materials"><tr><th>Ink</th><th>Density</th><th>T1 ms</th><th>T2 ms</th></tr>' +
    materials
      .slice(1)
      .map(
        ([d, x, y], i) =>
          "<tr><th>" +
          swatch("#" + pal[i + 1]) +
          (i + 1) +
          "</th><td>" +
          d +
          "</td><td>" +
          x +
          "</td><td>" +
          y +
          "</td></tr>"
      )
      .join("") +
    "</table><p>Each slice averages four layers for CT or six for MR. Texture, blur and noise vary the final pixels. MR also simulates uneven coil sensitivity.</p>";
  $("body").append(text, grid, note, details);
};

$("guide").onclick = () => {
  popup("Inside the images");
  $("body").innerHTML =
    "<p>Each study starts with a procedural cube from Section Studies. The five ink colors represent imaginary materials. These are synthetic artworks for testing, with no patient data or scanner measurements.</p><p><b>RGB</b> preserves the original palette. The viewer reslices one multi-frame True Color Secondary Capture object along three axes.</p><p><b>XR</b> adds up material along rays at three angles. Thicker paths appear brighter. These files use the computed radiography (CR) image format.</p><p><b>MR</b> assigns each material a proton density and relaxation times. The two spin-echo signal models emphasize different materials at the same positions.</p><p><b>CT</b> averages simulated density through 2 mm layers. Use the window to isolate a range of values.</p><p>The viewer decodes the same DICOM bytes it downloads. Open files accepts uncompressed little-endian single-frame grayscale and interleaved RGB DICOM, as well as the RGB cubes and ZIPs from this site. Files stay in this tab. Use synthetic files only.</p>";
};
$("open").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!files.length) return;
  const groups = new Map();
  let used = 0;
  function take(n) {
    used += n;
    if (used > 165000000)
      throw Error("Open up to 165 MB of uncompressed images at once.");
  }
  let hasVolume = false;
  function add(bytes) {
    const f = decode(bytes);
    if (hasVolume || (f.count > 1 && groups.size))
      throw Error("Open one RGB volume at a time.");
    hasVolume = f.count > 1;
    const key = f.str("0020000e") || "Series";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ bytes, n: +f.str("00200013") });
  }
  try {
    for (const f of files) {
      if (f.size > 165000000) throw Error("Choose a file smaller than 165 MB.");
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (bytes[0] === 80 && bytes[1] === 75) {
        const entries = unzipSync(bytes, {
          filter: (file) => {
            if (!/\.dcm$/i.test(file.name)) return false;
            take(file.originalSize);
            return true;
          },
        });
        for (let v of Object.values(entries)) add(v);
      } else {
        take(f.size);
        add(bytes);
      }
    }
    if (!groups.size) throw Error("No .dcm files found in this ZIP.");
    const items = [...groups.values()].map((items, i) => ({
      label:
        decode(items[0].bytes)
          .str("0008103e")
          .match(/ (T1|T2) /)?.[1] || "Series " + (i + 1),
      frames: items.sort((a, b) => a.n - b.n).map((f) => f.bytes),
    }));
    $("description").textContent =
      "Files opened locally. Choose a thumbnail to return to the collection.";
    history.replaceState(null, "", "#");
    $("materials").hidden = true;
    local = true;
    title = "Local";
    $("kicker").textContent = "Local files";
    $("title").textContent = "Imported study";
    for (let b of document.querySelectorAll("#list button,#tabs button"))
      press(b, false);
    ready(items);
  } catch (err) {
    popup("Unable to open files");
    $("body").textContent =
      err.message || "Choose uncompressed little-endian DICOM files.";
  }
};
if (matchMedia("(pointer:coarse)").matches)
  $("hint").textContent = "Swipe vertically to browse · Zoom in to pan";
route();
