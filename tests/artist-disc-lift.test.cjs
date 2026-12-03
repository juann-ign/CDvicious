const assert = require("node:assert/strict");
const test = require("node:test");
const { LIFT_DURATION_MS, LIFT_HANDOFF_MS, sampleLift } = require("../src/lib/artistDiscLift.ts");

const at = (startedAt, previous = null) => ({ startedAt, previous });
const step = .01;
function velocity(motion, time) {
  return (sampleLift(motion, time + step).level - sampleLift(motion, time - step).level) / (2 * step);
}

test("lift reaches one peak and returns exactly to rest after 1300 ms", () => {
  const motion = at(0);
  assert.equal(LIFT_DURATION_MS, 1300);
  assert.equal(sampleLift(motion, 0).level, 0);
  assert.equal(sampleLift(motion, 600).level, 1);
  assert.ok(sampleLift(motion, 590).level < 1);
  assert.ok(sampleLift(motion, 610).level < 1);
  assert.ok(Math.abs(velocity(motion, 600)) < 1e-8);
  assert.equal(sampleLift(motion, 1300).level, 0);
  assert.equal(sampleLift(motion, 2000).level, 0);
});

test("rapid selections carry the visible pose and velocity then settle", () => {
  const initial = at(0);
  for (const firstChange of [270, 750]) {
    const retargeted = at(firstChange, initial);
    const secondChange = firstChange + 73;
    const final = at(secondChange, retargeted);
    assert.deepEqual(sampleLift(retargeted, firstChange), sampleLift(initial, firstChange));
    assert.deepEqual(sampleLift(final, secondChange), sampleLift(retargeted, secondChange));
    assert.ok(Math.abs(velocity(final, secondChange) - velocity(retargeted, secondChange)) < 1e-8);
    for (let time = secondChange; time < secondChange + LIFT_HANDOFF_MS; time += 5) {
      const { level } = sampleLift(final, time);
      assert.ok(level >= 0 && level <= 1);
    }
    assert.equal(sampleLift(final, secondChange + 600).level, 1);
    assert.equal(sampleLift(final, secondChange + 1300).level, 0);
  }
});
