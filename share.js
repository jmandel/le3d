import { works, palettes, N } from "./forms";

// Versioned and self-contained. Preserve the exact camera floats, including zoom.
export function viewHash(s, large) {
  return (
    "#v1=" +
    [
      s.id,
      s.seed,
      s.density,
      s.pal,
      s.style,
      s.axis,
      s.mode,
      s.depth,
      +s.show,
      +s.cut,
      s.yaw,
      s.tilt,
      s.zoom,
      +large,
    ].join(",")
  );
}
export function parseView(hash) {
  if (!hash.startsWith("#v1=") || hash.length > 256) return;
  const fields = hash.slice(4).split(",");
  if (
    fields.length !== 14 ||
    fields.some((f) => !f || !Number.isFinite(Number(f)))
  )
    return;
  const [
    id,
    seed,
    density,
    pal,
    style,
    axis,
    mode,
    depth,
    show,
    cut,
    yaw,
    tilt,
    zoom,
    large,
  ] = fields.map(Number);
  const index = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (
    !index(id, works.length) ||
    !index(seed, 1e6) ||
    ![0.7, 1, 1.35].includes(density) ||
    !index(pal, palettes.length) ||
    ![style, axis, mode].every((v) => index(v, 3)) ||
    !index(depth, N) ||
    ![show, cut, large].every((v) => index(v, 2)) ||
    Math.abs(yaw) > 1e9 ||
    Math.abs(tilt) > 1.54 ||
    zoom < 0.6 ||
    zoom > 2.5
  )
    return;
  return {
    id,
    seed,
    density,
    pal,
    style,
    axis,
    mode,
    depth,
    show: !!show,
    cut: !!cut,
    yaw,
    tilt,
    zoom,
    large: !!large,
  };
}

export function shareView(s, popup, save) {
  const large = document.body.classList.contains("large");
  const base =
    location.protocol === "file:"
      ? "https://joshuamandel.com/le3d/"
      : location.origin + location.pathname;
  const url = base + viewHash(s, large);
  const title = works[s.id][0],
    name = title.replaceAll(" ", "-") + "-" + s.seed + ".png";
  popup(
    "Share · " + title,
    `
    <canvas id="snapshot" aria-label="Preview of the shared image"></canvas>
    <div class="link-line"><input aria-label="Link to this view" readonly><button class="dark">Copy link</button></div>
    <div class="image-actions"><button id="send" hidden>Share image and link</button><button id="copy-png" hidden>Copy image</button><button id="save-png">Save PNG</button></div>
    <span role="status">The link opens this exact view with motion paused.</span>`
  );
  const el = (q) => document.querySelector("#inside " + q);
  const canvas = el("canvas"),
    cube = document.getElementById("cube"),
    slice = document.getElementById("image");
  const side = large ? 1152 : cube.width;
  canvas.width = large ? side : side * 2;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#faf9f5";
  ctx.fillRect(0, 0, canvas.width, side);
  if (!large) ctx.drawImage(cube, 0, 0);
  const inset = large ? 0 : Math.round(side * 0.06);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    slice,
    (large ? 0 : side) + inset,
    inset,
    side - 2 * inset,
    side - 2 * inset
  );
  const input = el("input"),
    status = el("[role=status]");
  input.value = url;
  input.onclick = () => input.select();
  el(".link-line button").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = "Link copied.";
    } catch {
      input.select();
      status.textContent = "Copy the selected link.";
    }
  };
  const saveButton = el("#save-png");
  saveButton.disabled = true;
  const copy = el("#copy-png"),
    send = el("#send");
  canvas.toBlob((blob) => {
    if (!blob) {
      status.textContent = "Image unavailable. You can still copy the link.";
      return;
    }
    saveButton.disabled = false;
    saveButton.onclick = () => save(blob, name);
    if (navigator.clipboard?.write && window.ClipboardItem) {
      copy.hidden = false;
      copy.onclick = async () => {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          status.textContent = "Image copied.";
        } catch {
          status.textContent = "Image copying unavailable. Use Save PNG.";
        }
      };
    }
    const payload = {
      title,
      url,
      files: [new File([blob], name, { type: "image/png" })],
    };
    if (navigator.share && navigator.canShare?.(payload)) {
      send.hidden = false;
      send.onclick = async () => {
        try {
          await navigator.share(payload);
        } catch (e) {
          if (e.name !== "AbortError")
            status.textContent = "Copy the link and save the PNG separately.";
        }
      };
    }
  });
}
