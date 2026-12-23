"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { errorMessage } from "@/lib/format";
import { banActive, banText, safeColor, type PermKey, type StaffMe } from "@/lib/perms";
import { supabase } from "@/lib/supabase";
import { AccountsTab } from "./Accounts";
import { AddTab } from "./AddTab";
import { DemonsTab } from "./Demons";
import { Inbox } from "./Inbox";
import { PlayersTab } from "./Players";
import { MessagesTab } from "./MessagesTab";
import { OwnerTab } from "./OwnerTab";
import { AfterDavTab } from "./AfterDav";
import { SiteTab } from "./Site";
import { TeamTab } from "./Team";
import { UnratedTab } from "./Unrated";
import type { Completion, Ctx, Demon, Player, Ranked, Submission, UnratedLevel, VideoLinks } from "./types";

type Tab = "inbox" | "players" | "demons" | "add" | "team" | "accounts" | "site" | "unrated" | "owner" | "messages" | "afterdav";

const TAB_HELP: Record<Tab, string> = {
  inbox: "Aquí llegan los récords que envía la gente. Mira el vídeo y pulsa Aprobar o Rechazar.",
  players: "Aquí ves a todos los jugadores. Pulsa uno para cambiarle foto, país, puntos, runs o banearlo.",
  demons: "Aquí están los niveles de la Demon List (Extreme, Insane, Hard, Medium y Easy). Pulsa uno para editarlo o ponerle completaciones.",
  add: "Aquí creas un jugador nuevo o un nivel nuevo.",
  team: "Aquí eliges quién es administrador y qué puede hacer cada uno.",
  accounts: "Aquí manejas las cuentas de los jugadores: contraseñas, correos y a qué jugador pertenece cada cuenta.",
  site: "Aquí cambias cómo se ve y cómo funciona la web: textos, reglas, enlaces y opciones. Nada se guarda hasta que pulses Guardar.",
  unrated: "Aquí está la lista de niveles sin rate. Puedes ponerles puntos y marcar quién los completó.",
  afterdav: "Códigos, membresías y rangos de AfterDav.",
  owner: "Tu centro de mando: resumen, controles rápidos, puntos masivos, exportaciones, historial y zona peligrosa.",
  messages: "Escribe a los usuarios, regálales puntos, fotos o vídeos, lee todos los mensajes privados y silencia a quien haga falta.",
};

type Flash = { kind: "ok" | "error"; text: string };

