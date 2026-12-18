import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deleteAccounts, findInactive } from "@/lib/purge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(request: Request) {
  if (!url || !serviceKey) {
    return fail("Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno del servidor (Vercel).", 500);
  }
  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return fail("No has iniciado sesión.", 401);
  const { data: caller } = await service.auth.getUser(token);
  if (!caller.user) return fail("Sesión no válida.", 401);
  const { data: me } = await service.from("staff").select("is_owner").eq("user_id", caller.user.id).maybeSingle();
  if (!me?.is_owner) return fail("Solo el owner puede hacer esto.", 403);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("Petición no válida.");
  }
  const action = String(body.action ?? "");
  const deletePlayer = body.delete_player === true;

  if (action === "delete") {
    const userId = String(body.user_id ?? "");
    if (!userId) return fail("Falta la cuenta.");
    if (userId === caller.user.id) return fail("No puedes borrar tu propia cuenta de owner.");
    const { data: target } = await service.from("staff").select("is_owner").eq("user_id", userId).maybeSingle();
    if (target?.is_owner) return fail("No se puede borrar la cuenta del owner.", 403);
    const { data: profile } = await service
      .from("profiles")
      .select("user_id,username,linked_player_id")
      .eq("user_id", userId)
      .maybeSingle();
    const row = profile ?? { user_id: userId, username: userId, linked_player_id: null };
    const result = await deleteAccounts(service, [row], deletePlayer);
    if (result.failed.length) return fail(result.failed[0], 500);
    return NextResponse.json({ ok: true, deleted: result.deleted });
  }

  if (action === "purge") {
    const days = Math.floor(Number(body.days));
    if (!Number.isFinite(days) || days < 1) return fail("Indica los días de inactividad (mínimo 1).");
    const rows = await findInactive(service, days);
    const result = await deleteAccounts(service, rows, deletePlayer);
    return NextResponse.json({ ok: true, ...result });
  }

  if (action === "set_password") {
    const userId = String(body.user_id ?? "");
    const next = String(body.password ?? "");
    if (!userId) return fail("Falta la cuenta.");
    if (next.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
    const { error } = await service.auth.admin.updateUserById(userId, { password: next });
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  if (action === "set_email") {
    const userId = String(body.user_id ?? "");
    const next = String(body.email ?? "").trim().toLowerCase();
    if (!userId) return fail("Falta la cuenta.");
    if (!/^\S+@\S+\.\S+$/.test(next)) return fail("Correo no válido.");
    const { error } = await service.auth.admin.updateUserById(userId, { email: next, email_confirm: true });
    if (error) return fail(error.message, 500);
    await service.from("profiles").update({ email: next }).eq("user_id", userId);
    await service.from("staff").update({ email: next }).eq("user_id", userId);
    return NextResponse.json({ ok: true });
  }

  return fail("Acción desconocida.");
}
