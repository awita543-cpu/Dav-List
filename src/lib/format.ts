export function errorMessage(error: unknown): string {
  let text = "Ocurrió un error inesperado.";
  if (error instanceof Error) text = error.message;
  else if (typeof error === "object" && error !== null && "message" in error) text = String((error as { message: unknown }).message);
  if (/rate limit/i.test(text)) return "Demasiados intentos desde tu conexión. Espera unos minutos e inténtalo de nuevo.";
  if (/invalid login credentials/i.test(text)) return "Correo o contraseña incorrectos.";
  return text;
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return "nunca";
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 120) return "hace un momento";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} ${hours === 1 ? "hora" : "horas"}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${days} ${days === 1 ? "día" : "días"}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `hace ${months} ${months === 1 ? "mes" : "meses"}`;
  const years = Math.floor(months / 12);
  return `hace ${years} ${years === 1 ? "año" : "años"}`;
}

export const daysSince = (iso?: string | null): number =>
  iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : Number.POSITIVE_INFINITY;
