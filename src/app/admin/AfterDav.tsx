"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Rank = { id: string; name: string; color: string; description: string; tick_limit: number };
type Code = { id: string; code: string; rank_id: string; uses: number; max_uses: number | null; active: boolean; created_at: string; redeem_until: string | null };
type License = { id: string; device_hash: string; rank_id: string; status: string; starts_at: string; expires_at: string | null };

const UNITS = [["seconds", "segundos"], ["minutes", "minutos"], ["hours", "horas"], ["days", "días"], ["weeks", "semanas"], ["months", "meses"], ["years", "años"], ["forever", "ilimitada"]];
const date = (value: string | null) => (value ? new Date(value).toLocaleString("es") : "sin límite");

export function AfterDavTab() {
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [codes, setCodes] = useState<Code[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [form, setForm] = useState({ rank: "pro", amount: "30", unit: "days", uses: "1", count: "1", until: "" });
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const [r, c, l] = await Promise.all([
      supabase.from("ad_ranks").select("*").order("priority"),
      supabase.from("ad_codes").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("ad_licenses").select("*").order("starts_at", { ascending: false }).limit(200),
    ]);
    const error = r.error || c.error || l.error;
    if (error) setNote(error.message);
    setRanks(r.data ?? []);
    setCodes(c.data ?? []);
    setLicenses(l.data ?? []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async (task: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await task;
    setNote(error ? error.message : "Guardado");
    await load();
  };

  const create = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc("ad_create_codes", {
      p_rank: form.rank, p_amount: Number(form.amount) || 0, p_unit: form.unit,
      p_uses: form.uses ? Number(form.uses) : null, p_count: Number(form.count) || 1,
      p_until: form.until ? new Date(form.until).toISOString() : null,
    });
    setNote(error ? error.message : `Códigos: ${(data as string[]).join(", ")}`);
    await load();
  };

  if (!supabase) return null;
  const db = supabase;
  const field = (key: keyof typeof form, label: string, type = "number") => (
    <label>{label}<input type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  const picker = (value: string, change: (rank: string) => void) => (
    <select value={value} onChange={(e) => change(e.target.value)}>
      {ranks.map((rank) => <option key={rank.id} value={rank.id}>{rank.name}</option>)}
    </select>
  );

  return (
    <div>
      {note && <p>{note}</p>}
      <h3>Generar códigos</h3>
      {picker(form.rank, (rank) => setForm({ ...form, rank }))}
      {field("amount", "Duración")}
      <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
        {UNITS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      {field("uses", "Usos (vacío = ilimitados)")}
      {field("count", "Cantidad")}
      {field("until", "Canjear antes de", "datetime-local")}
      <button onClick={create}>Generar</button>

      <h3>Códigos</h3>
      {codes.map((code) => (
        <p key={code.id}>
          <strong>{code.code}</strong> · {code.rank_id.toUpperCase()} · {code.uses}/{code.max_uses ?? "∞"} · creado {date(code.created_at)} · canje hasta {date(code.redeem_until)}{" "}
          <button className="secondary" onClick={() => navigator.clipboard.writeText(code.code)}>Copiar</button>{" "}
          <button className="secondary" onClick={() => run(db.from("ad_codes").update({ active: !code.active }).eq("id", code.id))}>{code.active ? "Desactivar" : "Activar"}</button>
        </p>
      ))}

      <h3>Membresías</h3>
      {licenses.map((license) => (
        <p key={license.id}>
          {license.device_hash.slice(0, 10)} · {license.status} · {date(license.starts_at)} → {date(license.expires_at)}{" "}
          {picker(license.rank_id, (rank_id) => run(db.from("ad_licenses").update({ rank_id }).eq("id", license.id)))}{" "}
          {["active", "suspended", "revoked"].filter((s) => s !== license.status).map((status) => (
            <button key={status} className="secondary" onClick={() => run(db.from("ad_licenses").update({ status }).eq("id", license.id))}>
              {status === "active" ? "Reactivar" : status === "suspended" ? "Suspender" : "Revocar"}
            </button>
          ))}
          <button className="secondary" onClick={() => run(db.from("ad_licenses").update({ expires_at: new Date(Math.max(Date.now(), Date.parse(license.expires_at ?? "") || 0) + 2592000000).toISOString() }).eq("id", license.id))}>+30 días</button>
          <button className="secondary" onClick={() => run(db.from("ad_licenses").update({ expires_at: null }).eq("id", license.id))}>Ilimitada</button>
        </p>
      ))}

      <h3>Rangos</h3>
      {ranks.map((rank) => (
        <p key={rank.id}>
          {(["name", "color", "description", "tick_limit"] as const).map((key) => (
            <input key={key} aria-label={key} type={key === "color" ? "color" : key === "tick_limit" ? "number" : "text"} defaultValue={rank[key]}
              onBlur={(e) => e.target.value !== String(rank[key]) && run(db.from("ad_ranks").update({ [key]: e.target.value }).eq("id", rank.id))} />
          ))}
        </p>
      ))}
    </div>
  );
}
