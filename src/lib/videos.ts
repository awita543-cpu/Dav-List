export const DEFAULT_MAX_VIDEO_MB = 200;

export function videoLimitMb(value: string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.min(5000, Math.floor(n)) : DEFAULT_MAX_VIDEO_MB;
}

export function fmtSize(mb: number): string {
  return mb >= 1000 ? `${(mb / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} GB` : `${mb} MB`;
}

/** Devuelve un mensaje de error si el archivo no sirve, o null si todo está bien. */
export function videoError(file: File, maxMb: number): string | null {
  if (!file.type.startsWith("video/")) return "El archivo debe ser un vídeo (mp4, webm o mov).";
  if (file.size > maxMb * 1024 * 1024) return `El vídeo pesa ${Math.ceil(file.size / 1048576)} MB y el máximo es ${fmtSize(maxMb)}.`;
  return null;
}

/** Traduce los errores de tamaño de Supabase a algo que se entienda. */
export function uploadMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : String(error);
  if (/exceed|too large|payload|413|maximum allowed size/i.test(text)) {
    return "El servidor rechazó el vídeo por su tamaño. El owner debe subir el límite en Supabase (Storage → Settings → Upload file size limit) y ejecutar el schema.sql actualizado.";
  }
  return text || "No se pudo subir el vídeo.";
}
