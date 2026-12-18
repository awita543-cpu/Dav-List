import { round2 } from "./points";

export function parsePercent(text: string): number {
  const clean = String(text).trim().replace(",", ".");
  if (!clean) return Number.NaN;
  const value = Number(clean);
  return Number.isFinite(value) ? round2(value) : Number.NaN;
}

export const fmtPercent = (value: number | string | null | undefined): string =>
  `${Number(value ?? 0).toLocaleString("es-CO", { maximumFractionDigits: 2 })}%`;

export function progressError(from: number, to: number): string {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return "Indica el porcentaje inicial y el final de la run.";
  if (from < 0 || to > 100) return "Los porcentajes deben estar entre 0 y 100.";
  if (to <= from) return "El porcentaje final debe ser mayor que el inicial.";
  return "";
}

const plain = (value: number | string | null | undefined): string =>
  Number(value ?? 0).toLocaleString("es-CO", { maximumFractionDigits: 2 });

export const fmtRange = (from: number | string | null | undefined, to: number | string | null | undefined): string =>
  Number(from ?? 0) > 0 ? `${plain(from)}–${plain(to)}%` : `${plain(to)}%`;
