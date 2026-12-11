"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

export function useCollectionGrab(
  surface: RefObject<HTMLDivElement | null>, pitch: number, enabled: boolean, resetKey: string,
) {
  const pointer = useRef<{
    id: number; x: number; start: number; dragged: boolean;
    lastX: number; lastTime: number; velocity: number;
  } | null>(null);
  const animation = useRef<number | null>(null);
  const suppress = useRef(false);
  const [dragging, setDragging] = useState(false);
  const canOpen = useCallback(() => !suppress.current && !pointer.current?.dragged, []);

  const stopAnimation = useCallback(() => {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    animation.current = null;
  }, []);

  const finish = useCallback((id?: number, releasedAt?: number) => {
    const gesture = pointer.current;
    if (!gesture || (id !== undefined && id !== gesture.id)) return;
    pointer.current = null;
    const node = surface.current;
    if (node?.hasPointerCapture(gesture.id)) node.releasePointerCapture(gesture.id);
    setDragging(false);
    if (!node || !gesture.dragged || pitch <= 0) return;
    const start = node.scrollLeft;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const recent = releasedAt !== undefined && releasedAt - gesture.lastTime < 85;
    const momentum = recent && !reduced ? Math.max(-pitch, Math.min(pitch, gesture.velocity * 105)) : 0;
    const max = Math.max(0, node.scrollWidth - node.clientWidth);
    const target = Math.max(0, Math.min(max, Math.round((start + momentum) / pitch) * pitch));
    if (releasedAt === undefined || reduced || Math.abs(target - start) < 1) {
      node.scrollLeft = target;
      return;
    }
    const initiatedAt = performance.now();
    const duration = Math.min(270, 135 + Math.abs(target - start) * .55);
    function glide(now: number) {
      if (!node) return;
      const progress = Math.min(1, (now - initiatedAt) / duration);
      node.scrollLeft = start + (target - start) * (1 - (1 - progress) ** 3);
      animation.current = progress < 1 ? requestAnimationFrame(glide) : null;
    }
    animation.current = requestAnimationFrame(glide);
  }, [pitch, surface]);

  useEffect(() => {
    const cancel = () => { stopAnimation(); finish(); };
    window.addEventListener("blur", cancel);
    return () => { stopAnimation(); window.removeEventListener("blur", cancel); };
  }, [finish, stopAnimation]);

  useEffect(() => { stopAnimation(); finish(); }, [enabled, finish, resetKey, stopAnimation]);

  useEffect(() => {
    const node = surface.current;
    if (!node || !enabled) return;
    function horizontalWheel(event: WheelEvent) {
      if (!node || node.scrollWidth <= node.clientWidth || event.ctrlKey) return;
      const delta = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
      if (!delta || (!event.shiftKey && Math.abs(delta) <= Math.abs(event.deltaY))) return;
      event.preventDefault();
      event.stopPropagation();
      stopAnimation();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientWidth : 1;
      node.scrollTo({ left: node.scrollLeft + delta * unit, behavior: "instant" });
    }
    node.addEventListener("wheel", horizontalWheel, { passive: false });
    return () => node.removeEventListener("wheel", horizontalWheel);
  }, [enabled, surface, stopAnimation]);

  return {
    dragging,
    stopAnimation,
    onKeyDownCapture: (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') suppress.current = false;
    },
    canOpen,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (!enabled || !event.isPrimary || event.button !== 0) return;
        suppress.current = false;
        const node = event.currentTarget;
        if ((event.target as Element).closest("button:not([data-collection-album-id]),input,select,a")) return;
        if (pitch > 0 && node.scrollWidth > node.clientWidth) {
          stopAnimation();
          node.scrollTo({ left: node.scrollLeft, behavior: "instant" });
          pointer.current = { id: event.pointerId, x: event.clientX, start: node.scrollLeft, dragged: false,
            lastX: event.clientX, lastTime: event.timeStamp, velocity: 0 };
        }
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const gesture = pointer.current;
        if (!gesture || gesture.id !== event.pointerId) return;
        const distance = gesture.x - event.clientX;
        if (!gesture.dragged && Math.abs(distance) < 7) return;
        const node = event.currentTarget;
        if (!gesture.dragged) {
          gesture.dragged = true;
          suppress.current = true;
          node.setPointerCapture(event.pointerId);
          setDragging(true);
        }
        event.preventDefault();
        const dt = Math.max(1, event.timeStamp - gesture.lastTime);
        const step = (gesture.lastX - event.clientX) / dt;
        gesture.velocity = Math.sign(step) === Math.sign(gesture.velocity) ? .65 * step + .35 * gesture.velocity : step;
        gesture.lastX = event.clientX;
        gesture.lastTime = event.timeStamp;
        node.scrollLeft = gesture.start + distance;
      },
      onPointerUp: (event: PointerEvent<HTMLDivElement>) => finish(event.pointerId, event.timeStamp),
      onPointerCancel: (event: PointerEvent<HTMLDivElement>) => finish(event.pointerId),
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => finish(event.pointerId),
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (!pointer.current?.dragged) finish(event.pointerId);
      },
    },
  };
}
