export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export function parsePoints(text: string): number {
  const clean = String(text).trim().replace(",", ".");
  if (!clean) return Number.NaN;
  const value = Number(clean);
  return Number.isFinite(value) ? round2(value) : Number.NaN;
}

export const fmtPoints = (value: number | string | null | undefined): string =>
  Number(value ?? 0).toLocaleString("es-CO", { maximumFractionDigits: 2 });
