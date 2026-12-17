import assert from "node:assert/strict";
import lib from "./editions.json";
import { makeStudy } from "./imaging";
import { decode, raster } from "./decode";
const identifiers = new Set();
function unique(id) {
  assert(id && !identifiers.has(id));
  identifiers.add(id);
}
let count = 0;
for (const [m, items] of Object.entries(lib)) {
  assert.equal(items.length, 12);
  for (const [i, o] of items.entries()) {
    const series = makeStudy(o);
    assert.equal(series.length, m === "MR" ? 2 : 1);
    const study = decode(series[0].frames[0]).str("0020000d");
    unique(study);
    for (const [s, g] of series.entries()) {
      assert.equal(g.frames.length, { XR: 3, MR: 64, CT: 96 }[m]);
      const uid = decode(g.frames[0]).str("0020000e");
      unique(uid);
      for (const [k, b] of g.frames.entries()) {
        const f = decode(b);
        unique(f.str("00080018"));
        assert.equal(f.str("00080060"), m === "XR" ? "CR" : m);
        assert.equal(f.str("0020000d"), study);
        assert.equal(f.str("0020000e"), uid);
        assert.equal(+f.str("00200013"), k + 1);
        if (s)
          assert.equal(
            f.str("00200032"),
            decode(series[0].frames[k]).str("00200032")
          );
        assert.equal(f.rows, m === "XR" ? 640 : 384);
        assert.equal(f.cols, f.rows);
        if (m !== "XR") assert.equal(f.str("00280030"), "0.5\\0.5");
        assert.equal(f.stored, 12);
        assert.equal(
          raster(f, f.width, f.center, false).length,
          f.rows * f.cols * 4
        );
        if (process.env.DICOM_DIR)
          await Bun.write(
            process.env.DICOM_DIR + "/" + [m, i, s, k].join("-") + ".dcm",
            b
          );
        count++;
      }
    }
  }
}
console.log(count, "instances verified");
