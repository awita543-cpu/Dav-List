const MEDALS = ["gold", "silver", "bronze"] as const;

export function rowClass(rank: number, banner?: string | null): string {
  return [
    "clickable",
    banner ? "has-banner" : "",
    rank <= 3 ? `podium ${MEDALS[rank - 1]}` : rank <= 5 ? "tier-soft" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export const medalClass = (rank: number): string => (rank >= 1 && rank <= 3 ? `podium ${MEDALS[rank - 1]}` : "");

/** Clases de una fila/tarjeta de nivel; con `banner` añade el fondo borroso. */
export function levelClass(rank: number, podiumOn: boolean, banner?: string | null): string {
  const base = podiumOn ? rowClass(rank, banner) : ["clickable", banner ? "has-banner" : ""].filter(Boolean).join(" ");
  return banner ? `${base} has-blur` : base;
}
