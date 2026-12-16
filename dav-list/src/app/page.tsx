"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Player = { id: string; username: string; country: string | null; points: number };
type Demon = { id: string; position: number; name: string; creator: string | null; points: number };

export default function Home() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [demons, setDemons] = useState<Demon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      if (!supabase) { setLoading(false); return; }
      const [p, d] = await Promise.all([
        supabase.from("player_rankings").select("id,username,country,points").limit(10),
        supabase.from("demons").select("id,position,name,creator,points").eq("is_active", true).order("position").limit(10)
      ]);
      if (p.error || d.error) setError("Could not load rankings. Check your Supabase setup and SQL schema.");
      setPlayers((p.data ?? []) as Player[]);
      setDemons((d.data ?? []) as Demon[]);
      setLoading(false);
    }
    load();
  }, []);

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">INDEPENDENT GD RANKINGS</div></Link>
        <nav className="nav"><a className="active" href="#players">Players</a><a href="#demons">Demon List</a><Link href="/admin">Admin</Link></nav>
      </header>
      <section className="hero">
        <div className="eyebrow">GEOMETRY DASH · COMPETITIVE RANKINGS</div>
        <h1>THE PLAYER <span style={{color:"var(--accent)"}}>RANKING.</span></h1>
        <p>An independent leaderboard for Geometry Dash players, built around verified completions and a transparent points system.</p>
      </section>
      <section className="stats">
        <div className="stat"><span>RANKED PLAYERS</span><strong>{loading ? "—" : players.length}</strong></div>
        <div className="stat"><span>LISTED DEMONS</span><strong>{loading ? "—" : demons.length}</strong></div>
        <div className="stat"><span>SCORING</span><strong>POINTS</strong></div>
      </section>
      {!supabase && <div className="notice">Database not connected yet. Add your Supabase URL and anon key to <code>.env.local</code>, then run the SQL setup included with this project.</div>}
      {error && <div className="notice">{error}</div>}
      <section id="players">
        <div className="section-head"><h2>Player Rankings</h2><span>TOP 10 · BY POINTS</span></div>
        <div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>PLAYER</th><th className="hide-mobile">COUNTRY</th><th style={{textAlign:"right"}}>POINTS</th></tr></thead><tbody>
          {loading ? <tr><td colSpan={4} className="empty">Loading rankings…</td></tr> : players.length ? players.map((p,i)=><tr key={p.id}><td className="rank">{String(i+1).padStart(2,"0")}</td><td><strong>{p.username}</strong></td><td className="muted hide-mobile">{p.country || "—"}</td><td className="points">{Number(p.points).toLocaleString("en-US")}</td></tr>) : <tr><td colSpan={4} className="empty">No ranked players yet.</td></tr>}
        </tbody></table></div>
      </section>
      <section id="demons">
        <div className="section-head"><h2>Demon List</h2><span>TOP 10 · HARDEST LEVELS</span></div>
        <div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>LEVEL</th><th className="hide-mobile">CREATOR</th><th style={{textAlign:"right"}}>POINTS</th></tr></thead><tbody>
          {loading ? <tr><td colSpan={4} className="empty">Loading list…</td></tr> : demons.length ? demons.map(d=><tr key={d.id}><td className="rank">{String(d.position).padStart(2,"0")}</td><td><strong>{d.name}</strong></td><td className="muted hide-mobile">{d.creator || "—"}</td><td className="points">{Number(d.points).toLocaleString("en-US")}</td></tr>) : <tr><td colSpan={4} className="empty">No demons added yet.</td></tr>}
        </tbody></table></div>
      </section>
      <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
    </main>
  );
}
