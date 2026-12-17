"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { errorMessage } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { AddTab } from "./AddTab";
import { DemonsTab } from "./Demons";
import { Inbox } from "./Inbox";
import { PlayersTab } from "./Players";
import type { Completion, Ctx, Demon, Player, Ranked, Submission, VideoLinks } from "./types";

type Tab = "inbox" | "players" | "demons" | "add";

type Flash = { kind: "ok" | "error"; text: string };

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState<Tab>("inbox");
  const [busy, setBusy] = useState("");
  const [flash, setFlash] = useState<Flash | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [demons, setDemons] = useState<Demon[]>([]);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [rankings, setRankings] = useState<Ranked[]>([]);
  const [videoLinks, setVideoLinks] = useState<Record<string, VideoLinks>>({});

  const ok = useCallback((text: string) => setFlash({ kind: "ok", text }), []);
  const fail = useCallback((text: string) => setFlash({ kind: "error", text }), []);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(timer);
  }, [flash]);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [subs, pls, dms, cmp, rnk] = await Promise.all([
      supabase.from("submissions").select("*").order("submitted_at", { ascending: false }),
      supabase
        .from("players")
        .select("id,username,country,country_code,manual_points,avatar_url,is_banned")
        .order("username"),
      supabase.from("demons").select("id,name,position,creator,points,image_url,is_active").order("position"),
      supabase.from("completions").select("player_id,demon_id").eq("status", "approved"),
      supabase
        .from("player_rankings")
        .select("id,username,points,completions")
        .order("points", { ascending: false })
        .order("completions", { ascending: false })
        .order("username", { ascending: true }),
    ]);
    const failed = [subs, pls, dms, cmp, rnk].find((result) => result.error);
    if (failed?.error) {
      fail(`No se pudieron cargar los datos: ${failed.error.message}. Ejecuta el archivo supabase/schema.sql actualizado en Supabase.`);
      return;
    }
    const submissionRows = (subs.data ?? []) as Submission[];
    setSubmissions(submissionRows);
    setPlayers((pls.data ?? []) as Player[]);
    setDemons((dms.data ?? []) as Demon[]);
    setCompletions((cmp.data ?? []) as Completion[]);
    setRankings(((rnk.data ?? []) as Ranked[]).map((row) => ({ ...row, points: Number(row.points) })));

    const links: Record<string, VideoLinks> = {};
    await Promise.all(
      submissionRows
        .filter((item) => item.video_path)
        .map(async (item) => {
          const path = item.video_path as string;
          const extension = path.split(".").pop() || "mp4";
          const fileName = `${item.player_name}-${item.demon_name}.${extension}`.replace(/[^a-zA-Z0-9._-]/g, "_");
          const [play, download] = await Promise.all([
            supabase.storage.from("dav-media").createSignedUrl(path, 7200),
            supabase.storage.from("dav-media").createSignedUrl(path, 7200, { download: fileName }),
          ]);
          if (play.data?.signedUrl && download.data?.signedUrl) {
            links[item.id] = { play: play.data.signedUrl, download: download.data.signedUrl };
          }
        }),
    );
    setVideoLinks(links);
  }, [fail]);

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    async function verify() {
      if (!supabase || !session) {
        setAuthorized(false);
        setChecking(false);
        return;
      }
      const { data, error } = await supabase.from("staff").select("user_id").eq("user_id", session.user.id).maybeSingle();
      const allowed = !error && !!data;
      setAuthorized(allowed);
      setChecking(false);
      if (allowed) await load();
    }
    verify();
  }, [session, load]);

  const run = useCallback(
    async (key: string, job: () => Promise<string | void>) => {
      setBusy(key);
      try {
        const text = await job();
        await load();
        if (text) ok(text);
      } catch (error) {
        fail(errorMessage(error));
      } finally {
        setBusy("");
      }
    },
    [load, ok, fail],
  );

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError(error.message);
  }

  const ctx: Ctx | null =
    supabase && session ? { db: supabase, userId: session.user.id, busy, run, fail } : null;
  const pending = submissions.filter((item) => item.status === "pending").length;

  const tabs: { id: Tab; label: string }[] = [
    { id: "inbox", label: `Bandeja${pending ? ` (${pending})` : ""}` },
    { id: "players", label: "Jugadores" },
    { id: "demons", label: "Demons" },
    { id: "add", label: "Añadir" },
  ];

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">
          DAV<span>.</span>LIST
          <div className="kicker">ADMINISTRATION</div>
        </Link>
        <nav className="nav">
          <Link href="/">← Página pública</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">PRIVATE CONTROL PANEL</div>
        <h1>
          ADMIN<span style={{ color: "var(--accent)" }}>ISTRACIÓN.</span>
        </h1>
        <p>Revisa récords y administra jugadores, niveles, fotos, países y puntos desde un solo lugar.</p>
      </section>

      {!supabase ? (
        <div className="notice">Configura Supabase primero.</div>
      ) : !session ? (
        <div className="form-card" style={{ maxWidth: 430 }}>
          <h3>Acceso de administradores</h3>
          <form onSubmit={login}>
            <div className="field">
              <label>CORREO</label>
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="field">
              <label>CONTRASEÑA</label>
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
            <button className="primary">Iniciar sesión</button>
            {loginError && <div className="error">{loginError}</div>}
          </form>
        </div>
      ) : checking ? (
        <div className="notice">Verificando permisos…</div>
      ) : !authorized || !ctx ? (
        <div className="error">
          Esta cuenta no está autorizada como administradora.{" "}
          <button className="secondary" onClick={() => supabase.auth.signOut()}>
            Cerrar sesión
          </button>
        </div>
      ) : (
        <>
          <div className="notice">Sesión autorizada: {session.user.email}</div>
          <div className="tabs" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                className={`tab${tab === item.id ? " on" : ""}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "inbox" && (
            <Inbox ctx={ctx} submissions={submissions} players={players} demons={demons} videoLinks={videoLinks} />
          )}
          {tab === "players" && <PlayersTab ctx={ctx} players={players} rankings={rankings} />}
          {tab === "demons" && <DemonsTab ctx={ctx} demons={demons} players={players} completions={completions} />}
          {tab === "add" && <AddTab ctx={ctx} />}

          <div className="top-gap">
            <button className="secondary" onClick={() => supabase.auth.signOut()}>
              Cerrar sesión
            </button>
          </div>
        </>
      )}

      {flash && (
        <div className={`toast ${flash.kind}`} role="status" onClick={() => setFlash(null)}>
          {flash.text}
        </div>
      )}

      <footer className="footer">
        <span>DAV LIST · ADMIN</span>
        <span>STAFF ACCESS ONLY</span>
      </footer>
    </main>
  );
}
