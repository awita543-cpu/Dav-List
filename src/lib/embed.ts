// Convierte un enlace de vídeo en una URL incrustable (iframe). Devuelve null si no se reconoce.
export type Embed = { src: string; vertical: boolean };

export function embedFor(raw: string | null | undefined): Embed | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "").toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" && parts[0]) {
    return { src: `https://www.youtube.com/embed/${parts[0]}`, vertical: false };
  }
  if (host === "youtube.com" || host === "music.youtube.com") {
    const v = url.searchParams.get("v");
    if (v) return { src: `https://www.youtube.com/embed/${v}`, vertical: false };
    if (["shorts", "embed", "live"].includes(parts[0]) && parts[1]) {
      return { src: `https://www.youtube.com/embed/${parts[1]}`, vertical: parts[0] === "shorts" };
    }
  }
  if (host === "tiktok.com") {
    const at = parts.indexOf("video");
    if (at >= 0 && /^\d+$/.test(parts[at + 1] ?? "")) {
      return { src: `https://www.tiktok.com/embed/v2/${parts[at + 1]}`, vertical: true };
    }
  }
  if (host === "streamable.com" && parts[0]) {
    const id = parts[0] === "e" ? parts[1] : parts[0];
    if (id) return { src: `https://streamable.com/e/${id}`, vertical: false };
  }
  return null;
}
