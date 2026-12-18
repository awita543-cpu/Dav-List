"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RichEditor } from "@/components/RichEditor";
import { ColorField } from "@/components/ColorField";
import { DEFAULT_SETTINGS, SETTING_KEYS, type SettingKey, type Settings } from "@/lib/site";
import type { Ctx } from "./types";

type Field = {
  key: SettingKey;
  label: string;
  help: string;
  type: "text" | "area" | "toggle" | "number" | "color" | "rich";
  owner?: boolean;
  rows?: number;
  min?: number;
  max?: number;
  unit?: string;
  placeholder?: string;
  on?: string;
  off?: string;
};

type Section = { id: string; icon: string; title: string; intro: string; fields: Field[] };

const SECTIONS: Section[] = [
  {
    id: "avisos",
    icon: "📣",
    title: "Avisos para los visitantes",
    intro: "Mensajes que se ven arriba de la página. Déjalos vacíos para no mostrar nada.",
    fields: [
      { key: "announcement", label: "Anuncio", help: "Un aviso corto que sale arriba de la portada. Ejemplo: “Nuevo nivel en la lista”. Vacío = no se ve nada.", type: "area", rows: 2 },
      { key: "maintenance_text", label: "Aviso de mantenimiento", help: "Barra de aviso en TODAS las páginas. Úsala cuando estés cambiando cosas. Vacío = sin aviso.", type: "text", owner: true, placeholder: "Estamos actualizando la lista, vuelve en un rato." },
    ],
  },
  {
    id: "portada",
    icon: "🏠",
    title: "Portada",
    intro: "Lo primero que ve la gente al entrar a la web.",
    fields: [
      { key: "hero_text", label: "Texto de presentación", help: "El párrafo que sale debajo del título grande.", type: "area", rows: 3 },
      { key: "mod_url", label: "Enlace del botón “Download mod”", help: "A dónde lleva el botón de descargar el mod. Si lo dejas vacío se usa el enlace de AfterDav.", type: "text", placeholder: "https://github.com/…" },
      { key: "home_players_count", label: "Jugadores que se ven en la portada", help: "Cuántos jugadores salen en el ranking de la portada (el top).", type: "number", owner: true, min: 3, max: 100, unit: "jugadores" },
      { key: "home_demons_count", label: "Niveles que se ven en la portada", help: "Cuántos niveles salen en cada lista de la portada. El resto se ve con “Ver más”.", type: "number", owner: true, min: 3, max: 100, unit: "niveles" },
      { key: "show_stats", label: "Mostrar los contadores", help: "Las cajitas de la portada con el número de jugadores y de niveles.", type: "toggle", owner: true, on: "Se muestran", off: "Ocultos" },
    ],
  },
  {
    id: "reglas",
    icon: "📜",
    title: "Reglas",
    intro: "Lo que tiene que aceptar la gente para usar la web.",
    fields: [
      { key: "rules_required", label: "Pedir que acepten las reglas", help: "Si está activado, a cada persona nueva le sale la ventana de reglas al entrar. Si lo desactivas, ya no sale sola.", type: "toggle", owner: true, on: "Las piden al entrar", off: "No las piden" },
      { key: "rules_es", label: "Reglas en español", help: "Una regla por línea. Si cambias las reglas, todos las verán de nuevo al entrar.", type: "area", rows: 9 },
      { key: "rules_en", label: "Reglas en inglés", help: "Una regla por línea, en el mismo orden que las de español.", type: "area", rows: 9 },
    ],
  },
  {
    id: "envios",
    icon: "📝",
    title: "Envío de récords",
    intro: "Cómo la gente te manda sus runs para que las revises.",
    fields: [
      { key: "submissions_open", label: "Recibir récords", help: "Si lo cierras, nadie puede mandar récords nuevos hasta que lo abras otra vez.", type: "toggle", owner: true, on: "Abiertos", off: "Cerrados" },
      { key: "max_video_mb", label: "Tamaño máximo del vídeo", help: "Cuántos MB puede pesar un vídeo subido desde el dispositivo (1000 MB = 1 GB). El límite de fábrica es 50 MB (el máximo del plan gratis de Supabase). Para pasar de 50 MB tu proyecto de Supabase debe permitirlo (plan Pro y límite global subido en Storage → Settings).", type: "number", owner: true, min: 1, max: 5000, unit: "MB" },
      { key: "video_required", label: "Pedir vídeo obligatorio", help: "Si está activado, nadie puede enviar sin adjuntar un vídeo o un enlace. Si lo desactivas, pueden enviar sin prueba.", type: "toggle", owner: true, on: "Vídeo obligatorio", off: "Vídeo opcional" },
    ],
  },
  {
    id: "puntos",
    icon: "🎮",
    title: "Runs y puntos",
    intro: "Cómo se ven las runs en el perfil de cada jugador y qué puntos llevan por defecto.",
    fields: [
      { key: "default_run_gives_points", label: "Las runs nuevas dan puntos", help: "Es lo que sale marcado por defecto cuando añades una run. Siempre puedes cambiarlo en cada run.", type: "toggle", owner: true, on: "Dan puntos", off: "No dan puntos" },
      { key: "unrated_default_points", label: "Puntos por defecto de un nivel sin rate", help: "Los puntos que se ponen solos al crear un nivel sin rate nuevo. Luego puedes cambiarlos nivel por nivel.", type: "number", owner: true, min: 0, max: 100000, unit: "puntos" },
      { key: "show_run_dates", label: "Mostrar fechas de las runs", help: "En el perfil del jugador, la fecha en que hizo cada run.", type: "toggle", owner: true, on: "Se muestran", off: "Ocultas" },
      { key: "show_run_videos", label: "Mostrar el botón de vídeo", help: "En el perfil del jugador, el enlace “▶ Vídeo” de cada run.", type: "toggle", owner: true, on: "Se muestra", off: "Oculto" },
    ],
  },
  {
    id: "listas",
    icon: "🏆",
    title: "Listas y apariencia",
    intro: "Cómo se ordenan y se ven las listas, y cómo se ve la web en ordenador.",
    fields: [
      { key: "unrated_sort", label: "Orden de la lista unrated", help: "“points” = más puntos, mejor puesto (si bajas los puntos del Top 1, baja solo). “manual” = tú pones el puesto de cada nivel. También se cambia desde la pestaña Sin rate.", type: "text", owner: true, placeholder: "points o manual" },
      { key: "demon_podium", label: "Resaltar el Top 1-5 de los demons", help: "Oro, plata y bronce para el Top 3, y un resaltado para el 4 y el 5, igual que en el ranking de jugadores.", type: "toggle", owner: true, on: "Resaltado", off: "Normal" },
      { key: "unrated_podium", label: "Resaltar el Top 1-5 de unrated", help: "Lo mismo, pero en la lista de niveles sin rate.", type: "toggle", owner: true, on: "Resaltado", off: "Normal" },
      { key: "demon_banner_top_n", label: "Banners borrosos en el top de demons y unrated", help: "Cuántos niveles del principio de CADA lista (Extreme, Insane, Hard, Medium, Easy y Unrated) usan su imagen como banner borroso. Pon 0 para quitarlos.", type: "number", owner: true, min: 0, max: 50, unit: "niveles" },
      { key: "desktop_two_columns", label: "Portada en dos columnas (ordenador)", help: "En pantallas anchas, jugadores y demons se ven uno al lado del otro. Si lo desactivas se ven uno debajo del otro.", type: "toggle", owner: true, on: "Dos columnas", off: "Una columna" },
      { key: "show_admin_link", label: "Mostrar el enlace “Administración”", help: "El botón del menú de la portada. Si lo ocultas, sigues entrando escribiendo /admin en la dirección.", type: "toggle", owner: true, on: "Visible", off: "Oculto" },
    ],
  },
  {
    id: "cuentas",
    icon: "👤",
    title: "Cuentas y banners",
    intro: "Quién puede crearse una cuenta y quién puede poner banner.",
    fields: [
      { key: "signups_open", label: "Crear cuentas nuevas", help: "Si lo cierras, nadie nuevo puede registrarse. Los que ya tienen cuenta siguen igual.", type: "toggle", owner: true, on: "Abierto", off: "Cerrado" },
      { key: "max_per_ip", label: "Cuentas por persona", help: "Cuántas cuentas puede crear la misma conexión de internet. Sirve para evitar cuentas falsas.", type: "number", owner: true, min: 1, max: 50, unit: "cuentas" },
      { key: "banner_top_n", label: "Jugadores del top que pueden poner banner", help: "Si pones 3, solo el top 1, 2 y 3 pueden poner su banner. Tú siempre puedes ponérselo a quien quieras.", type: "number", owner: true, min: 1, max: 100, unit: "primeros puestos" },
    ],
  },
  {
    id: "estilo",
    icon: "🎨",
    title: "Colores, enlaces y créditos",
    intro: "El color de la web, tus redes y la firma del final de la página.",
    fields: [
      { key: "accent_color", label: "Color principal de la web", help: "Cambia el color de botones y detalles. Vacío = el color original. Cada visitante puede elegir su propio tema desde el engranaje.", type: "color", owner: true },
      { key: "discord_url", label: "Enlace de Discord", help: "Se muestra al final de la página.", type: "text", owner: true, placeholder: "https://discord.gg/…" },
      { key: "youtube_url", label: "Enlace de YouTube", help: "Se muestra al final de la página.", type: "text", owner: true, placeholder: "https://youtube.com/@…" },
      { key: "credits", label: "Créditos", help: "Una línea por crédito. Se muestran al final de la página.", type: "rich", rows: 5 },
    ],
  },
];

