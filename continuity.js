import assert from "node:assert/strict";
import { makeData, slab, ct, specs, mrSignals } from "./imaging";
import lib from "./editions.json";
// Check motion on noiseless slabs. Ignore the empty margins of the scan.
function motion(o, data, s) {
  const signal = o.mod === "CT" ? ct : mrSignals(s);
  let prev,
    changes = [];
  for (
    let k = Math.floor(0.15 * s.count);
    k <= Math.ceil(0.85 * s.count);
    k++
  ) {
    const a = slab(o, data, s.step, k, signal);
    if (prev) {
      let dif = 0;
      for (let i = 0; i < a.length; i++) dif += Math.abs(a[i] - prev[i]);
      changes.push(dif);
    }
    prev = a;
  }
  const mean = changes.reduce((a, b) => a + b) / changes.length;
  return {
    pairs: changes.length,
    still: changes.filter((x) => x === 0).length,
    peak: Math.max(...changes) / mean,
  };
}
for (const m of ["CT", "MR"])
  for (const [idx, o] of lib[m].entries()) {
    if (!o.tilt) continue;
    const data = makeData(o);
    for (const s of specs(m, o)) {
      const old = motion({ ...o, tilt: null }, data, s),
        now = motion(o, data, s);
      console.log(
        m,
        idx + 1,
        o.name,
        s.label,
        now.pairs,
        "pairs, unchanged",
        old.still,
        "→",
        now.still,
        "peak/mean",
        old.peak.toFixed(2),
        "→",
        now.peak.toFixed(2)
      );
      assert(now.still <= old.still && now.peak < old.peak);
    }
  }
