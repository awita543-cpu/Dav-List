"use client";

import { useEffect, useState } from "react";
import { RichEditor } from "@/components/RichEditor";
import { ColorField } from "@/components/ColorField";
import { DEFAULT_SETTINGS, SETTING_KEYS, type SettingKey, type Settings } from "@/lib/site";
import type { Ctx } from "./types";

const FIELDS: { key: SettingKey; label: string; hint: string; rows: number }[] = [
  { key: "rules_es", label: "REGLAS (ESPAÑOL)", hint: "Una regla por línea.", rows: 9 },
  { key: "rules_en", label: "RULES (ENGLISH)", hint: "One rule per line. Keep the same order as the Spanish ones.", rows: 9 },
  { key: "hero_text", label: "TEXTO DE PORTADA", hint: "Párrafo bajo el título principal.", rows: 3 },
  { key: "announcement", label: "ANUNCIO (opcional)", hint: "Aparece como aviso arriba del todo. Vacío = sin anuncio.", rows: 2 },
];

const OWNER_KEYS: SettingKey[] = ["submissions_open", "signups_open", "max_per_ip", "maintenance_text", "accent_color", "discord_url", "youtube_url", "banner_top_n"];

export function SiteTab({ ctx }: { ctx: Ctx }) {
  const [values, setValues] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    ctx.db
      .from("site_settings")
      .select("key,value")
      .then(({ data }) => {
        const next = { ...DEFAULT_SETTINGS };
        for (const row of (data ?? []) as { key: string; value: string }[]) {
          if ((SETTING_KEYS as readonly string[]).includes(row.key)) next[row.key as SettingKey] = row.value;
        }
        setValues(next);
      });
  }, [ctx.db]);

  const save = () =>
    ctx.run("site", async () => {
      const { error } = await ctx.db.from("site_settings").upsert(
        SETTING_KEYS.filter((key) => ctx.me.is_owner || !OWNER_KEYS.includes(key)).map((key) => ({ key, value: values[key], updated_at: new Date().toISOString(), updated_by: ctx.userId })),
        { onConflict: "key" },
      );
      if (error) throw error;
      return "Sitio actualizado. Si cambias las reglas, todos las verán de nuevo al entrar.";
    });

  return (
    <section>
      <div className="section-head">
        <h2>Sitio</h2>
        <span>REGLAS · CRÉDITOS · TEXTOS</span>
      </div>
      <div className="form-card">
        <div className="field">
          <label>CRÉDITOS</label>
          <RichEditor value={values.credits} onChange={(next) => setValues({ ...values, credits: next })} rows={5} />
          <small className="muted">Una línea por crédito. Se muestran al final de la página.</small>
        </div>
        <div className="field">
          <label>ENLACE DEL BOTÓN “DOWNLOAD MOD”</label>
          <input value={values.mod_url} onChange={(e) => setValues({ ...values, mod_url: e.target.value })} placeholder="https://github.com/…" />
          <small className="muted">A dónde lleva el botón rojo de la portada. Vacío = se vuelve a poner el enlace de AfterDav.</small>
        </div>
        {ctx.me.is_owner && (
          <div className="panel owner-controls">
            <h4>Control del sitio (solo owner)</h4>
            <div className="admin-grid">
              <div className="field">
                <label>ENVÍOS DE RÉCORDS</label>
                <select value={values.submissions_open} onChange={(e) => setValues({ ...values, submissions_open: e.target.value })}>
                  <option value="yes">Abiertos</option>
                  <option value="no">Cerrados</option>
                </select>
              </div>
              <div className="field">
                <label>REGISTRO DE CUENTAS NUEVAS</label>
                <select value={values.signups_open} onChange={(e) => setValues({ ...values, signups_open: e.target.value })}>
                  <option value="yes">Abierto</option>
                  <option value="no">Cerrado</option>
                </select>
              </div>
              <div className="field">
                <label>BANNER: JUGADORES DEL TOP QUE PUEDEN PONER EL SUYO</label>
                <input type="number" min={1} max={100} value={values.banner_top_n} onChange={(e) => setValues({ ...values, banner_top_n: e.target.value })} />
              </div>
              <div className="field">
                <label>MÁXIMO DE CUENTAS POR IP</label>
                <input type="number" min={1} max={50} value={values.max_per_ip} onChange={(e) => setValues({ ...values, max_per_ip: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label>AVISO DE MANTENIMIENTO (vacío = sin aviso)</label>
              <input value={values.maintenance_text} onChange={(e) => setValues({ ...values, maintenance_text: e.target.value })} placeholder="Estamos actualizando la lista, vuelve en un rato." maxLength={200} />
            </div>
            <ColorField label="COLOR PRINCIPAL DEL SITIO (vacío = el original)" value={values.accent_color} onChange={(next) => setValues({ ...values, accent_color: next })} />
            <div className="admin-grid">
              <div className="field">
                <label>ENLACE DE DISCORD</label>
                <input value={values.discord_url} onChange={(e) => setValues({ ...values, discord_url: e.target.value })} placeholder="https://discord.gg/…" />
              </div>
              <div className="field">
                <label>ENLACE DE YOUTUBE</label>
                <input value={values.youtube_url} onChange={(e) => setValues({ ...values, youtube_url: e.target.value })} placeholder="https://youtube.com/@…" />
              </div>
            </div>
            <small className="muted">Se aplican al pulsar “Guardar cambios del sitio”.</small>
          </div>
        )}
        {FIELDS.map((item) => (
          <div className="field" key={item.key}>
            <label>{item.label}</label>
            <textarea rows={item.rows} value={values[item.key]} onChange={(e) => setValues({ ...values, [item.key]: e.target.value })} />
            <small className="muted">{item.hint}</small>
          </div>
        ))}
        <button className="primary" disabled={ctx.busy === "site"} onClick={save}>
          {ctx.busy === "site" ? "Guardando…" : "Guardar cambios del sitio"}
        </button>
      </div>
    </section>
  );
}
