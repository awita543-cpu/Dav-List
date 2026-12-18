"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, MessageMedia } from "@/components/Messages";
import { CHAT_BUCKET, MESSAGE_COLUMNS, chatLimitMb, findUsers, loadPeople, normalizeMessage, signChatUrls, uploadChatFile, type ChatMessage, type ChatPerson } from "@/lib/chat";
import { timeAgo } from "@/lib/format";
import { fmtPoints, parsePoints } from "@/lib/points";
import type { Ctx } from "./types";

type Mute = { user_id: string; reason: string | null; created_at: string };

export function MessagesTab({ ctx }: { ctx: Ctx }) {
  // ---- ajustes del chat
  const [site, setSite] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState("100");
  const [maxMb, setMaxMb] = useState("50");

  // ---- enviar
  const [mode, setMode] = useState<"one" | "all">("one");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChatPerson[]>([]);
  const [target, setTarget] = useState<ChatPerson | null>(null);
  const [body, setBody] = useState("");
  const [points, setPoints] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // ---- silencios
  const [mutes, setMutes] = useState<Mute[]>([]);
  const [muteQuery, setMuteQuery] = useState("");
  const [muteResults, setMuteResults] = useState<ChatPerson[]>([]);
  const [muteReason, setMuteReason] = useState("");

  // ---- todos los mensajes
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [people, setPeople] = useState<Record<string, ChatPerson>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("");
  const [onlyMedia, setOnlyMedia] = useState(false);
  const [onlyGifts, setOnlyGifts] = useState(false);

  const loadSite = useCallback(async () => {
    const { data } = await ctx.db.from("site_settings").select("key,value").in("key", ["dms_open", "dm_daily_limit", "chat_max_mb"]);
    const map: Record<string, string> = {};
    for (const row of (data ?? []) as { key: string; value: string }[]) map[row.key] = row.value;
    setSite(map);
    setLimit(map.dm_daily_limit || "100");
    setMaxMb(map.chat_max_mb || "50");
  }, [ctx.db]);

  const loadMutes = useCallback(async () => {
    const { data } = await ctx.db.from("chat_mutes").select("user_id,reason,created_at").order("created_at", { ascending: false });
    const rows = (data ?? []) as Mute[];
    setMutes(rows);
    const got = await loadPeople(ctx.db, rows.map((row) => row.user_id));
    setPeople((prev) => ({ ...prev, ...got }));
  }, [ctx.db]);

  const loadMessages = useCallback(async () => {
    const { data } = await ctx.db.from("user_messages").select(MESSAGE_COLUMNS).order("created_at", { ascending: false }).limit(300);
    const rows = ((data ?? []) as unknown[]).map(normalizeMessage);
    setMessages(rows);
    const got = await loadPeople(ctx.db, rows.flatMap((m) => [m.from_user, m.to_user]));
    setPeople((prev) => ({ ...prev, ...got }));
  }, [ctx.db]);

  useEffect(() => {
    loadSite();
    loadMutes();
    loadMessages();
  }, [loadSite, loadMutes, loadMessages]);

  useEffect(() => {
    const q = query.trim();
    if (mode !== "one" || q.length < 2 || target) return setResults([]);
    const timer = setTimeout(async () => setResults(await findUsers(ctx.db, q)), 250);
    return () => clearTimeout(timer);
  }, [query, mode, target, ctx.db]);

  useEffect(() => {
    const q = muteQuery.trim();
    if (q.length < 2) return setMuteResults([]);
    const timer = setTimeout(async () => setMuteResults(await findUsers(ctx.db, q)), 250);
    return () => clearTimeout(timer);
  }, [muteQuery, ctx.db]);

  const name = (id: string) => people[id]?.username ?? "Usuario";

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return messages
      .filter((m) => (onlyMedia ? !!m.media_path : true) && (onlyGifts ? m.gift_points > 0 : true))
      .filter((m) => !q || `${name(m.from_user)} ${name(m.to_user)} ${m.body}`.toLowerCase().includes(q))
      .slice(0, 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, filter, onlyMedia, onlyGifts, people]);

  useEffect(() => {
    signChatUrls(ctx.db, shown.map((m) => m.media_path)).then((got) => setUrls((prev) => ({ ...prev, ...got })));
  }, [shown, ctx.db]);

  const saveSetting = (key: string, value: string, text: string) =>
    ctx.run(`chat-${key}`, async () => {
      const { error } = await ctx.db.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString(), updated_by: ctx.userId }, { onConflict: "key" });
      if (error) throw error;
      await loadSite();
      return text;
    });

  const dmsOpen = site.dms_open !== "no";
  const pointsValue = points.trim() ? parsePoints(points) : 0;

  const send = () => {
    if (!body.trim() && !file && !(pointsValue > 0)) return ctx.fail("Escribe un mensaje, adjunta una foto o vídeo, o pon puntos.");
    if (points.trim() && (!Number.isFinite(pointsValue) || pointsValue < 0)) return ctx.fail("Los puntos deben ser un número válido.");
    if (mode === "one" && !target) return ctx.fail("Elige a quién se lo envías.");
    if (mode === "all" && !window.confirm(`Se enviará a TODOS los usuarios${pointsValue > 0 ? ` con un regalo de ${fmtPoints(pointsValue)} puntos para cada uno` : ""}. ¿Continuar?`)) return;
    return ctx.run("chat-send", async () => {
      const media = file ? await uploadChatFile(ctx.db, ctx.userId, file, chatLimitMb(site.chat_max_mb)) : null;
      const common = { p_body: body.trim(), p_media_path: media?.path ?? null, p_media_kind: media?.kind ?? null, p_points: pointsValue > 0 ? pointsValue : 0 };
      let text: string;
      if (mode === "all") {
        const { data, error } = await ctx.db.rpc("chat_broadcast", common);
        if (error) throw error;
        text = `Mensaje enviado a ${data} usuarios${pointsValue > 0 ? ` con regalo de ${fmtPoints(pointsValue)} puntos` : ""}.`;
      } else {
        const { error } = await ctx.db.rpc("chat_send", { p_to: target?.user_id, ...common });
        if (error) throw error;
        text = `Mensaje enviado a ${target?.username}${pointsValue > 0 ? ` con regalo de ${fmtPoints(pointsValue)} puntos` : ""}.`;
      }
      setBody("");
      setPoints("");
      setFile(null);
      setTarget(null);
      setQuery("");
      await loadMessages();
      return text;
    });
  };

  const mute = (person: ChatPerson) =>
    ctx.run("chat-mute", async () => {
      const { error } = await ctx.db.from("chat_mutes").upsert({ user_id: person.user_id, reason: muteReason.trim() || null }, { onConflict: "user_id" });
      if (error) throw error;
      setMuteQuery("");
      setMuteReason("");
      setPeople((prev) => ({ ...prev, [person.user_id]: person }));
      await loadMutes();
      return `${person.username} fue silenciado en el chat.`;
    });

  const unmute = (row: Mute) =>
    ctx.run(`chat-unmute-${row.user_id}`, async () => {
      const { error } = await ctx.db.from("chat_mutes").delete().eq("user_id", row.user_id);
      if (error) throw error;
      await loadMutes();
      return `${name(row.user_id)} ya puede escribir otra vez.`;
    });

  const remove = (m: ChatMessage) => {
    if (!window.confirm("¿Borrar este mensaje (y su archivo) para siempre?")) return;
    return ctx.run(`chat-del-${m.id}`, async () => {
      if (m.media_path) {
        const { count } = await ctx.db.from("user_messages").select("id", { count: "exact", head: true }).eq("media_path", m.media_path).neq("id", m.id);
        if (!count) await ctx.db.storage.from(CHAT_BUCKET).remove([m.media_path]);
      }
      const { error } = await ctx.db.from("user_messages").delete().eq("id", m.id);
      if (error) throw error;
      await loadMessages();
      return "Mensaje borrado.";
    });
  };

  return (
    <section>
      <div className="section-head"><h2>✉ Mensajes</h2><span>SOLO OWNER</span></div>

      <div className="owner-grid">
        <div className="form-card">
          <h3>🎁 Enviar mensaje o regalo</h3>
          <p className="muted help">Escribe, adjunta una foto o vídeo y, si quieres, regala puntos. La persona los reclama desde Mi cuenta (necesita tener su jugador creado).</p>
          <div className="tabs">
            <button type="button" className={`tab${mode === "one" ? " on" : ""}`} onClick={() => setMode("one")}>A una persona</button>
            <button type="button" className={`tab${mode === "all" ? " on" : ""}`} onClick={() => setMode("all")}>A todos</button>
          </div>
          {mode === "one" && (
            <div className="field">
              <label>PARA</label>
              {target ? (
                <div className="chat-conv" style={{ border: "1px solid var(--line)", borderRadius: 10 }}>
                  <Avatar person={target} />
                  <span className="chat-conv-body"><strong>{target.username}</strong></span>
                  <button type="button" className="secondary" onClick={() => setTarget(null)}>Cambiar</button>
                </div>
              ) : (
                <>
                  <input placeholder="Busca por nombre de usuario…" value={query} onChange={(e) => setQuery(e.target.value)} />
                  {results.map((person) => (
                    <button type="button" className="chat-conv" key={person.user_id} onClick={() => { setTarget(person); setPeople((prev) => ({ ...prev, [person.user_id]: person })); }}>
                      <Avatar person={person} />
                      <span className="chat-conv-body"><strong>{person.username}</strong></span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
          <div className="field"><label>MENSAJE</label><textarea rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Lo que quieras decirles…" /></div>
          <div className="field">
            <label>PUNTOS DE REGALO (opcional)</label>
            <input inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} placeholder="Ej: 25 o 12,5" />
            {mode === "all" && pointsValue > 0 && <small className="muted">Cada usuario recibiría {fmtPoints(pointsValue)} puntos.</small>}
          </div>
          <div className="chat-compose-row">
            <label className="upload-label">
              {file ? `📎 ${file.name.slice(0, 26)}` : "📎 Foto o vídeo"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/3gpp" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
            </label>
            {file && <button type="button" className="secondary" onClick={() => setFile(null)}>Quitar</button>}
            <button type="button" className="primary" style={{ marginLeft: "auto" }} disabled={!!ctx.busy} onClick={send}>{ctx.busy === "chat-send" ? "Enviando…" : mode === "all" ? "Enviar a todos" : "Enviar"}</button>
          </div>
        </div>

        <div className="form-card">
          <h3>👑 Poderes del chat</h3>
          <div className="switch-row">
            <div><b>Mensajes privados entre usuarios</b><small>{dmsOpen ? "Todos pueden escribirse." : "Desactivados: solo tú puedes enviar."}</small></div>
            <button type="button" role="switch" aria-checked={dmsOpen} className={`cfg-switch${dmsOpen ? " on" : ""}`} disabled={!!ctx.busy} onClick={() => saveSetting("dms_open", dmsOpen ? "no" : "yes", dmsOpen ? "Mensajes privados desactivados." : "Mensajes privados activados.")}>
              <span className="cfg-track" /><span className="cfg-state">{dmsOpen ? "Activados" : "Apagados"}</span>
            </button>
          </div>
          <div className="field">
            <label>MENSAJES POR DÍA Y USUARIO</label>
            <input type="number" min={1} max={5000} value={limit} onChange={(e) => setLimit(e.target.value)} />
            <button className="secondary" disabled={!!ctx.busy || limit === (site.dm_daily_limit || "100")} onClick={() => saveSetting("dm_daily_limit", String(Math.max(1, Math.min(5000, Math.floor(Number(limit)) || 100))), "Límite diario de mensajes actualizado.")}>Guardar límite</button>
          </div>
          <div className="field">
            <label>TAMAÑO MÁXIMO DE FOTO/VÍDEO (MB, tope 50)</label>
            <input type="number" min={1} max={50} value={maxMb} onChange={(e) => setMaxMb(e.target.value)} />
            <button className="secondary" disabled={!!ctx.busy || maxMb === (site.chat_max_mb || "50")} onClick={() => saveSetting("chat_max_mb", String(chatLimitMb(maxMb)), "Tamaño máximo de archivos del chat actualizado.")}>Guardar tamaño</button>
          </div>

          <h3 style={{ marginTop: 18 }}>🔇 Silenciar usuarios</h3>
          <p className="muted help">Un usuario silenciado no puede enviar mensajes, pero sigue pudiendo leerlos.</p>
          <div className="field">
            <input placeholder="Buscar usuario…" value={muteQuery} onChange={(e) => setMuteQuery(e.target.value)} />
            <input placeholder="Motivo (opcional)" value={muteReason} onChange={(e) => setMuteReason(e.target.value)} />
            {muteResults.map((person) => (
              <button type="button" className="chat-conv" key={person.user_id} disabled={!!ctx.busy} onClick={() => mute(person)}>
                <Avatar person={person} />
                <span className="chat-conv-body"><strong>{person.username}</strong><small>Pulsa para silenciar</small></span>
              </button>
            ))}
          </div>
          {mutes.map((row) => (
            <div className="switch-row" key={row.user_id}>
              <div><b>{name(row.user_id)}</b><small>{row.reason || "Sin motivo"} · {timeAgo(row.created_at)}</small></div>
              <button type="button" className="secondary" disabled={!!ctx.busy} onClick={() => unmute(row)}>Quitar</button>
            </div>
          ))}
          {!mutes.length && <small className="muted">Nadie está silenciado.</small>}
        </div>
      </div>

      <div className="section-head top-gap"><h2>🕵 Todos los mensajes privados</h2><span>{messages.length} RECIENTES</span></div>
      <div className="form-card" style={{ marginBottom: 12 }}>
        <div className="field"><input placeholder="Filtrar por usuario o texto…" value={filter} onChange={(e) => setFilter(e.target.value)} /></div>
        <div className="chat-compose-row">
          <label><input type="checkbox" checked={onlyMedia} onChange={(e) => setOnlyMedia(e.target.checked)} /> Solo con foto/vídeo</label>
          <label><input type="checkbox" checked={onlyGifts} onChange={(e) => setOnlyGifts(e.target.checked)} /> Solo regalos</label>
          <button type="button" className="secondary" style={{ marginLeft: "auto" }} onClick={loadMessages}>↻ Actualizar</button>
        </div>
      </div>
      <div className="msg-audit">
        {shown.map((m) => (
          <div className="manage-card" key={m.id}>
            <div className="manage-head" style={{ cursor: "default" }}>
              <span className="manage-title">
                <strong>{name(m.from_user)}{m.from_owner && <span className="owner-pill">OWNER</span>} → {name(m.to_user)}</strong>
                <small className="muted">{new Date(m.created_at).toLocaleString("es-CO")} · {m.read_at ? "leído" : "sin leer"}</small>
              </span>
              <button type="button" className="secondary" disabled={!!ctx.busy} onClick={() => remove(m)}>🗑 Borrar</button>
            </div>
            {m.gift_points > 0 && <div className="reward-note">🎁 +{fmtPoints(m.gift_points)} puntos · {m.gift_claimed_at ? `reclamado ${timeAgo(m.gift_claimed_at)}` : "sin reclamar"}</div>}
            <MessageMedia message={m} url={m.media_path ? urls[m.media_path] : undefined} />
            {m.body && <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</div>}
          </div>
        ))}
        {!shown.length && <div className="empty panel">No hay mensajes con ese filtro.</div>}
      </div>
    </section>
  );
}