export default function Admin() {
  const db = supabase;
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<StaffMe | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [tab, setTabState] = useState<Tab>("inbox");
  const setTab = useCallback((next: Tab) => {
    setTabState(next);
    try {
      localStorage.setItem("dav-admin-tab", next);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("dav-admin-tab");
      if (saved) setTabState(saved as Tab);
    } catch {}
  }, []);
  const [busy, setBusy] = useState("");
  const [flash, setFlash] = useState<Flash | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [demons, setDemons] = useState<Demon[]>([]);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [unrated, setUnrated] = useState<UnratedLevel[]>([]);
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
    if (!db) return;
    const [subs, pls, dms, cmp, rnk, unr] = await Promise.all([
      db.from("submissions").select("*").order("submitted_at", { ascending: false }),
      db
        .from("players")
        .select("id,username,country,country_code,manual_points,avatar_url,is_banned,ban_until,ban_reason,created_by,name_color,description,lock_avatar,lock_name,banner_url,lock_banner")
        .order("username"),
      db.from("demons").select("id,name,position,creator,points,image_url,is_active,name_color,creator_color,description,difficulty").order("position"),
      db.from("completions").select("id,player_id,demon_id,unrated_id,gives_points,points_override,progress,progress_from,video_url,status,played_from,played_to"),
      db
        .from("player_rankings")
        .select("id,username,points,completions")
        .order("points", { ascending: false })
        .order("completions", { ascending: false })
        .order("username", { ascending: true }),
      db.from("unrated_levels").select("id,name,creator,position,image_url,description,points").order("position").order("created_at"),
    ]);
    const failed = [subs, pls, dms, cmp, rnk, unr].find((result) => result.error);
    if (failed?.error) {
      fail(`No se pudieron cargar los datos: ${failed.error.message}. Ejecuta el archivo supabase/schema.sql actualizado en Supabase.`);
      return;
    }
    const submissionRows = (subs.data ?? []) as Submission[];
    setSubmissions(submissionRows);
    setPlayers((pls.data ?? []) as Player[]);
    setDemons((dms.data ?? []) as Demon[]);
    setCompletions((cmp.data ?? []) as Completion[]);
    setUnrated(((unr.data ?? []) as UnratedLevel[]).map((row) => ({ ...row, points: Number(row.points) })));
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
            db.storage.from("dav-media").createSignedUrl(path, 7200),
            db.storage.from("dav-media").createSignedUrl(path, 7200, { download: fileName }),
          ]);
          if (play.data?.signedUrl && download.data?.signedUrl) {
            links[item.id] = { play: play.data.signedUrl, download: download.data.signedUrl };
          }
        }),
    );
    setVideoLinks(links);
  }, [db, fail]);

  useEffect(() => {
    if (!db) {
      setChecking(false);
      return;
    }
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    async function verify() {
      if (!db || !session) {
        setMe(null);
        setChecking(false);
        return;
      }
      const { data, error } = await db
        .from("staff")
        .select("user_id,is_owner,email,display_name,role_label,role_color,permissions,is_banned,banned_until,ban_reason")
        .eq("user_id", session.user.id)
        .maybeSingle();
      const row = !error && data ? ({ ...data, permissions: data.permissions ?? {} } as StaffMe) : null;
      setMe(row);
      setChecking(false);
      if (row && (row.is_owner || !banActive(row))) await load();
    }
    verify();
  }, [db, session, load]);

  const run = useCallback(
    async (key: string, job: () => Promise<string | void>) => {
      setBusy(key);
      try {
        const text = await job();
        await load();
        if (text) {
          ok(text);
          if (db && session) db.from("audit_log").insert({ user_id: session.user.id, email: session.user.email ?? null, action: text }).then(() => undefined, () => undefined);
        }
      } catch (error) {
        fail(errorMessage(error));
      } finally {
        setBusy("");
      }
    },
    [load, ok, fail, db, session],
  );

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    if (!db) return;
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) setLoginError(error.message);
  }

  const blocked = !!me && !me.is_owner && banActive(me);
  const can = useCallback(
    (key: PermKey) => !!me && !blocked && (me.is_owner || me.permissions[key] === true),
    [me, blocked],
  );
  const ctx: Ctx | null = db && session && me && !blocked ? { db, userId: session.user.id, me, can, busy, run, fail } : null;
  const finished = completions.filter((item) => item.status === "approved" && Number(item.progress) >= 100 && item.demon_id);
  const pending = submissions.filter((item) => item.status === "pending").length;

  const allTabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "inbox", label: `📥 Bandeja${pending ? ` (${pending})` : ""}`, show: can("review_submissions") },
    { id: "players", label: "👥 Jugadores", show: true },
    { id: "demons", label: "😈 Demons", show: true },
    { id: "add", label: "➕ Añadir", show: can("add_players") || can("add_demons") },
    { id: "team", label: "🛡 Equipo", show: !!me?.is_owner },
    { id: "accounts", label: "🔑 Cuentas", show: !!me?.is_owner },
    { id: "site", label: "⚙ Ajustes del sitio", show: can("manage_site") },
    { id: "unrated", label: "🧩 Sin rate", show: !!me?.is_owner },
    { id: "owner", label: "👑 Owner", show: !!me?.is_owner },
    { id: "afterdav", label: "⚡ AfterDav", show: !!me?.is_owner },
    { id: "messages", label: "✉ Mensajes", show: !!me?.is_owner },
  ];
  const tabs = allTabs.filter((item) => item.show);
  const activeTab = tabs.some((item) => item.id === tab) ? tab : (tabs[0]?.id ?? "players");
  const active = !!ctx;

  useEffect(() => {
    document.title = pending ? `(${pending}) Admin · DAV List` : "Admin · DAV List";
  }, [pending]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 60000);
    return () => clearInterval(timer);
  }, [active, load]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const match = /^Digit([1-9])$/.exec(event.code);
      const target = match ? tabs[Number(match[1]) - 1] : undefined;
      if (!target) return;
      event.preventDefault();
      setTab(target.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tabs, setTab]);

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
        <p>Revisa récords y administra jugadores, niveles, fotos, países y puntos desde un solo lugar. Lo que puedes hacer depende de los permisos de tu cuenta.</p>
      </section>

      {!db ? (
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
      ) : blocked && me ? (
        <div className="ban-screen">
          <h3>⛔ Has sido baneado por el owner</h3>
          <p>
            Tu acceso como <strong>{me.role_label}</strong> está suspendido {banText(me)}.
          </p>
          <p className="muted">No tienes ningún permiso mientras dure el baneo.</p>
          <button className="secondary" onClick={() => db.auth.signOut()}>
            Cerrar sesión
          </button>
        </div>
      ) : !me || !ctx ? (
        <div className="error">
          Esta cuenta no está autorizada como administradora.{" "}
          <button className="secondary" onClick={() => db.auth.signOut()}>
            Cerrar sesión
          </button>
        </div>
      ) : (
        <>
          <div className="admin-layout">
          <aside className="admin-side">
          <div className="notice">
            Sesión: {session?.user.email} ·{" "}
            <strong style={{ color: safeColor(me.role_color) }}>{me.is_owner ? "👑 " : ""}{me.role_label}</strong>
          </div>
          <div className="tabs" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.id}
                role="tab"
                aria-selected={activeTab === item.id}
                className={`tab${activeTab === item.id ? " on" : ""}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          </aside>
          <div className="admin-main">
          <div className="tab-help"><span>💡</span><span>{TAB_HELP[activeTab]} <span className="kbd-hint">Atajos: Alt+1…9 cambia de pestaña · Ctrl+K busca · la bandeja se actualiza sola cada minuto.</span></span></div>

          {activeTab === "inbox" && (
            <Inbox ctx={ctx} submissions={submissions} players={players} demons={demons} unrated={unrated} videoLinks={videoLinks} />
          )}
          {activeTab === "players" && <PlayersTab ctx={ctx} players={players} rankings={rankings} demons={demons} unrated={unrated} runs={completions} />}
          {activeTab === "demons" && <DemonsTab ctx={ctx} demons={demons} players={players} completions={finished} />}
          {activeTab === "add" && <AddTab ctx={ctx} />}
          {activeTab === "team" && <TeamTab ctx={ctx} session={session} />}
          {activeTab === "accounts" && <AccountsTab ctx={ctx} players={players} session={session} />}
          {activeTab === "site" && <SiteTab ctx={ctx} />}
          {activeTab === "unrated" && <UnratedTab ctx={ctx} levels={unrated} players={players} completions={completions} />}
          {activeTab === "messages" && <MessagesTab ctx={ctx} />}
          {activeTab === "afterdav" && <AfterDavTab />}
          {activeTab === "owner" && <OwnerTab ctx={ctx} players={players} rankings={rankings} demons={demons} unrated={unrated} completions={completions} pending={pending} />}

          <div className="top-gap">
            <button className="secondary" onClick={() => db.auth.signOut()}>
              Cerrar sesión
            </button>
          </div>
          </div>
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
