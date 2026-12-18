export function sortUnrated<T extends { points: number | string; position: number }>(levels: T[], mode: string | undefined): T[] {
  const list = [...levels];
  if (mode === "manual") return list.sort((a, b) => a.position - b.position);
  return list.sort((a, b) => Number(b.points) - Number(a.points) || a.position - b.position);
}
