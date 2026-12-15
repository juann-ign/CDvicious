export function scheduleAfterPaint(task: () => void) {
  let idle: number | undefined;
  let timer: number | undefined;
  let frame = window.requestAnimationFrame(() => {
    // Give the browser a frame to paint the UI before starting background work.
    frame = window.requestAnimationFrame(() => {
      if (typeof window.requestIdleCallback === "function") {
        idle = window.requestIdleCallback(task, { timeout: 500 });
      } else {
        timer = window.setTimeout(task, 0);
      }
    });
  });

  return () => {
    window.cancelAnimationFrame(frame);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}
