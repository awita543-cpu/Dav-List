import { supabase } from "./supabase";

const MAX_SIDE = 1280;

async function shrink(file: File): Promise<{ blob: Blob; ext: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (blob && blob.type === "image/webp") return { blob, ext: "webp" };
  } catch {}
  return { blob: file, ext: file.name.split(".").pop()?.toLowerCase() || "jpg" };
}

export async function uploadImage(file: File, folder: "avatars" | "levels", userId?: string): Promise<string> {
  if (!supabase) throw new Error("La base de datos no está conectada.");
  if (!file.type.startsWith("image/")) throw new Error("El archivo debe ser una imagen.");
  const { blob, ext } = await shrink(file);
  const path = `${folder}/${userId ? `${userId}/` : ""}${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("dav-images")
    .upload(path, blob, { contentType: blob.type || file.type, cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from("dav-images").getPublicUrl(path).data.publicUrl;
}
