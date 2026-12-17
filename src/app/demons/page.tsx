"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { safeColor } from "@/lib/perms";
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
};

const PAGE = 20;

export default function DemonsPage() {
  const [demons, setDemons] = useState<Demon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from("demons")
      .select("id,position,name,creator,points,image_url,name_color,creator_color,description")
      .eq("is_active", true)
      .order("position")
      .then(({ data, error: failure }) => {
        if (failure) setError("No se pudo cargar la lista.");
        setDemons((data ?? []) as Demon[]);
        setLoading(false);
      });
  }, []);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return text ? demons.filter((demon) => `${demon.name} ${demon.creator ?? ""}`.toLowerCase().includes(text)) : demons;
  }, [demons, query]);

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
      <div className="field"><input placeholder="Buscar nivel o creador…" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} /></div>
      {error && <div className="notice">{error}</div>}
      <div className="big-list">
        {loading ? <div className="empty panel">Cargando…</div> : filtered.slice(0, shown).map((demon) => (
          <article className="big-card demon" key={demon.id}>
            <span className="big-rank">#{String(demon.position).padStart(2, "0")}</span>
            {demon.image_url ? <img className="big-thumb" src={demon.image_url} alt="" /> : <span className="big-thumb blank">◆</span>}
            <div className="big-body">
              <h3><strong style={{ color: safeColor(demon.name_color) }}>{demon.name}</strong></h3>
              <div className="muted big-meta"><span>por <span style={{ color: safeColor(demon.creator_color) }}>{demon.creator || "—"}</span></span></div>
              {demon.description ? <p>{demon.description}</p> : <p className="muted">Sin descripción.</p>}
            </div>
            <div className="big-points">{Number(demon.points).toLocaleString("es-CO")}<small>PUNTOS</small></div>
          </article>
        ))}
        {!loading && !filtered.length && <div className="empty panel">No hay niveles.</div>}
      </div>
      {filtered.length > shown && <div className="more-row"><button className="more-btn" onClick={() => setShown(shown + PAGE)}>Mostrar más ({filtered.length - shown} restantes)</button></div>}
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
