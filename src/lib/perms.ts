export type PermKey =
  | "add_players" | "edit_player_name" | "edit_own_player_photo" | "edit_any_player_photo"
  | "manage_points" | "move_rank" | "ban_players" | "delete_players" | "edit_profiles"
  | "review_submissions" | "manage_completions"
  | "add_demons" | "edit_demons" | "delete_demons"
  | "manage_site";

export type Perms = Partial<Record<PermKey, boolean>>;

export const PERMISSIONS: { key: PermKey; label: string; hint: string; group: string }[] = [
  { key: "add_players", label: "Añadir jugadores", hint: "Crear jugadores nuevos (con foto).", group: "Jugadores" },
  { key: "edit_player_name", label: "Editar nombre y país", hint: "Cambiar nickname y país de cualquier jugador.", group: "Jugadores" },
  { key: "edit_own_player_photo", label: "Cambiar foto de SUS jugadores", hint: "Solo los jugadores que ellos mismos añadieron.", group: "Jugadores" },
  { key: "edit_any_player_photo", label: "Cambiar foto de cualquier jugador", hint: "Incluye los que añadiste tú.", group: "Jugadores" },
  { key: "manage_points", label: "Dar y quitar puntos", hint: "Sumar, restar, fijar y resetear puntos.", group: "Jugadores" },
  { key: "move_rank", label: "Mover jugadores de puesto", hint: "Cambiar la posición en el ranking.", group: "Jugadores" },
  { key: "ban_players", label: "Banear jugadores", hint: "Baneo permanente o temporal.", group: "Jugadores" },
  { key: "delete_players", label: "Eliminar jugadores", hint: "Borrado definitivo.", group: "Jugadores" },
  { key: "edit_profiles", label: "Color y descripción de jugadores", hint: "Personalizar la ficha pública.", group: "Jugadores" },
  { key: "review_submissions", label: "Revisar la bandeja", hint: "Ver vídeos, aprobar y rechazar envíos.", group: "Récords" },
  { key: "manage_completions", label: "Gestionar completaciones", hint: "Añadir o quitar completaciones de un nivel.", group: "Récords" },
  { key: "add_demons", label: "Añadir demons", hint: "Crear niveles nuevos.", group: "Demons" },
  { key: "edit_demons", label: "Editar demons", hint: "Nombre, puntos, posición, imagen, color, descripción.", group: "Demons" },
  { key: "delete_demons", label: "Eliminar demons", hint: "Borrado definitivo.", group: "Demons" },
  { key: "manage_site", label: "Editar el sitio", hint: "Reglas, créditos y textos de la página.", group: "Sitio" },
];

// Debe coincidir con public.default_admin_perms() en supabase/schema.sql
export const DEFAULT_ADMIN_PERMS: Perms = {
  add_players: true,
  edit_player_name: true,
  edit_own_player_photo: true,
  manage_points: true,
  review_submissions: true,
  manage_completions: true,
};

export type StaffMe = {
  user_id: string;
  is_owner: boolean;
  email: string | null;
  display_name: string | null;
  role_label: string;
  role_color: string | null;
  permissions: Perms;
  is_banned: boolean;
  banned_until: string | null;
  ban_reason: string | null;
};

export type BanInfo = { is_banned: boolean; banned_until?: string | null; ban_until?: string | null };

/** ¿El baneo sigue vigente ahora mismo? (permanente = sin fecha) */
export function banActive(item: BanInfo): boolean {
  if (!item.is_banned) return false;
  const until = item.banned_until ?? item.ban_until ?? null;
  return !until || new Date(until).getTime() > Date.now();
}

export function banText(item: BanInfo & { ban_reason?: string | null }): string {
  const until = item.banned_until ?? item.ban_until ?? null;
  const when = until ? `hasta ${new Date(until).toLocaleString("es-CO")}` : "de forma permanente";
  return `${when}${item.ban_reason ? ` · Razón: ${item.ban_reason}` : ""}`;
}

export type DurationUnit = "seconds" | "minutes" | "hours" | "days" | "months" | "years" | "permanent";

export const DURATION_UNITS: { value: DurationUnit; label: string }[] = [
  { value: "permanent", label: "Permanente" },
  { value: "seconds", label: "Segundos" },
  { value: "minutes", label: "Minutos" },
  { value: "hours", label: "Horas" },
  { value: "days", label: "Días" },
  { value: "months", label: "Meses" },
  { value: "years", label: "Años" },
];

/** Devuelve la fecha ISO de fin del baneo, o null si es permanente. */
export function banUntil(amount: number, unit: DurationUnit): string | null {
  if (unit === "permanent") return null;
  const n = Math.max(1, Math.floor(amount));
  const date = new Date();
  if (unit === "seconds") date.setSeconds(date.getSeconds() + n);
  else if (unit === "minutes") date.setMinutes(date.getMinutes() + n);
  else if (unit === "hours") date.setHours(date.getHours() + n);
  else if (unit === "days") date.setDate(date.getDate() + n);
  else if (unit === "months") date.setMonth(date.getMonth() + n);
  else date.setFullYear(date.getFullYear() + n);
  return date.toISOString();
}

export const HEX = /^#[0-9a-fA-F]{6}$/;
export const safeColor = (value?: string | null): string | undefined => (value && HEX.test(value) ? value : undefined);
