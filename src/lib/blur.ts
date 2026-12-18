"use client";

import { useEffect, useMemo, useState } from "react";

const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

// Reduce la imagen a 32 px de ancho. Al estirarla como fondo (cover) el navegador la
// suaviza y se ve borrosa, sin filtros pesados y funcionando también en filas de tabla.
function makeBlurred(url: string): Promise<string> {
  const hit = cache.get(url);
  if (hit) return Promise.resolve(hit);
  const running = pending.get(url);
  if (running) return running;
  const job = new Promise<string>((resolve) => {
    const done = (value: string) => {
      cache.set(url, value);
      pending.delete(url);
      resolve(value);
    };
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = 32;
        const h = Math.max(8, Math.round((w * img.naturalHeight) / Math.max(1, img.naturalWidth)));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const context = canvas.getContext("2d");
        if (!context) return done(url);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(img, 0, 0, w, h);
        done(canvas.toDataURL("image/jpeg", 0.72));
      } catch {
        done(url);
      }
    };
    img.onerror = () => done(url);
    img.src = url;
  });
  pending.set(url, job);
  return job;
}

/** Devuelve { urlOriginal: urlBorrosa }. Mientras carga (o si falla) usa la imagen original. */
export function useBlurred(urls: (string | null | undefined)[]): Record<string, string> {
  const key = useMemo(() => [...new Set(urls.filter((u): u is string => !!u))].join("\n"), [urls]);
  const [map, setMap] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    const list = key ? key.split("\n") : [];
    Promise.all(list.map(async (url) => [url, await makeBlurred(url)] as const)).then((pairs) => {
      if (alive) setMap(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return map;
}

/** Cuántos niveles de cada lista llevan banner borroso (0 = ninguno). */
export function demonBannerTop(value?: string | null): number {
  if (value === undefined || value === null || String(value).trim() === "") return 3;
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 0 ? Math.min(50, n) : 3;
}
