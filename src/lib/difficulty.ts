export type Difficulty = "easy" | "medium" | "hard" | "insane" | "extreme";

export const DIFFICULTIES: { value: Difficulty; label: string; color: string }[] = [
  { value: "extreme", label: "Extreme", color: "#ff6b81" },
  { value: "insane", label: "Insane", color: "#ff9f43" },
  { value: "hard", label: "Hard", color: "#b983ff" },
  { value: "medium", label: "Medium", color: "#f1c40f" },
  { value: "easy", label: "Easy", color: "#77d6a2" },
];

export const unratedInfo = { label: "Sin rate", color: "#9aa3b5" };

export const diffInfo = (value?: string | null) =>
  DIFFICULTIES.find((item) => item.value === value) ?? DIFFICULTIES[0];

export const isDifficulty = (value?: string | null): value is Difficulty =>
  DIFFICULTIES.some((item) => item.value === value);
