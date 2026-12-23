import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { countryByCode } from "@/lib/countries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

function normalizeIp(raw: string): string {
  const ip = raw.trim().replace(/^::ffff:/i, "");
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const missing = ip.includes("::") ? 8 - left.length - right.length : 0;
  const groups = [...left, ...Array(Math.max(missing, 0)).fill("0"), ...right];
  return groups.slice(0, 4).map((g) => g.toLowerCase().padStart(4, "0")).join(":") + "::/64";
}

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0];
  const ip = forwarded || request.headers.get("x-real-ip");
  return ip ? normalizeIp(ip) : null;
}

export async function POST(request: Request) {
  if (!url || !serviceKey) {
    return fail("Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno del servidor (Vercel).", 500);
  }
  const ip = clientIp(request);
  if (!ip) return fail("No se pudo comprobar tu conexión. Inténtalo de nuevo.");

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("Petición no válida.");
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const username = String(body.username ?? "").trim();
  const country = countryByCode(String(body.country_code ?? ""));
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Correo no válido.");
  if (password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
  if (username.length < 2 || username.length > 30) return fail("El nombre de jugador debe tener entre 2 y 30 caracteres.");
  if (!country) return fail("Debes elegir tu país.");

  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: reserved } = await service.rpc("dav_owner_email");
  if (email === reserved) return fail("No se pudo crear la cuenta.", 403);
  const { data: cfg } = await service.from("site_settings").select("key,value").in("key", ["signups_open", "max_per_ip"]);
  const conf = Object.fromEntries((cfg ?? []).map((row: { key: string; value: string }) => [row.key, row.value]));
  if (conf.signups_open === "no") return fail("El registro de cuentas está cerrado por ahora.", 403);
  const parsedMax = Math.floor(Number(conf.max_per_ip));
  const MAX_PER_IP = Number.isFinite(parsedMax) && parsedMax >= 1 ? parsedMax : 3;
  const ipHash = createHmac("sha256", serviceKey).update(ip).digest("hex");

  const { count, error: countError } = await service
    .from("signup_ips")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash);
  if (countError) {
    return fail("No se pudo comprobar el límite de cuentas. ¿Ejecutaste el schema.sql más reciente?", 500);
  }
  if ((count ?? 0) >= MAX_PER_IP) {
    return fail(`Se alcanzó el máximo de ${MAX_PER_IP} cuentas por conexión (IP). Usa una de tus cuentas existentes.`, 429);
  }

  const created = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, country: country.name, country_code: country.code },
  });
  if (created.error || !created.data.user) {
    const message = created.error?.message ?? "";
    return fail(/already|registered|exists/i.test(message) ? "Ese correo ya tiene una cuenta. Inicia sesión." : message || "No se pudo crear la cuenta.");
  }

  const saved = await service.from("signup_ips").insert({ ip_hash: ipHash, user_id: created.data.user.id });
  if (saved.error) {
    await service.auth.admin.deleteUser(created.data.user.id);
    return fail("No se pudo registrar la cuenta. Inténtalo de nuevo.", 500);
  }
  return NextResponse.json({ ok: true });
}
