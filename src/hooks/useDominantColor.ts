"use client";

import { useEffect, useState } from "react";

const colors = new Map<string, string>();
const COLOR_CACHE_LIMIT = 32;

export function useDominantColor(imageUrl: string | undefined) {
  const [color, setColor] = useState<string | null>(null);

  useEffect(() => {
    if (!imageUrl) {
      setColor(null);
      return;
    }
    const cached = colors.get(imageUrl);
    if (cached) {
      colors.delete(imageUrl);
      colors.set(imageUrl, cached);
      setColor(cached);
      return;
    }

    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 20;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        // This canvas exists only for pixel readback. A GPU-backed 2D canvas
        // can synchronously stall the UI behind the Deck's WebGL work.
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let r = 0,
          g = 0,
          b = 0,
          count = 0;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
        const sampled = `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`;
        colors.set(imageUrl, sampled);
        if (colors.size > COLOR_CACHE_LIMIT) {
          const oldest = colors.keys().next().value;
          if (oldest !== undefined) colors.delete(oldest);
        }
        setColor(sampled);
      } catch {
        setColor(null);
      }
    };
    img.onerror = () => { if (!cancelled) setColor(null); };
    img.src = imageUrl;

    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl]);

  return color;
}
