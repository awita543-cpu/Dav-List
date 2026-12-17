import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/**
 * Acciones que requieren la service-role key (crear cuentas, cambiar contraseñas).
 * Solo las puede ejecutar el OWNER: se valida el token de sesión contra la tabla staff.
 * La service-role key NUNCA sale del servidor.
 */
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

  if (action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const username = String(body.username ?? "").trim() || email.split("@")[0];
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Correo no válido.");
    if (password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
    const created = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, no_player: "true" },
    });
    if (created.error || !created.data.user) {
      return fail(created.error?.message ?? "No se pudo crear la cuenta. ¿Ya existe ese correo?");
    }
    const userId = created.data.user.id;
    const { error } = await service.from("staff").upsert({
      user_id: userId,
      role: "admin",
      is_owner: false,
      email,
      display_name: username,
      role_label: String(body.role_label ?? "").trim() || "Administrador",
      role_color: typeof body.role_color === "string" && /^#[0-9a-fA-F]{6}$/.test(body.role_color) ? body.role_color : null,
      permissions: typeof body.permissions === "object" && body.permissions ? body.permissions : {},
      created_by: caller.user.id,
    });
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true, user_id: userId });
  }

  if (action === "set_password") {
    const userId = String(body.user_id ?? "");
    const password = String(body.password ?? "");
    if (!userId) return fail("Falta la cuenta.");
    if (password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
    const { error } = await service.auth.admin.updateUserById(userId, { password });
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  return fail("Acción desconocida.");
}
