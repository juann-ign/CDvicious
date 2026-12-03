export const DISC_SCROLL_MS = 1200;
export const DISC_LIFT_DELAY_MS = 250;

export type DiscNavigation = "step" | "seek";

export function discScrollDuration(distance: number, navigation: DiscNavigation) {
  if (navigation === "step") return DISC_SCROLL_MS;
  if (distance <= 2) return 900 + Math.round(Math.max(0, distance - 1) * 75);
  if (distance <= 5) return 975 + Math.round((distance - 2) * 75);
  if (distance <= 10) return 1200 + Math.round((distance - 5) * 40);
  return Math.min(1600, 1400 + Math.round((distance - 10) * 13));
}

type ScrollMotion = { from: number; to: number; startedAt: number; momentum: number; duration: number };

export function sampleDiscScroll(motion: ScrollMotion, now: number) {
  const progress = Math.max(0, Math.min(1, (now - motion.startedAt) / motion.duration));
  if (progress === 1) return { index: motion.to, velocity: 0, finished: true };
  const remaining = 1 - progress;
  const distance = motion.to - motion.from;
  const ease = progress ** 3 * (10 + progress * (-15 + 6 * progress));
  // The correction preserves incoming velocity and vanishes before settling.
  const correction = progress * remaining ** 4;
  return {
    index: motion.from + distance * ease + motion.momentum * correction,
    velocity: (distance * 30 * progress ** 2 * remaining ** 2
      + motion.momentum * remaining ** 3 * (1 - 5 * progress)) / motion.duration,
    finished: false,
  };
}

export function retargetDiscScroll(
  from: number, velocity: number, to: number, startedAt: number, lastIndex: number, navigation: DiscNavigation = "step",
): ScrollMotion {
  const distance = to - from;
  const duration = discScrollDuration(Math.abs(distance), navigation);
  const room = velocity < 0 ? from : lastIndex - from;
  const forward = distance * velocity > 0;
  // A reversal can coast briefly in the old direction without leaving the catalog.
  const limit = forward ? Math.abs(distance) * 1.5 : Math.min(1.4, room / .082);
  const momentum = Math.sign(velocity) * Math.min(Math.abs(velocity * duration), limit);
  return { from, to, startedAt, momentum, duration };
}

