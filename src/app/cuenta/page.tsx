"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { CountrySelect } from "@/components/CountrySelect";
import { CountryLabel } from "@/components/Flag";
import { countryByCode } from "@/lib/countries";
import { errorMessage } from "@/lib/format";
import { ImagePicker } from "@/components/ImagePicker";
import { Messages } from "@/components/Messages";
import { EMPTY_RUN, RunFields, runPayload, validateRun, type RunValue } from "@/components/RunFields";
import { bannerTop } from "@/lib/banner";
import { uploadImage } from "@/lib/images";
import { banActive, banText, safeColor } from "@/lib/perms";
import { fmtPoints } from "@/lib/points";
import { fmtPercent } from "@/lib/progress";
import { useSiteSettings } from "@/lib/site";
import { uploadMessage, videoError, videoLimitMb, fmtSize } from "@/lib/videos";
import { supabase } from "@/lib/supabase";

type Profile = {
  username: string;
  role_label: string | null;
  role_color: string | null;
  linked_player_id: string | null;
  is_banned: boolean;
  banned_until: string | null;
  ban_reason: string | null;
};
type Me = { id: string; username: string; country: string | null; country_code: string | null; avatar_url: string | null; lock_avatar: boolean; lock_name: boolean; banner_url: string | null; lock_banner: boolean };
type Mine = { id: string; demon_name: string; status: string; submitted_at: string; review_note: string | null; points_awarded: number | null; progress_from: number | null; progress_to: number | null };

