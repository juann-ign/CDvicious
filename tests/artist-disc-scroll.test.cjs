const assert = require("node:assert/strict");
const test = require("node:test");
const { DISC_SCROLL_MS, retargetDiscScroll, sampleDiscScroll } = require("../src/lib/artistDiscScroll.ts");

test("adjacent discs share one monotonic quintic timeline with exact endpoints", () => {
  for (const to of [1, 3]) {
    const motion = retargetDiscScroll(2, 0, to, 100, 5);
    assert.deepEqual(sampleDiscScroll(motion, 100), { index: 2, velocity: 0, finished: false });
    assert.equal(sampleDiscScroll(motion, 100 + DISC_SCROLL_MS / 2).index, (2 + to) / 2);
    for (let t = 101; t < 100 + DISC_SCROLL_MS; t += 11) {
      const frame = sampleDiscScroll(motion, t);
      assert.ok(frame.index > Math.min(2, to) && frame.index < Math.max(2, to));
      assert.equal(Math.sign(frame.velocity), Math.sign(to - 2));
    }
    assert.deepEqual(sampleDiscScroll(motion, 100 + DISC_SCROLL_MS), { index: to, velocity: 0, finished: true });
  }
});

test("rapid advances and reversals start from the visible position and settle at the last destination", () => {
  let motion = retargetDiscScroll(2, 0, 3, 0, 6);
  for (const [time, target] of [[380, 4], [490, 5], [650, 4], [720, 3], [790, 2], [830, 1]]) {
    const visible = sampleDiscScroll(motion, time);
    motion = retargetDiscScroll(visible.index, visible.velocity, target, time, 6);
    const start = sampleDiscScroll(motion, time);
    assert.equal(start.index, visible.index);
    assert.ok(Math.abs(start.velocity) <= Math.abs(visible.velocity) + Number.EPSILON);
    assert.equal(sampleDiscScroll(motion, time + DISC_SCROLL_MS).index, target);
  }
  const nearEnd = retargetDiscScroll(5.99, .008, 5, 0, 6);
  for (let t = 0; t <= DISC_SCROLL_MS; t += 5) assert.ok(sampleDiscScroll(nearEnd, t).index <= 6);
});

test("seek duration scales with distance and keeps a single path through the catalog", () => {
  const { discScrollDuration } = require("../src/lib/artistDiscScroll.ts");
  const distances = [1, 4, 8, 14, 26];
  const durations = distances.map(distance => discScrollDuration(distance, "seek"));
  assert.deepEqual(durations, [900, 1125, 1320, 1452, 1600]);
  for (const [from, target] of [[0,26],[10,24],[24,2],[2,3]]) {
    const motion = retargetDiscScroll(from, 0, target, 0, 26, "seek");
    for (const fraction of [.1, .25, .5, .75, .9]) {
      const { index } = sampleDiscScroll(motion, motion.duration * fraction);
      assert.ok(index > Math.min(from, target) && index < Math.max(from, target));
    }
    assert.deepEqual(sampleDiscScroll(motion, motion.duration), { index: target, velocity: 0, finished: true });
  }
});
