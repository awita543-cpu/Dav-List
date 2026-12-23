"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PlayerDetail, type PlayerInfo } from "@/components/Details";
import { CountryLabel } from "@/components/Flag";
import { PlayerName } from "@/components/PlayerName";
import { bannerStyle } from "@/lib/banner";
import { fmtPoints } from "@/lib/points";
import { rowClass } from "@/lib/podium";
import { usePrefs } from "@/lib/prefs";
import { useRemembered } from "@/lib/remember";
import { queryParam } from "@/lib/qol";
import { supabase } from "@/lib/supabase";

type Player = {
  id: string;
  username: string;
  country: string | null;
  country_code: string | null;
  avatar_url: string | null;
  points: number;
  completions: number;
  name_color: string | null;
  description: string | null;
  role_label: string | null;
  role_color: string | null;
  verified: boolean;
  banner_url: string | null;
};

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const prefs = usePrefs();
  const PAGE = prefs.pageSize;
  const [query, setQuery] = useRemembered("players-query", "");
  const [extra, setExtra] = useState(0);
  const shown = PAGE + extra;
  const [countryFilter, setCountryFilter] = useRemembered("players-country", "");
  const [open, setOpen] = useState<PlayerInfo | null>(null);

  useEffect(() => {
    if (queryParam("q")) {
      setQuery(queryParam("q"));
      setCountryFilter("");
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from("player_rankings")
      .select("id,username,country,country_code,avatar_url,points,completions,name_color,description,role_label,role_color,verified,banner_url")
      .then(({ data, error: failure }) => {
        if (failure) setError("No se pudo cargar el ranking.");
        setPlayers((data ?? []) as Player[]);
        setLoading(false);
      });
  }, []);

  const ranked = useMemo(() => players.map((player, index) => ({ ...player, rank: index + 1 })), [players]);
  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return ranked.filter((player) => (!text || player.username.toLowerCase().includes(text)) && (!countryFilter || player.country === countryFilter));
  }, [ranked, query, countryFilter]);
  const countries = useMemo(() => Array.from(new Set(players.map((player) => player.country).filter((name): name is string => !!name))).sort((a, b) => a.localeCompare(b)), [players]);

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">INDEPENDENT GD RANKINGS</div></Link>
        <nav className="nav"><Link href="/">← Inicio</Link><Link href="/demons">Demon List</Link></nav>
      </header>
      <section className="hero">
        <div className="eyebrow">RANKING COMPLETO</div>
        <h1>TODOS LOS <span style={{ color: "var(--accent)" }}>JUGADORES.</span></h1>
      </section>
      <div className="filter-row">
        <div className="field" style={{ flex: 1, minWidth: 200, margin: 0 }}><input placeholder="Buscar jugador…" value={query} onChange={(e) => { setQuery(e.target.value); setExtra(0); }} /></div>
        {countries.length > 1 && (
          <select value={countryFilter} onChange={(e) => { setCountryFilter(e.target.value); setExtra(0); }} aria-label="Filtrar por país">
            <option value="">Todos los países</option>
            {countries.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <span className="muted kbd-hint">{filtered.length} de {ranked.length}</span>
      </div>
      {error && <div className="notice">{error}</div>}
      <div className="big-list" data-list={prefs.viewPlayers}>
        {loading ? <div className="empty panel">Cargando…</div> : filtered.slice(0, shown).map((player) => (
          <article
            className={`big-card ${rowClass(player.rank, player.banner_url)}`}
            style={bannerStyle(player.banner_url)}
            key={player.id}
            tabIndex={0}
            onClick={() => setOpen(player)}
            onKeyDown={(event) => { if (event.key === "Enter") setOpen(player); }}
          >
            <span className="big-rank">#{String(player.rank).padStart(2, "0")}</span>
            <div className="avatar-wrap">
              {player.avatar_url ? <img className="big-avatar" src={player.avatar_url} alt="" /> : <span className="big-avatar blank">{player.username.slice(0, 1).toUpperCase()}</span>}
              {player.rank <= 3 && <span className="medal">{player.rank}</span>}
            </div>
            <div className="big-body">
              <h3><PlayerName name={player.username} color={player.name_color} roleLabel={player.role_label} roleColor={player.role_color} verified={player.verified} /></h3>
              <div className="muted big-meta"><CountryLabel code={player.country_code} name={player.country} /><span>{player.completions} completaciones</span></div>
              {player.description && <p>{player.description}</p>}
            </div>
            <div className="big-points">{fmtPoints(player.points)}<small>PUNTOS</small></div>
          </article>
        ))}
        {!loading && !filtered.length && <div className="empty panel">No hay jugadores.</div>}
      </div>
      {filtered.length > shown && <div className="more-row"><button className="more-btn" onClick={() => setExtra(extra + PAGE)}>Mostrar más ({filtered.length - shown} restantes)</button></div>}
      <PlayerDetail player={open} onClose={() => setOpen(null)} />
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
