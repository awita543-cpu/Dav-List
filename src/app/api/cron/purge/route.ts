import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deleteAccounts, findInactive } from "@/lib/purge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const cronSecret = process.env.CRON_SECRET;

export async function GET(request: Request) {
  if (!url || !serviceKey || !cronSecret) {
    return NextResponse.json({ error: "Faltan SUPABASE_SERVICE_ROLE_KEY o CRON_SECRET en Vercel." }, { status: 500 });
  }
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${cronSecret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await service.from("app_config").select("key,value").in("key", ["inactive_days", "inactive_delete_player"]);
  const config = Object.fromEntries(((data ?? []) as { key: string; value: string }[]).map((row) => [row.key, row.value]));
  const days = Math.floor(Number(config.inactive_days));
  if (!Number.isFinite(days) || days < 1) return NextResponse.json({ ok: true, skipped: "Borrado automático desactivado." });
  const rows = await findInactive(service, days);
  const result = await deleteAccounts(service, rows, config.inactive_delete_player === "true");
  return NextResponse.json({ ok: true, days, ...result });
}