const ALL_FIELDS = SECTIONS.flatMap((section) => section.fields);

export function SiteTab({ ctx }: { ctx: Ctx }) {
  const [values, setValues] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState<Settings>(DEFAULT_SETTINGS);
  const [query, setQuery] = useState("");
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const owner = ctx.me.is_owner;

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
        setSaved(next);
      });
  }, [ctx.db]);

  const changed = useMemo(() => ALL_FIELDS.filter((field) => values[field.key] !== saved[field.key]).map((field) => field.key), [values, saved]);
  const dirty = changed.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (key: SettingKey, value: string) => setValues((current) => ({ ...current, [key]: value }));

  const save = () =>
    ctx.run("site", async () => {
      const keys = SETTING_KEYS.filter((key) => {
        const field = ALL_FIELDS.find((item) => item.key === key);
        return owner || !field?.owner;
      });
      const { error } = await ctx.db.from("site_settings").upsert(
        keys.map((key) => ({ key, value: values[key], updated_at: new Date().toISOString(), updated_by: ctx.userId })),
        { onConflict: "key" },
      );
      if (error) throw error;
      setSaved(values);
      return "Ajustes guardados. Ya se ven en la web.";
    });

  const needle = query.trim().toLowerCase();
  const visible = SECTIONS.map((section) => ({
    ...section,
    fields: section.fields.filter((field) => !needle || `${field.label} ${field.help} ${section.title}`.toLowerCase().includes(needle)),
  })).filter((section) => section.fields.length);

  const jump = (id: string) => refs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });

  const control = (field: Field) => {
    const locked = !!field.owner && !owner;
    const value = values[field.key];
    if (field.type === "toggle") {
      const on = value !== "no";
      return (
        <button type="button" role="switch" aria-checked={on} className={`cfg-switch${on ? " on" : ""}`} disabled={locked} onClick={() => set(field.key, on ? "no" : "yes")}>
          <span className="cfg-track" />
          <span className="cfg-state">
            {on ? "Activado" : "Desactivado"}
            <small>{on ? (field.on ?? "Sí") : (field.off ?? "No")}</small>
          </span>
        </button>
      );
    }
    if (field.type === "number") {
      return (
        <div className="cfg-unit">
          <input type="number" inputMode="numeric" min={field.min} max={field.max} value={value} disabled={locked} onChange={(event) => set(field.key, event.target.value)} />
          {field.unit && <span>{field.unit}</span>}
        </div>
      );
    }
    if (field.type === "area") {
      return <textarea rows={field.rows ?? 3} value={value} disabled={locked} onChange={(event) => set(field.key, event.target.value)} />;
    }
    if (field.type === "color") {
      return <ColorField label="" value={value} onChange={(next) => set(field.key, next)} />;
    }
    if (field.type === "rich") {
      return <RichEditor value={value} onChange={(next) => set(field.key, next)} rows={field.rows ?? 5} />;
    }
    return <input value={value} disabled={locked} placeholder={field.placeholder} onChange={(event) => set(field.key, event.target.value)} />;
  };

  return (
    <section className="cfg">
      <div className="section-head">
        <h2>Ajustes del sitio</h2>
        <span>{ALL_FIELDS.length} OPCIONES</span>
      </div>

      <div className="cfg-guide">
        <p>
          <b>Cómo funciona:</b> cambia lo que quieras y al final pulsa <b>Guardar cambios</b> en la barra de abajo. Hasta que no guardes, nada cambia en la web. Las opciones marcadas con 👑 solo las puede cambiar el owner.
        </p>
        <input className="cfg-search" type="search" placeholder="🔍 Buscar un ajuste (ej: reglas, vídeo, color, puntos…)" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="cfg-nav">
          {SECTIONS.map((section) => (
            <button key={section.id} type="button" className={section.fields.some((field) => changed.includes(field.key)) ? "changed" : ""} onClick={() => jump(section.id)}>
              {section.icon} {section.title}
            </button>
          ))}
        </div>
      </div>

      {visible.map((section) => (
        <div className="cfg-section" key={section.id} ref={(node) => { refs.current[section.id] = node; }}>
          <div className="cfg-head">
            <span className="cfg-icon">{section.icon}</span>
            <div>
              <h3>{section.title}</h3>
              <p>{section.intro}</p>
            </div>
          </div>
          <div className="cfg-body">
            {section.fields.map((field) => {
              const locked = !!field.owner && !owner;
              const wide = field.type === "rich" || (field.type === "area" && (field.rows ?? 3) > 4);
              const differs = values[field.key] !== DEFAULT_SETTINGS[field.key] && !["rules_es", "rules_en", "credits", "hero_text"].includes(field.key);
              return (
                <div className={`cfg-row${wide ? " wide" : ""}${changed.includes(field.key) ? " changed" : ""}`} key={field.key}>
                  <div>
                    <div className="cfg-label">
                      {field.label}
                      {field.owner && <span className="cfg-tag owner">👑 SOLO OWNER</span>}
                      {changed.includes(field.key) && <span className="cfg-tag">SIN GUARDAR</span>}
                    </div>
                    <p className="cfg-help">{field.help}</p>
                  </div>
                  <div className="cfg-control">
                    {control(field)}
                    {locked && <span className="cfg-help">🔒 No tienes permiso para cambiar esto.</span>}
                    {!locked && differs && field.type !== "color" && (
                      <button type="button" className="cfg-reset" onClick={() => set(field.key, DEFAULT_SETTINGS[field.key])}>
                        ↺ Volver al valor original
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {!visible.length && <div className="cfg-empty panel">No encontré ningún ajuste con “{query}”. Prueba con otra palabra.</div>}

      <div className={`cfg-bar${dirty ? " dirty" : ""}`}>
        <span>{dirty ? `✏️ Tienes ${changed.length} ${changed.length === 1 ? "cambio" : "cambios"} sin guardar.` : "✅ Todo está guardado."}</span>
        <div className="action-row" style={{ margin: 0 }}>
          {dirty && (
            <button type="button" className="secondary" disabled={ctx.busy === "site"} onClick={() => setValues(saved)}>
              Descartar
            </button>
          )}
          <button type="button" className="primary" disabled={!dirty || ctx.busy === "site"} onClick={save}>
            {ctx.busy === "site" ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </div>
    </section>
  );
}
