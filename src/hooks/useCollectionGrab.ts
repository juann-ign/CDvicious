"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

export function useCollectionGrab(
  surface: RefObject<HTMLDivElement | null>, pitch: number, enabled: boolean, resetKey: string,
) {
  const pointer = useRef<{ id: number; x: number; start: number; dragged: boolean } | null>(null);
  const suppress = useRef(false);
  const [dragging, setDragging] = useState(false);

  const finish = useCallback((id?: number) => {
    const gesture = pointer.current;
    if (!gesture || (id !== undefined && id !== gesture.id)) return;
    pointer.current = null;
    const node = surface.current;
    if (node?.hasPointerCapture(gesture.id)) node.releasePointerCapture(gesture.id);
    if (node && gesture.dragged && pitch > 0) node.scrollLeft = Math.round(node.scrollLeft / pitch) * pitch;
    setDragging(false);
  }, [pitch, surface]);

  useEffect(() => {
    const cancel = () => finish();
    window.addEventListener("blur", cancel);
    return () => window.removeEventListener("blur", cancel);
  }, [finish]);

  useEffect(() => { finish(); }, [enabled, finish, resetKey]);

  return {
    dragging,
    onKeyDownCapture: (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') suppress.current = false;
    },
    canOpen: () => !suppress.current && !pointer.current?.dragged,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (!enabled || !event.isPrimary || event.button !== 0) return;
        suppress.current = false;
        const node = event.currentTarget;
        if ((event.target as Element).closest("button:not([data-collection-album-id]),input,select,a")) return;
        if (pitch > 0 && node.scrollWidth > node.clientWidth) {
          pointer.current = { id: event.pointerId, x: event.clientX, start: node.scrollLeft, dragged: false };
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
        node.scrollLeft = gesture.start + distance;
      },
      onPointerUp: (event: PointerEvent<HTMLDivElement>) => finish(event.pointerId),
      onPointerCancel: (event: PointerEvent<HTMLDivElement>) => finish(event.pointerId),
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => finish(event.pointerId),
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (!pointer.current?.dragged) finish(event.pointerId);
      },
    },
  };
}
