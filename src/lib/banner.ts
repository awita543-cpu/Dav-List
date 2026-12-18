import type { CSSProperties } from "react";

export const DEFAULT_BANNER_TOP = 3;

export const bannerTop = (value?: string | null): number => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : DEFAULT_BANNER_TOP;
};

export function bannerStyle(url?: string | null): CSSProperties | undefined {
  if (!url) return undefined;
  return { "--banner": `url(${JSON.stringify(url)})` } as CSSProperties;
}