export default function Account() {
  const site = useSiteSettings();
  const db = supabase;
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [stats, setStats] = useState<{ rank: number; points: number } | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<RunValue>(EMPTY_RUN);
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [signupPhoto, setSignupPhoto] = useState<File | null>(null);
  const [editName, setEditName] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = db.auth.onAuthStateChange((_e, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, [db]);

  const load = useCallback(async () => {
    if (!db || !session) {
      setProfile(null);
      setMe(null);
      return;
    }
    const { data } = await db
      .from("profiles")
      .select("username,role_label,role_color,linked_player_id,is_banned,banned_until,ban_reason")
      .eq("user_id", session.user.id)
      .maybeSingle();
    const prof = (data as Profile | null) ?? null;
    setProfile(prof);
    setUsername(prof?.username ?? "");
    if (prof?.linked_player_id) {
      const [player, rankings, subs] = await Promise.all([
        db.from("players").select("id,username,country,country_code,avatar_url,lock_avatar,lock_name,banner_url,lock_banner").eq("id", prof.linked_player_id).maybeSingle(),
        db.from("player_rankings").select("id,points").order("points", { ascending: false }).order("completions", { ascending: false }).order("username", { ascending: true }),
        db.from("submissions").select("id,demon_name,status,submitted_at,review_note,points_awarded,progress_from,progress_to").eq("user_id", session.user.id).order("submitted_at", { ascending: false }),
      ]);
      setMe((player.data as Me | null) ?? null);
      const list = (rankings.data ?? []) as { id: string; points: number }[];
      const index = list.findIndex((row) => row.id === prof.linked_player_id);
      setStats(index >= 0 ? { rank: index + 1, points: Number(list[index].points) } : null);
      setMine((subs.data ?? []) as Mine[]);
    } else {
      setMe(null);
      setStats(null);
    }
  }, [db, session]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!db) return;
    setError("");
    setMessage("");
    const chosen = countryByCode(country);
    if (mode === "signup" && !chosen) return setError("Debes elegir tu país.");
    setBusy(true);
    try {
      if (mode === "login") {
        const { error: failure } = await db.auth.signInWithPassword({ email, password });
        if (failure) throw failure;
      } else {
        const response = await fetch("/api/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, username: username.trim(), country_code: chosen?.code }),
        });
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) throw new Error(result.error ?? "No se pudo crear la cuenta.");
        const { data: signedIn, error: failure } = await db.auth.signInWithPassword({ email, password });
        if (failure) throw failure;
        setMessage("¡Cuenta creada! Ya apareces en el ranking con 0 puntos.");
        if (signupPhoto && signedIn.user) {
          try {
            const { data: own } = await db.from("profiles").select("linked_player_id").eq("user_id", signedIn.user.id).maybeSingle();
            const playerId = (own as { linked_player_id: string | null } | null)?.linked_player_id;
            if (playerId) {
              const photoUrl = await uploadImage(signupPhoto, "avatars", signedIn.user.id);
              await db.from("players").update({ avatar_url: photoUrl }).eq("id", playerId);
            }
          } catch {
            setMessage("Cuenta creada, pero no se pudo subir la foto. Puedes ponerla desde tu perfil.");
          }
          setSignupPhoto(null);
        }
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function claim(event: FormEvent) {
    event.preventDefault();
    if (!db || !session) return;
    setError("");
    const chosen = countryByCode(country);
    if (!chosen) return setError("Debes elegir tu país.");
    setBusy(true);
    try {
      if (username.trim() !== profile?.username) {
        const renamed = await db.from("profiles").update({ username: username.trim() }).eq("user_id", session.user.id);
        if (renamed.error) throw new Error(renamed.error.message.includes("duplicate") ? "Ese nombre ya está en uso." : renamed.error.message);
      }
      const { error: failure } = await db.rpc("claim_player", { p_country: chosen.name, p_code: chosen.code });
      if (failure) throw failure;
      setMessage("¡Listo! Ya apareces en el ranking con 0 puntos.");
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function changePhoto(file: File | null) {
    if (!db || !session || !me || !file) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const url = await uploadImage(file, "avatars", session.user.id);
      const { error: failure } = await db.from("players").update({ avatar_url: url }).eq("id", me.id);
      if (failure) throw failure;
      setMessage("Foto actualizada.");
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function changeBanner(file: File | null) {
    if (!db || !session || !me || !file) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const url = await uploadImage(file, "avatars", session.user.id);
      const { error: failure } = await db.from("players").update({ banner_url: url }).eq("id", me.id);
      if (failure) throw failure;
      setMessage("Banner actualizado.");
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();
    if (!db || !me) return;
    setError("");
    setMessage("");
    const wanted = newName.trim();
    if (wanted === me.username) return setEditName(false);
    setBusy(true);
    try {
      const { error: failure } = await db.rpc("rename_me", { p_name: wanted });
      if (failure) throw failure;
      setMessage("Nombre actualizado.");
      setEditName(false);
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function sendRequest(event: FormEvent) {
    event.preventDefault();
    if (!db || !me) return;
    setError("");
    if (site.submissions_open === "no") return setError("Los envíos de récords están cerrados por ahora.");
    setMessage("");
    const runError = validateRun(run);
    if (runError) return setError(runError);
    if (!video && !videoUrl.trim()) return setError("Adjunta un vídeo o pega un enlace de prueba.");
    const videoProblem = video ? videoError(video, videoLimitMb(site.max_video_mb)) : null;
    if (videoProblem) return setError(videoProblem);
    setBusy(true);
    try {
      let videoPath: string | null = null;
      if (video) {
        const safe = video.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        videoPath = `submissions/${crypto.randomUUID()}-${safe}`;
        const up = await db.storage.from("dav-media").upload(videoPath, video, { contentType: video.type, upsert: false });
        if (up.error) throw new Error(uploadMessage(up.error));
      }
      const { error: failure } = await db.from("submissions").insert({
        player_name: me.username,
        country: me.country,
        ...runPayload(run),
        description: description.trim(),
        video_path: videoPath,
        video_url: videoUrl.trim() || null,
      });
      if (failure) throw failure;
      setMessage("Solicitud enviada. El equipo la revisará y, si la aprueba, te sumará los puntos.");
      setRun(EMPTY_RUN);
      setDescription("");
      setVideoUrl("");
      setVideo(null);
      const input = document.getElementById("req-video") as HTMLInputElement | null;
      if (input) input.value = "";
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const banned = !!profile && banActive(profile);
  const statusLabel: Record<string, string> = { pending: "PENDIENTE", approved: "APROBADA", rejected: "RECHAZADA" };

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">MI CUENTA</div></Link>
        <nav className="nav"><Link href="/">← Inicio</Link></nav>
      </header>
      <section className="hero">
        <div className="eyebrow">CUENTA DE JUGADOR</div>
        <h1>MI <span style={{ color: "var(--accent)" }}>CUENTA.</span></h1>
        <p>Crea tu cuenta y aparecerás en el ranking con 0 puntos. Desde aquí puedes poner tu foto y enviar solicitudes de puntos con pruebas de los niveles que pasaste. Enviar récords sin cuenta sigue siendo posible.</p>
      </section>

      {!db ? (
        <div className="notice">Base de datos desconectada.</div>
      ) : !session ? (
        <div className="form-card" style={{ maxWidth: 430 }}>
          <div className="tabs" style={{ marginTop: 0 }}>
            <button className={`tab${mode === "login" ? " on" : ""}`} onClick={() => setMode("login")}>Iniciar sesión</button>
            <button className={`tab${mode === "signup" ? " on" : ""}`} onClick={() => setMode("signup")}>Crear cuenta</button>
          </div>
          <form onSubmit={submit}>
            {mode === "signup" && (
              <>
                <div className="field">
                  <label>NOMBRE DE JUGADOR *</label>
                  <input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={2} maxLength={30} />
                </div>
                <CountrySelect value={country} onChange={setCountry} label="PAÍS * (obligatorio)" />
                <ImagePicker label="FOTO DE PERFIL (OPCIONAL)" file={signupPhoto} onChange={setSignupPhoto} />
              </>
            )}
            <div className="field"><label>CORREO</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div className="field"><label>CONTRASEÑA</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></div>
            <button className="primary" disabled={busy}>{mode === "login" ? "Entrar" : "Crear cuenta"}</button>
            {message && <div className="status">{message}</div>}
            {error && <div className="error">{error}</div>}
          </form>
        </div>
      ) : banned && profile ? (
        <div className="ban-screen">
          <h3>⛔ Has sido baneado por el owner</h3>
          <p>Tu cuenta está suspendida {banText(profile)}.</p>
          <button className="secondary" onClick={() => db.auth.signOut()}>Cerrar sesión</button>
        </div>
      ) : (
        <>
          {!profile?.linked_player_id && (
            <div className="form-card" style={{ maxWidth: 520 }}>
              <h3>Completa tu perfil de jugador</h3>
              <p className="muted">Elige tu nombre y tu país (obligatorio) para aparecer en el ranking con 0 puntos.</p>
              <form onSubmit={claim}>
                <div className="field"><label>NOMBRE DE JUGADOR</label><input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={2} maxLength={30} /></div>
                <CountrySelect value={country} onChange={setCountry} label="PAÍS * (obligatorio)" />
                <button className="primary" disabled={busy}>Aparecer en el ranking</button>
              </form>
              {message && <div className="status">{message}</div>}
              {error && <div className="error">{error}</div>}
            </div>
          )}

          {session && (
            <section id="mensajes" style={{ marginBottom: 18 }}>
              <div className="section-head"><h2>✉ Mensajes</h2><span>PRIVADOS</span></div>
              <Messages db={db} userId={session.user.id} site={site} onPointsClaimed={load} />
            </section>
          )}

          {me && (
            <>
              <div className="big-card" style={{ marginBottom: 18 }}>
                {me.avatar_url ? <img className="big-avatar" src={me.avatar_url} alt="" /> : <span className="big-avatar blank">{me.username.slice(0, 1).toUpperCase()}</span>}
                <div className="big-body">
                  <h3>
                    <span style={{ color: safeColor(profile?.role_color) }}>{me.username}</span>
                    {profile?.role_label && <span className="role-tag" style={safeColor(profile.role_color) ? { color: profile.role_color!, borderColor: profile.role_color! } : undefined}>{profile.role_label}</span>}
                  </h3>
                  <div className="muted big-meta"><CountryLabel code={me.country_code} name={me.country} /><span>{session.user.email}</span></div>
                  {editName && !me.lock_name && (
                    <form className="inline-form" onSubmit={saveName}>
                      <input value={newName} onChange={(e) => setNewName(e.target.value)} required minLength={2} maxLength={30} />
                      <button className="primary" disabled={busy}>Guardar nombre</button>
                      <button type="button" className="secondary" onClick={() => setEditName(false)}>Cancelar</button>
                    </form>
                  )}
                  <div className="action-row">
                    {me.lock_name ? (
                      <span className="muted">🔒 El owner bloqueó el cambio de tu nombre.</span>
                    ) : (
                      !editName && <button className="secondary" disabled={busy} onClick={() => { setNewName(me.username); setEditName(true); }}>Cambiar nombre</button>
                    )}
                    {me.lock_avatar ? (
                      <span className="muted">🔒 El owner bloqueó tu foto de perfil.</span>
                    ) : (
                      <label className="upload-label">
                        {me.avatar_url ? "Cambiar foto" : "Poner foto de perfil"}
                        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { changePhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                      </label>
                    )}
                    <button className="secondary" onClick={() => db.auth.signOut()}>Cerrar sesión</button>
                  </div>
                </div>
                <div className="big-points">{fmtPoints(stats ? stats.points : 0)}<small>PUNTOS · {stats ? `#${stats.rank}` : "—"}</small></div>
              </div>

              <div className="form-card" style={{ marginBottom: 18 }}>
                <h3>Banner del ranking</h3>
                {me.lock_banner ? (
                  <p className="muted">🔒 El owner bloqueó tu banner.</p>
                ) : stats && stats.rank <= bannerTop(site.banner_top_n) ? (
                  <>
                    {me.banner_url && <img className="preview wide" src={me.banner_url} alt="" />}
                    <label className="upload-label">
                      {me.banner_url ? "Cambiar banner" : "Poner banner"}
                      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { changeBanner(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                    </label>
                  </>
                ) : (
                  <p className="muted">Solo los {bannerTop(site.banner_top_n)} primeros del ranking pueden poner su banner. El owner también puede ponértelo.</p>
                )}
              </div>

              <div className="form-card submit-card">
                <h3>Solicitar puntos</h3>
                <p className="muted">Envía la prueba de un nivel que pasaste. Si el equipo la aprueba, se suman los puntos de ese nivel a tu cuenta.</p>
                <form onSubmit={sendRequest}>
                  <RunFields value={run} onChange={setRun} />
                  <div className="field">
                    <label>VÍDEO DESDE TU DISPOSITIVO</label>
                    <input id="req-video" type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
                    <small className="muted">Máximo {fmtSize(videoLimitMb(site.max_video_mb))}. También puedes pegar un enlace.</small>
                  </div>
                  <div className="field"><label>ENLACE DEL VÍDEO (OPCIONAL)</label><input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://youtube.com/..." /></div>
                  <div className="field"><label>DESCRIPCIÓN (OPCIONAL)</label><textarea rows={3} maxLength={1500} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
                  <button className="primary" disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button>
                </form>
              </div>

              {message && <div className="status">{message}</div>}
              {error && <div className="error">{error}</div>}

              <section>
                <div className="section-head"><h2>Mis solicitudes</h2><span>{mine.length}</span></div>
                <div className="stack">
                  {mine.map((item) => (
                    <div className="manage-card" key={item.id}>
                      <div className="manage-head" style={{ cursor: "default" }}>
                        <span className="manage-title"><strong>{item.demon_name}</strong><small className="muted">{fmtPercent(item.progress_from ?? 0)} → {fmtPercent(item.progress_to ?? 100)} · {new Date(item.submitted_at).toLocaleString("es-CO")}</small></span>
                        <span className={`badge${item.status === "rejected" ? " danger" : ""}`}>{statusLabel[item.status] ?? item.status}</span>
                      </div>
                      {item.status === "approved" && !!item.points_awarded && <p className="reward-note">🏆 +{fmtPoints(item.points_awarded)} puntos</p>}
                      {item.review_note && <p className="reward-note">{item.review_note}</p>}
                    </div>
                  ))}
                  {!mine.length && <div className="empty panel">Todavía no has enviado solicitudes.</div>}
                </div>
              </section>
            </>
          )}
          {!me && profile?.linked_player_id && <div className="notice">Cargando tu perfil…</div>}
        </>
      )}
    </main>
  );
}
