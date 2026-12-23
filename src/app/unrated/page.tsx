"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { UnratedDetail, type UnratedLevel } from "@/components/UnratedDetail";
import { bannerStyle } from "@/lib/banner";
import { demonBannerTop, useBlurred } from "@/lib/blur";
import { fmtPoints } from "@/lib/points";
import { savePrefs, usePrefs, type ListView } from "@/lib/prefs";
import { queryParam, readFavs, toggleFav, UNRATED_FAV_KEY } from "@/lib/qol";
import { useRemembered } from "@/lib/remember";
import { useSiteSettings } from "@/lib/site";
import { supabase } from "@/lib/supabase";
import { sortUnrated } from "@/lib/unrated";

const VIEWS: { value: ListView; label: string }[] = [
  { value: "cards", label: "Tarjetas" },
  { value: "rows", label: "Filas" },
  { value: "grid", label: "Cuadrícula" },
];

export default function UnratedPage() {
  const settings = useSiteSettings();
  const prefs = usePrefs();
  const [raw, setRaw] = useState<UnratedLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useRemembered("unrated-query", "");
  const [sort, setSort] = useRemembered("unrated-sort", "list");
  const [onlyFavs, setOnlyFavs] = useRemembered("unrated-favs", false);
  const [favs, setFavs] = useState<string[]>([]);
  const [extra, setExtra] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    setFavs(readFavs(UNRATED_FAV_KEY));
    if (queryParam("q")) {
      setQuery(queryParam("q"));
      setOnlyFavs(false);
    }
  }, [setQuery, setOnlyFavs]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from("unrated_levels")
      .select("id,name,creator,image_url,description,points,position")
      .order("position")
      .then(({ data, error: failure }) => {
        if (failure) setError("No se pudo cargar la lista.");
        setRaw((data ?? []).map((row) => ({ ...(row as UnratedLevel), position: Number((row as { position?: number }).position ?? 0) })));
        setLoading(false);
      });
  }, []);

  const levels = useMemo(() => sortUnrated(raw, settings.unrated_sort).map((level, index) => ({ ...level, rank: index + 1 })), [raw, settings.unrated_sort]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    const list = levels.filter((level) => (!onlyFavs || favs.includes(level.id)) && (!text || `${level.name} ${level.creator ?? ""}`.toLowerCase().includes(text)));
    if (sort === "points") list.sort((a, b) => Number(b.points) - Number(a.points) || a.rank - b.rank);
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "creator") list.sort((a, b) => (a.creator ?? "").localeCompare(b.creator ?? "") || a.rank - b.rank);
    return list;
  }, [levels, query, onlyFavs, favs, sort]);

  const podiumOn = settings.unrated_podium !== "no";
  const bannerN = demonBannerTop(settings.demon_banner_top_n);
  const blurred = useBlurred(levels.slice(0, bannerN).map((level) => level.image_url));
  const maxPoints = Math.max(0, ...levels.map((level) => Number(level.points)));
  const shown = prefs.pageSize + extra;
  const openIndex = filtered.findIndex((level) => level.id === openId);

  return (
    <main className="shell unrated">
      <header className="topbar">
        <Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">INDEPENDENT GD RANKINGS</div></Link>
        <nav className="nav">
          <Link href="/">← Inicio</Link>
          <Link href="/#players">Jugadores</Link>
          <Link href="/demons">Demon List</Link>
          <Link href="/#submit">Enviar récord</Link>
          <Link href="/cuenta">Mi cuenta</Link>
        </nav>
      </header>

      <section className="ur-hero">
        <div className="eyebrow">NIVELES SIN RATE</div>
        <h1>LISTA <span>UNRATED.</span></h1>
        <div className="ur-stats">
          <div><strong>{loading ? "—" : levels.length}</strong><small>niveles</small></div>
          <div><strong>{loading ? "—" : new Set(levels.map((level) => level.creator).filter(Boolean)).size}</strong><small>creadores</small></div>
          <div><strong>{loading ? "—" : fmtPoints(maxPoints)}</strong><small>máx. puntos</small></div>
        </div>
      </section>

      <div className="ur-tools">
        <input className="ur-search" type="search" placeholder="Buscar nivel o creador…" aria-label="Buscar nivel o creador" value={query} onChange={(event) => { setQuery(event.target.value); setExtra(0); }} />
        <select value={sort} aria-label="Ordenar" onChange={(event) => setSort(event.target.value)}>
          <option value="list">Orden de la lista</option>
          <option value="points">Más puntos</option>
          <option value="name">Nombre A-Z</option>
          <option value="creator">Creador A-Z</option>
        </select>
        <div className="seg" role="group" aria-label="Vista">
          {VIEWS.map((view) => (
            <button type="button" key={view.value} aria-pressed={prefs.viewUnrated === view.value} className={prefs.viewUnrated === view.value ? "on" : ""} onClick={() => savePrefs({ viewUnrated: view.value })}>{view.label}</button>
          ))}
        </div>
        <button type="button" className={`tab${onlyFavs ? " on" : ""}`} aria-pressed={onlyFavs} onClick={() => { setOnlyFavs(!onlyFavs); setExtra(0); }}>★ Favoritos ({favs.length})</button>
        <button type="button" className="tab" disabled={!filtered.length} onClick={() => setOpenId(filtered[Math.floor(Math.random() * filtered.length)].id)}>🎲 Al azar</button>
      </div>

      {error && <div className="notice">{error}</div>}

      <ol className="ur-list" data-list={prefs.viewUnrated}>
        {loading && <li className="ur-empty">Cargando…</li>}
        {!loading && filtered.slice(0, shown).map((level, index) => {
          const cover = level.image_url && level.rank <= bannerN ? (blurred[level.image_url] ?? level.image_url) : null;
          const fav = favs.includes(level.id);
          const style = { ...bannerStyle(cover), "--pct": `${maxPoints ? (Number(level.points) / maxPoints) * 100 : 0}%`, "--i": Math.min(index, 12) } as CSSProperties;
          return (
            <li key={level.id} className={`ur-card${podiumOn && level.rank <= 3 ? ` top top${level.rank}` : ""}${cover ? " art has-banner" : ""}`} style={style}>
              <button type="button" className="ur-open" aria-label={`Ver ficha de ${level.name}`} onClick={() => setOpenId(level.id)} />
              <b className="ur-rank">#{level.rank}</b>
              {level.image_url ? <img className="ur-thumb" src={level.image_url} alt="" loading="lazy" /> : <span className="ur-thumb blank">◆</span>}
              <div className="ur-body">
                <h3>{level.name}</h3>
                {level.creator && <small className="ur-creator">por {level.creator}</small>}
                {level.description && <p>{level.description}</p>}
              </div>
              {Number(level.points) > 0 && <div className="ur-points">{fmtPoints(level.points)}<small>puntos</small></div>}
              <button type="button" className={`ur-fav${fav ? " on" : ""}`} aria-label={fav ? "Quitar de favoritos" : "Añadir a favoritos"} aria-pressed={fav} onClick={() => setFavs(toggleFav(level.id, UNRATED_FAV_KEY))}>{fav ? "★" : "☆"}</button>
            </li>
          );
        })}
        {!loading && !filtered.length && <li className="ur-empty">{raw.length ? "Ningún nivel coincide con tu búsqueda." : "Todavía no hay niveles unrated."}</li>}
      </ol>

      {filtered.length > shown && <div className="more-row"><button type="button" className="more-btn" onClick={() => setExtra(extra + prefs.pageSize)}>Mostrar más ({filtered.length - shown} restantes)</button></div>}

      <UnratedDetail
        level={openIndex >= 0 ? filtered[openIndex] : null}
        onClose={() => setOpenId(null)}
        onPrev={openIndex > 0 ? () => setOpenId(filtered[openIndex - 1].id) : undefined}
        onNext={openIndex >= 0 && openIndex < filtered.length - 1 ? () => setOpenId(filtered[openIndex + 1].id) : undefined}
      />
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
