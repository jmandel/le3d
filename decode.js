import dicomParser from "dicom-parser";
export function decode(bytes) {
  const d = dicomParser.parseDicom(bytes);
  const str = (id) => d.string("x" + id) || "";
  const us = (id) => d.uint16("x" + id);
  const syntax = str("00020010");
  const rows = us("00280010"),
    cols = us("00280011"),
    bits = us("00280100"),
    stored = us("00280101"),
    signed = us("00280103");
  const photo = str("00280004"),
    rgb = photo === "RGB";
  const el = d.elements.x7fe00010;
  const count = Number(str("00280008") || 1);
  if (
    !["1.2.840.10008.1.2.1", "1.2.840.10008.1.2"].includes(syntax) ||
    !el ||
    !Number.isInteger(count) ||
    count < 1 ||
    (count > 1 &&
      !(
        rgb &&
        count === rows &&
        rows === cols &&
        str("00080016") === "1.2.840.10008.5.1.4.1.1.7.4"
      )) ||
    !(rows * cols > 0 && rows * cols <= 16777216) ||
    ![8, 16].includes(bits) ||
    stored > bits ||
    !stored ||
    us("00280102") !== stored - 1 ||
    us("00280002") !== (rgb ? 3 : 1) ||
    !(rgb
      ? bits === 8 && !us("00280006")
      : ["MONOCHROME1", "MONOCHROME2"].includes(photo))
  )
    throw Error(
      "Choose an uncompressed little-endian single frame or a cubic True Color Secondary Capture volume."
    );
  const length = rows * cols * (bits / 8) * (rgb ? 3 : 1);
  if (
    el.length < length * count ||
    el.dataOffset + length * count > bytes.length
  )
    throw Error("Incomplete image data.");
  const pixels =
    bits === 8
      ? bytes.subarray(el.dataOffset, el.dataOffset + length * count)
      : new Uint16Array(
          bytes.buffer,
          bytes.byteOffset + el.dataOffset,
          rows * cols
        );
  const slope = d.floatString("x00281053") || 1,
    intercept = d.floatString("x00281052") || 0;
  let center = d.floatString("x00281050"),
    width = d.floatString("x00281051");
  const shift = 32 - stored;
  function value(i) {
    return (
      (signed
        ? (pixels[i] << shift) >> shift
        : (pixels[i] << shift) >>> shift) *
        slope +
      intercept
    );
  }
  if (!rgb && !(width > 1 && isFinite(center))) {
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < pixels.length; i++) {
      let v = value(i);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    center = (hi + lo) / 2;
    width = Math.max(2, hi - lo + 1);
  }
  return {
    count,
    str,
    us,
    rows,
    cols,
    photo,
    rgb,
    pixels,
    value,
    center,
    width,
    bits,
    stored,
    signed,
    intercept,
    slope,
  };
}
export function raster(frame, width, center, invert) {
  const { pixels, value, photo, rows, cols, rgb } = frame;
  const rgba = new Uint8ClampedArray(rows * cols * 4);
  const negative = !!invert !== (photo === "MONOCHROME1");
  const gain = 255 / (width - 1),
    offset = 127.5 - (center - 0.5) * gain;
  for (let i = 0; i < rows * cols; i++) {
    const v = rgb ? 0 : value(i) * gain + offset;
    for (let j = 0; j < 3; j++) {
      const g = rgb ? pixels[3 * i + j] : v;
      rgba[4 * i + j] = negative ? 255 - g : g;
    }
    rgba[4 * i + 3] = 255;
  }
  return rgba;
}

// The stored planes run in +Z. Match the studio's X and Y viewing directions.
export function colorSlice(cube, axis, k) {
  const { pixels: src, count: n } = cube,
    stride = n * n * 3;
  if (axis === 2)
    return { ...cube, pixels: src.subarray(k * stride, (k + 1) * stride) };
  const pixels = new Uint8Array(stride);
  let at = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const offset =
        (n - 1 - y) * stride +
        3 * (axis === 0 ? (n - 1 - x) * n + k : k * n + x);
      pixels[at++] = src[offset];
      pixels[at++] = src[offset + 1];
      pixels[at++] = src[offset + 2];
    }
  return { ...cube, pixels };
}
