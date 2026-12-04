/* Run: node src/test/taqueria-frame.test.mjs   The live taco machine is never cut and never under a reading.
   frame() lays out the whole machine and the close view in a box round the readings. On 4 Dec 2026 the model on a
   3440 by 1190 window ran its hoppers under the steps and off the top, because it framed the film's panning shot and
   the oblique line climbed out of the box. Here: sixteen window shapes, three machine shapes, the readings sized as
   the page sizes them; the machine and the circle inside the box and above the page's furniture, clear of the
   readings and of each other, and the circle large enough to watch a portion fall. */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// the module is a browser file with no package.json beside it, so it is loaded as a module from a copy
const dir = mkdtempSync(join(tmpdir(), "taqueria-frame-"));
writeFileSync(join(dir, "live.mjs"), readFileSync(new URL("../../js/taqueria-live.js", import.meta.url)));
const { frame } = await import(join(dir, "live.mjs"));
rmSync(dir, { recursive: true, force: true });

const SIZES = [[3440, 1126], [3440, 1376], [3440, 800], [2560, 1300], [2000, 626], [1920, 1016], [1440, 836], [1280, 656],
  [1200, 400], [1024, 1300], [820, 1100], [768, 960], [760, 500], [430, 860], [390, 760], [360, 600]];
const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const edges = (r) => ({ x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h });
let n = 0;
for (const [w, h] of SIZES) for (const aspect of [2.2, 2.7, 3.2]) {
  // the readings as the page's CSS sizes them: type at 1.05vw between 16 and 30 px, the margin at 2.4vw between 16
  // and 48; six steps on a line, or two when they meet the scale; the scale 18.5 type wide; a narrow box stacks them
  const em = Math.min(30, Math.max(16, w * 0.0105)), pad = Math.min(48, Math.max(16, w * 0.024)), gap = Math.round(Math.max(12, em * 0.6));
  const narrow = w < 760, room = w - 2 * pad - 20 * em;
  const steps = narrow ? { x0: pad, y0: pad, x1: pad + 10 * em, y1: pad + 2.6 * em }
    : { x0: pad, y0: pad, x1: pad + Math.min(45 * em, room), y1: pad + (45 * em > room ? 5 : 2.6) * em };
  const scale = narrow ? { x0: pad, y0: steps.y1 + 8, x1: pad + 14 * em, y1: steps.y1 + 8 + 3.2 * em }
    : { x0: w - pad - 18.5 * em, y0: pad, x1: w - pad, y1: pad + 15.5 * em };
  const floor = h - Math.max(pad, 16 + 3 * em) - gap;
  const f = frame({ w, h, pad, gap, em, steps, scale, floor, aspect, narrow });
  const at = `${w} by ${h}, machine ${aspect} to 1`;
  const M = edges(f.main);
  assert.ok(M.x0 >= 0 && M.x1 <= w && M.y0 >= 0 && M.y1 <= floor + 1e-6, `${at}: the machine leaves the box or sits on the furniture`);
  assert.ok(Math.abs(f.main.w / f.main.h - aspect) < 1e-6, `${at}: the machine is stretched`);
  assert.ok(!hit(M, steps) && !hit(M, scale), `${at}: the machine is under a reading`);
  assert.ok(f.close, `${at}: no close view`);
  const C = { x0: f.close.x - f.close.d / 2, y0: f.close.y - f.close.d / 2, x1: f.close.x + f.close.d / 2, y1: f.close.y + f.close.d / 2 };
  assert.ok(C.x0 >= 0 && C.x1 <= w && C.y0 >= 0 && C.y1 <= floor + 1e-6, `${at}: the close view leaves the box or sits on the furniture`);
  assert.ok(!hit(C, steps) && !hit(C, scale) && !hit(C, M), `${at}: the close view is under a reading or on the machine`);
  assert.ok(f.close.d >= 120, `${at}: the close view is too small to watch a portion fall`);
  assert.ok(f.main.w >= 0.4 * (w - 2 * pad - 18.5 * em) || f.main.w >= 0.8 * (w - 2 * pad), `${at}: the machine is too small`);
  n += 1;
}
// a box with no room for a circle keeps the machine, under the readings, and no circle
const tiny = frame({ w: 300, h: 260, pad: 16, gap: 12, em: 16, steps: { x0: 16, y0: 16, x1: 176, y1: 58 },
  scale: { x0: 16, y0: 66, x1: 240, y1: 117 }, floor: 200, aspect: 2.7, narrow: true });
assert.equal(tiny.close, null, "a tiny box still draws a circle too small to read");
assert.ok(tiny.main.y >= 117, "a tiny box puts the machine under the readings");
console.log(`taqueria frame: ${n} layouts and the tiny box pass`);
