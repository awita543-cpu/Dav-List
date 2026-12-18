"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { fmtPoints } from "@/lib/points";
import { bannerStyle } from "@/lib/banner";
import { demonBannerTop, useBlurred } from "@/lib/blur";
import { rowClass } from "@/lib/podium";
import { useSiteSettings } from "@/lib/site";
import { supabase } from "@/lib/supabase";
import { sortUnrated } from "@/lib/unrated";

type Level = { position: number; id: string; name: string; creator: string | null; image_url: string | null; description: string | null; points: number };

export default function UnratedPage() {
  const settings = useSiteSettings();
  const [raw, setRaw] = useState<Level[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from("unrated_levels")
      .select("id,name,creator,image_url,description,points,position")
      .order("position")
      .then(({ data }) => {
        setRaw((data ?? []).map((row) => ({ ...(row as Level), position: Number((row as { position?: number }).position ?? 0) })) as Level[]);
        setLoading(false);
      });
  }, []);

  const levels = useMemo(() => sortUnrated(raw, settings.unrated_sort), [raw, settings.unrated_sort]);
  const podiumOn = settings.unrated_podium !== "no";
  const bannerN = demonBannerTop(settings.demon_banner_top_n);
  const blurred = useBlurred(levels.slice(0, bannerN).map((level) => level.image_url));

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
        {loading ? <div className="empty panel">Cargando…</div> : levels.map((level, index) => {
          const rank = index + 1;
          const cover = level.image_url && rank <= bannerN ? (blurred[level.image_url] ?? level.image_url) : null;
          const cls = `${podiumOn ? rowClass(rank, cover) : cover ? "has-banner" : ""}${cover ? " has-blur" : ""}`;
          return (
            <article className={`big-card level ${cls}`} style={bannerStyle(cover)} key={level.id}>
              <span className="big-rank">#{String(rank).padStart(2, "0")}</span>
              <div className="avatar-wrap">
                {level.image_url ? <img className="big-thumb" src={level.image_url} alt="" /> : <span className="big-thumb blank">◆</span>}
                {podiumOn && rank <= 3 && <span className="medal">{rank}</span>}
              </div>
              <div className="big-body">
                <h3>{level.name}</h3>
                {level.creator && <div className="muted big-meta"><span>{level.creator}</span></div>}
                {level.description && <p>{level.description}</p>}
              </div>
              {Number(level.points) > 0 && <div className="big-points">{fmtPoints(level.points)}<small>PUNTOS</small></div>}
            </article>
          );
        })}
        {!loading && !levels.length && <div className="empty panel">Todavía no hay niveles unrated.</div>}
      </div>
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
