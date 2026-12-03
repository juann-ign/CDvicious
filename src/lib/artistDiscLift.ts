export const LIFT_DURATION_MS = 1300;
const LIFT_PEAK = 600 / LIFT_DURATION_MS;
const LIFT_PHASE_BIAS = (.5 - LIFT_PEAK) / Math.sin(Math.PI * LIFT_PEAK);
export const LIFT_HANDOFF_MS = 220;

export type LiftMotion = { startedAt: number; previous: LiftMotion | null };

export function sampleLift(motion: LiftMotion, now: number): { level: number; sweep: number } {
  const elapsed = now - motion.startedAt;
  if (elapsed >= LIFT_DURATION_MS) return { level: 0, sweep: 1.32 };
  const progress = elapsed / LIFT_DURATION_MS;
  // One phase curve places the peak at 600 ms without inserting a hold.
  const phase = progress + LIFT_PHASE_BIAS * Math.sin(Math.PI * progress);
  const level = Math.sin(Math.PI * phase) ** 4;
  const sweep = -.18 + 1.5 * (1 - Math.cos(Math.PI * phase)) / 2;
  if (!motion.previous || elapsed >= LIFT_HANDOFF_MS) return { level, sweep };

  const prior = sampleLift(motion.previous, now);
  const t = elapsed / LIFT_HANDOFF_MS;
  const blend = t ** 3 * (10 + t * (-15 + 6 * t));
  return {
    level: prior.level + (level - prior.level) * blend,
    sweep: prior.sweep + (sweep - prior.sweep) * blend,
  };
}
