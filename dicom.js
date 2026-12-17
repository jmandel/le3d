// Experimental RGB Secondary Capture. Single frames for the studio and true color volumes for the viewer.
// The surrounding ZIP compresses the files for transport.
import { zipSync } from "fflate";
import { colorSlice, rgbPixels, RGB_SIZE as N } from "./rgb-volume";
import { orientation, works, palettes } from "./forms";
const bytes = (s) => new TextEncoder().encode(s);
function u16(value) {
  return Uint8Array.of(value, value >> 8);
}
function u32(value) {
  return Uint8Array.of(value, value >> 8, value >> 16, value >> 24);
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, v) => n + v.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
export const uid = () =>
  "2.25." +
  BigInt(
    "0x" +
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
        b.toString(16).padStart(2, "0")
      ).join("")
  );
function tag(id, vr, value) {
  let payload =
    vr === "US"
      ? u16(value)
      : vr === "UL"
      ? u32(value)
      : typeof value === "string"
      ? bytes(value)
      : value;
  if (payload.length % 2)
    payload = concat(payload, Uint8Array.of(vr === "UI" ? 0 : 32));
  const len = ["OB", "OW", "SQ"].includes(vr)
    ? concat(u16(0), u32(payload.length))
    : u16(payload.length);
  return concat(u16(id >>> 16), u16(id & 65535), bytes(vr), len, payload);
}
const sc = "1.2.840.10008.5.1.4.1.1.7";
const impl = "2.25.27882848100048405271981839742866554166";
export function study() {
  let now = new Date().toISOString();
  return {
    studyId: uid(),
    frameId: uid(),
    date: now.slice(0, 10).replaceAll("-", ""),
    time: now.slice(11, 19).replaceAll(":", ""),
  };
}
function sequence(id, ...items) {
  return [
    id,
    "SQ",
    concat(
      ...items.map((entries) => {
        const content = concat(...entries.map((e) => tag(...e)));
        return concat(u16(0xfffe), u16(0xe000), u32(content.length), content);
      })
    ),
  ];
}
export function colorVolume(s, data) {
  return series({ ...s, axis: 2 }, data, study(), true);
}
export function series(
  s,
  data = rgbPixels(s),
  details = study(),
  multi = false
) {
  const { id, axis, pal, seed, density } = s;
  const { studyId, frameId, date, time } = details,
    seriesId = uid();
  if (data.length !== N ** 3 * 3)
    throw Error("Expected an interleaved RGB cube");
  const name = works[id][0],
    a = "XYZ"[axis];
  const desc =
    name +
    " / " +
    a +
    " / " +
    seed +
    " / " +
    palettes[pal][0] +
    " / " +
    density;
  const files = {};
  // 0.6 mm voxels spanning the same -0.5 to 191.5 mm extent as the scans.
  const position = (i) => (6 * i - 2) / 10;
  const start = position(0),
    end = position(N - 1);
  for (let i = 0; i < N; i++) {
    const pixels = multi
      ? data
      : colorSlice({ pixels: data, count: N }, axis, i).pixels;
    const instance = uid();
    const origin = [
      [position(i), end, end],
      [start, position(i), end],
      [start, start, position(i)],
    ][axis];
    const entries = [
      [0x00080008, "CS", "DERIVED\\SECONDARY"],
      [0x00080016, "UI", sc],
      [0x00080018, "UI", instance],
      [0x00080020, "DA", date],
      [0x00080021, "DA", date],
      [0x00080023, "DA", date],
      [0x00080030, "TM", time],
      [0x00080031, "TM", time],
      [0x00080033, "TM", time],
      [0x00080050, "SH", ""],
      [0x00080060, "CS", "OT"],
      [0x00080064, "CS", "SYN"],
      [0x00080070, "LO", "Section Studies"],
      [0x00080090, "PN", ""],
      [0x00080201, "SH", "+0000"],
      [0x00081030, "LO", "Synthetic art - " + name],
      [0x0008103e, "LO", desc],
      [
        0x00082111,
        "ST",
        "Procedural geometry sampled eight times per voxel. Synthetic artwork only.",
      ],
      [0x00100010, "PN", "Synthetic^SectionStudies"],
      [0x00100020, "LO", "SECTIONS-ART-001"],
      [0x00100030, "DA", ""],
      [0x00100040, "CS", ""],
      [0x00180050, "DS", "0.6"],
      [0x00180088, "DS", "0.6"],
      [0x00181016, "LO", "Section Studies"],
      [0x00181020, "LO", "1.0"],
      [0x0020000d, "UI", studyId],
      [0x0020000e, "UI", seriesId],
      [0x00200010, "SH", "ART" + (id + 1)],
      [0x00200011, "IS", String(axis + 1)],
      [0x00200013, "IS", String(i + 1)],
      [0x00200032, "DS", origin.join("\\")],
      [0x00200037, "DS", orientation[axis].join("\\")],
      [0x00200052, "UI", frameId],
      [0x00201040, "LO", ""],
      [0x00280002, "US", 3],
      [0x00280004, "CS", "RGB"],
      [0x00280006, "US", 0],
      [0x00280010, "US", N],
      [0x00280011, "US", N],
      [0x00280030, "DS", "0.6\\0.6"],
      [0x00280100, "US", 8],
      [0x00280101, "US", 8],
      [0x00280102, "US", 7],
      [0x00280103, "US", 0],
      [0x00280301, "CS", "NO"],
      [0x00282110, "CS", "00"],
      [0x7fe00010, "OB", pixels],
    ];
    if (multi) {
      const sop = sc + ".4";
      const base = entries.filter(
        ([id]) =>
          ![
            0x00080016, 0x00180050, 0x00180088, 0x00200013, 0x00200032,
            0x00200037, 0x00280030, 0x7fe00010,
          ].includes(id)
      );
      base.push(
        [0x00200020, "CS", ""],
        [0x00200060, "CS", ""],
        [0x00080016, "UI", sop],
        [0x00200013, "IS", "1"],
        [0x00280008, "IS", String(N)],
        [0x00280009, "AT", concat(u16(0x5200), u16(0x9230))],
        sequence(0x52009229, [
          sequence(0x00209116, [[0x00200037, "DS", orientation[2].join("\\")]]),
          sequence(0x00289110, [
            [0x00180050, "DS", "0.6"],
            [0x00280030, "DS", "0.6\\0.6"],
          ]),
        ]),
        sequence(
          0x52009230,
          ...Array.from({ length: N }, (_, z) => [
            sequence(0x00209113, [
              [0x00200032, "DS", [start, start, position(z)].join("\\")],
            ]),
          ])
        ),
        [0x7fe00010, "OB", data]
      );
      return part10(
        sop,
        instance,
        base.sort((a, b) => a[0] - b[0])
      );
    }
    files[a + String(i + 1).padStart(4, "0") + ".dcm"] = part10(
      sc,
      instance,
      entries
    );
  }
  return files;
}
export function dicom(s, data) {
  return zipSync(series(s, data), { level: 4 });
}

export function part10(sop, instance, entries) {
  const meta = concat(
    tag(0x00020001, "OB", Uint8Array.of(0, 1)),
    tag(0x00020002, "UI", sop),
    tag(0x00020003, "UI", instance),
    tag(0x00020010, "UI", "1.2.840.10008.1.2.1"),
    tag(0x00020012, "UI", impl),
    tag(0x00020013, "SH", "SECTIONS_1")
  );
  return concat(
    new Uint8Array(128),
    bytes("DICM"),
    tag(0x00020000, "UL", meta.length),
    meta,
    ...entries.flatMap(([id, vr, value]) =>
      id === 0x7fe00010 && value.length % 2 === 0
        ? [u16(0x7fe0), u16(0x10), bytes(vr), u16(0), u32(value.length), value]
        : [tag(id, vr, value)]
    )
  );
}
