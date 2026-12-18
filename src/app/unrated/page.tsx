"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fmtPoints } from "@/lib/points";
import { supabase } from "@/lib/supabase";

type Level = { id: string; name: string; creator: string | null; image_url: string | null; description: string | null; points: number };

export default function UnratedPage() {
  const [levels, setLevels] = useState<Level[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from("unrated_levels")
      .select("id,name,creator,image_url,description,points")
      .order("position")
      .then(({ data }) => {
        setLevels((data ?? []) as Level[]);
        setLoading(false);
      });
  }, []);

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">INDEPENDENT GD RANKINGS</div></Link>
        <nav className="nav"><Link href="/">← Inicio</Link><Link href="/demons">Demon List</Link></nav>
      </header>
      <section className="hero">
        <div className="eyebrow">NIVELES SIN RATE</div>
        <h1>LISTA <span style={{ color: "var(--accent)" }}>UNRATED.</span></h1>
      </section>
      <div className="big-list">
        {loading ? <div className="empty panel">Cargando…</div> : levels.map((level, index) => (
          <article className="big-card" key={level.id}>
            <span className="big-rank">#{String(index + 1).padStart(2, "0")}</span>
            {level.image_url ? <img className="big-thumb" src={level.image_url} alt="" /> : <span className="big-avatar blank">◆</span>}
            <div className="big-body">
              <h3>{level.name}</h3>
              {level.creator && <div className="muted big-meta"><span>{level.creator}</span></div>}
              {level.description && <p>{level.description}</p>}
            </div>
            {Number(level.points) > 0 && <div className="big-points">{fmtPoints(level.points)}<small>PUNTOS</small></div>}
          </article>
        ))}
        {!loading && !levels.length && <div className="empty panel">Todavía no hay niveles unrated.</div>}
      </div>
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
