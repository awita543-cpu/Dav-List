"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DemonDetail, type DemonInfo } from "@/components/Details";
import { DIFFICULTIES, diffInfo, isDifficulty } from "@/lib/difficulty";
import { fmtPoints } from "@/lib/points";
import { safeColor } from "@/lib/perms";
import { bannerStyle } from "@/lib/banner";
import { demonBannerTop, useBlurred } from "@/lib/blur";
import { levelClass } from "@/lib/podium";
import { useSiteSettings } from "@/lib/site";
import { usePrefs, readPrefs } from "@/lib/prefs";
import { useRemembered } from "@/lib/remember";
import { FAV_EVENT, queryParam, readFavs, toggleFav } from "@/lib/qol";
import { supabase } from "@/lib/supabase";

type Demon = {
  id: string;
  position: number;
  name: string;
  creator: string | null;
  points: number;
  image_url: string | null;
  name_color: string | null;
  creator_color: string | null;
  description: string | null;
  difficulty: string;
};

export default function DemonsPage() {
  const settings = useSiteSettings();
  const podiumOn = settings.demon_podium !== "no";
  const [demons, setDemons] = useState<Demon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const prefs = usePrefs();
  const PAGE = prefs.pageSize;
  const [query, setQuery] = useRemembered("demons-query", "");
  const [extra, setExtra] = useState(0);
  const shown = PAGE + extra;
  const [tab, setTab] = useRemembered("demons-tab", "extreme");
  const [open, setOpen] = useState<DemonInfo | null>(null);
  const [favs, setFavs] = useState<string[]>([]);
  const [onlyFavs, setOnlyFavs] = useRemembered("demons-favs", false);

  useEffect(() => {
    if (queryParam("q")) {
      setQuery(queryParam("q"));
      setOnlyFavs(false);
    }
    setFavs(readFavs());
    const sync = () => setFavs(readFavs());
    window.addEventListener(FAV_EVENT, sync);
    return () => window.removeEventListener(FAV_EVENT, sync);
  }, []);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("d");
    const preferred = readPrefs().demonTab;
    if (isDifficulty(wanted)) setTab(wanted);
    else if (preferred) setTab(preferred);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from("demons")
      .select("id,position,name,creator,points,image_url,name_color,creator_color,description,difficulty")
      .eq("is_active", true)
      .order("position")
      .then(({ data, error: failure }) => {
        if (failure) setError("No se pudo cargar la lista.");
        setDemons((data ?? []) as Demon[]);
        setLoading(false);
      });
  }, []);

  const positions = useMemo(() => new Map(demons.filter((demon) => demon.difficulty === tab).map((demon, index) => [demon.id, index + 1])), [demons, tab]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    const list = demons.filter((demon) => demon.difficulty === tab && (!onlyFavs || favs.includes(demon.id)));
    return text ? list.filter((demon) => `${demon.name} ${demon.creator ?? ""}`.toLowerCase().includes(text)) : list;
  }, [demons, query, tab, onlyFavs, favs]);

  const bannerN = demonBannerTop(settings.demon_banner_top_n);
  const topCovers = useMemo(() => demons.filter((demon) => demon.difficulty === tab && (positions.get(demon.id) ?? 99) <= bannerN).map((demon) => demon.image_url), [demons, tab, positions, bannerN]);
  const blurred = useBlurred(topCovers);

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">INDEPENDENT GD RANKINGS</div></Link>
        <nav className="nav"><Link href="/">← Inicio</Link><Link href="/jugadores">Jugadores</Link></nav>
      </header>
      <section className="hero">
        <div className="eyebrow">DEMON LIST COMPLETA</div>
        <h1>TODOS LOS <span style={{ color: "var(--accent)" }}>DEMONS.</span></h1>
      </section>
      <div className="tabs">
        {DIFFICULTIES.map((item) => (
          <button type="button" key={item.value} className={`tab${tab === item.value ? " on" : ""}`} onClick={() => { setTab(item.value); setExtra(0); }}>
            {item.label} ({demons.filter((demon) => demon.difficulty === item.value).length})
          </button>
        ))}
      </div>
      <div className="filter-row">
        <div className="field" style={{ flex: 1, minWidth: 200, margin: 0 }}><input placeholder="Buscar nivel o creador…" value={query} onChange={(e) => { setQuery(e.target.value); setExtra(0); }} /></div>
        <button type="button" className={`tab${onlyFavs ? " on" : ""}`} onClick={() => { setOnlyFavs(!onlyFavs); setExtra(0); }}>★ Favoritos ({favs.length})</button>
      </div>
      {error && <div className="notice">{error}</div>}
      <div className="big-list" data-list={prefs.viewDemons}>
        {loading ? <div className="empty panel">Cargando…</div> : filtered.slice(0, shown).map((demon) => {
          const rank = positions.get(demon.id) ?? 0;
          const cover = demon.image_url && rank <= bannerN ? (blurred[demon.image_url] ?? demon.image_url) : null;
          return (
            <article
              className={`big-card demon ${levelClass(rank, podiumOn, cover)}`}
              style={bannerStyle(cover)}
              key={demon.id}
              tabIndex={0}
              onClick={() => setOpen({ ...demon, rank })}
              onKeyDown={(event) => { if (event.key === "Enter") setOpen({ ...demon, rank }); }}
            >
              <span className="big-rank">#{String(rank).padStart(2, "0")}</span>
              <div className="avatar-wrap">
                {demon.image_url ? <img className="big-thumb" src={demon.image_url} alt="" /> : <span className="big-thumb blank">◆</span>}
                {podiumOn && rank <= 3 && <span className="medal">{rank}</span>}
              </div>
              <div className="big-body">
                <h3><strong style={{ color: safeColor(demon.name_color) }}>{demon.name}</strong><span className="diff-badge" style={{ color: diffInfo(demon.difficulty).color, borderColor: diffInfo(demon.difficulty).color }}>{diffInfo(demon.difficulty).label}</span></h3>
                {demon.creator && <div className="muted big-meta"><span>por <span style={{ color: safeColor(demon.creator_color) }}>{demon.creator}</span></span></div>}
                {demon.description && <p>{demon.description}</p>}
              </div>
              <button
                type="button"
                className={`fav-btn${favs.includes(demon.id) ? " on" : ""}`}
                aria-label={favs.includes(demon.id) ? "Quitar de favoritos" : "Añadir a favoritos"}
                aria-pressed={favs.includes(demon.id)}
                onClick={(event) => { event.stopPropagation(); setFavs(toggleFav(demon.id)); }}
                onKeyDown={(event) => event.stopPropagation()}
              >{favs.includes(demon.id) ? "★" : "☆"}</button>
              <div className="big-points">{fmtPoints(demon.points)}<small>PUNTOS</small></div>
            </article>
          );
        })}
        {!loading && !filtered.length && <div className="empty panel">{onlyFavs ? "Aún no tienes favoritos en esta lista." : "No hay niveles en esta lista."}</div>}
      </div>
      {filtered.length > shown && <div className="more-row"><button className="more-btn" onClick={() => setExtra(extra + PAGE)}>Mostrar más ({filtered.length - shown} restantes)</button></div>}
      <DemonDetail demon={open} onClose={() => setOpen(null)} />
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
