import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadMessage } from "./videos";

export const CHAT_BUCKET = "dav-chat";
export const CHAT_MAX_MB_HARD = 50;
export const MESSAGE_COLUMNS = "id,from_user,to_user,body,media_path,media_kind,gift_points,gift_claimed_at,from_owner,read_at,created_at";
export const PRIVACY_NOTE = "🔒 Los mensajes privados pueden ser revisados por el owner para mantener la comunidad segura. No compartas contraseñas ni datos personales.";

export type ChatMessage = {
  id: string;
  from_user: string;
  to_user: string;
  body: string;
  media_path: string | null;
  media_kind: "image" | "video" | null;
  gift_points: number;
  gift_claimed_at: string | null;
  from_owner: boolean;
  read_at: string | null;
  created_at: string;
};

export type ChatPerson = { user_id: string; username: string; avatar_url: string | null; is_owner: boolean };

export const normalizeMessage = (row: unknown): ChatMessage => {
  const m = row as ChatMessage;
  return { ...m, gift_points: Number(m.gift_points ?? 0) };
};

/** MB máximos para fotos/vídeos del chat (nunca más que el límite del bucket). */
export function chatLimitMb(value?: string | null): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? Math.min(CHAT_MAX_MB_HARD, n) : CHAT_MAX_MB_HARD;
}

async function shrinkImage(file: File): Promise<{ blob: Blob; ext: string }> {
  if (file.type === "image/gif") return { blob: file, ext: "gif" };
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
    if (blob && blob.type === "image/webp") return { blob, ext: "webp" };
  } catch {}
  return { blob: file, ext: file.name.split(".").pop()?.toLowerCase() || "jpg" };
}

const VIDEO_EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp" };

/** Sube una foto o vídeo a la carpeta privada del usuario y devuelve su ruta. */
export async function uploadChatFile(db: SupabaseClient, userId: string, file: File, maxMb: number): Promise<{ path: string; kind: "image" | "video" }> {
  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  if (!isImage && !isVideo) throw new Error("Solo se pueden enviar fotos o vídeos.");
  let blob: Blob = file;
  let ext = VIDEO_EXT[file.type] ?? (file.name.split(".").pop()?.toLowerCase() || "mp4");
  if (isImage) {
    const small = await shrinkImage(file);
    blob = small.blob;
    ext = small.ext;
  }
  if (blob.size > maxMb * 1048576) throw new Error(`El archivo pesa ${Math.ceil(blob.size / 1048576)} MB y el máximo es ${maxMb} MB.`);
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from(CHAT_BUCKET).upload(path, blob, { contentType: blob.type || file.type, cacheControl: "3600" });
  if (error) throw new Error(uploadMessage(error));
  return { path, kind: isImage ? "image" : "video" };
}

export async function signChatUrls(db: SupabaseClient, paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (!unique.length) return {};
  const { data } = await db.storage.from(CHAT_BUCKET).createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}

export async function loadPeople(db: SupabaseClient, ids: string[]): Promise<Record<string, ChatPerson>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return {};
  const { data } = await db.rpc("chat_names", { p_ids: unique });
  const out: Record<string, ChatPerson> = {};
  for (const row of (data ?? []) as ChatPerson[]) out[row.user_id] = row;
  return out;
}

export async function findUsers(db: SupabaseClient, query: string): Promise<ChatPerson[]> {
  const { data } = await db.rpc("chat_find_users", { p_query: query });
  return ((data ?? []) as { user_id: string; username: string; avatar_url: string | null }[]).map((row) => ({ ...row, is_owner: false }));
}
