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
