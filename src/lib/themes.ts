export const THEME_KEY = "dav-theme";
export const THEME_EVENT = "dav-theme";

export const THEMES = [
  { id: "red", label: "Rojo", color: "#ff4d4d" },
  { id: "purple", label: "Morado", color: "#9b8cff" },
  { id: "blue", label: "Azul", color: "#4da3ff" },
  { id: "green", label: "Verde", color: "#46d17f" },
  { id: "orange", label: "Naranja", color: "#ff9f43" },
  { id: "pink", label: "Rosa", color: "#ff6fb5" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

const IDS: string[] = THEMES.map((item) => item.id);

export const isTheme = (value: unknown): value is ThemeId => typeof value === "string" && IDS.includes(value);

export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(/^(${IDS.join("|")})$/.test(t))document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
