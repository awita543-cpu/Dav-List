"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { errorMessage, timeAgo } from "@/lib/format";
import { MESSAGE_COLUMNS, PRIVACY_NOTE, chatLimitMb, findUsers, loadPeople, normalizeMessage, signChatUrls, uploadChatFile, type ChatMessage, type ChatPerson } from "@/lib/chat";
import { fmtPoints } from "@/lib/points";
import type { Settings } from "@/lib/site";

type Props = { db: SupabaseClient; userId: string; site: Settings; onPointsClaimed?: () => void };

export function Avatar({ person }: { person?: ChatPerson }) {
  if (person?.avatar_url) return <img className="chat-av" src={person.avatar_url} alt="" />;
  return <span className="chat-av">{(person?.username ?? "?").slice(0, 1).toUpperCase()}</span>;
}

export function MessageMedia({ message, url }: { message: ChatMessage; url?: string }) {
  if (!message.media_path) return null;
  if (!url) return <small className="muted">Cargando archivo…</small>;
  if (message.media_kind === "video") return <video src={url} controls playsInline preload="metadata" />;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt="" loading="lazy" />
    </a>
  );
}

export function Messages({ db, userId, site, onPointsClaimed }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [people, setPeople] = useState<Record<string, ChatPerson>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChatPerson[]>([]);
  const [loaded, setLoaded] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const peopleRef = useRef<Record<string, ChatPerson>>({});
  peopleRef.current = people;
  const dmsOpen = site.dms_open !== "no";

  const load = useCallback(async () => {
    const { data } = await db
      .from("user_messages")
      .select(MESSAGE_COLUMNS)
      .or(`from_user.eq.${userId},to_user.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(500);
    const rows = ((data ?? []) as unknown[]).map(normalizeMessage).reverse();
    setMessages(rows);
    setLoaded(true);
    const ids = rows.flatMap((m) => [m.from_user, m.to_user]).filter((id) => id !== userId);
    const missing = ids.filter((id) => !peopleRef.current[id]);
    if (missing.length) {
      const got = await loadPeople(db, missing);
      setPeople((prev) => ({ ...prev, ...got }));
    }
    const media = await signChatUrls(db, rows.slice(-80).map((m) => m.media_path));
    setUrls((prev) => ({ ...prev, ...media }));
  }, [db, userId]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 20000);
    return () => clearInterval(timer);
  }, [load]);

  const conversations = useMemo(() => {
    const map = new Map<string, { id: string; last: ChatMessage; unread: number }>();
    for (const m of messages) {
      const other = m.from_user === userId ? m.to_user : m.from_user;
      const row = map.get(other) ?? { id: other, last: m, unread: 0 };
      row.last = m;
      if (m.to_user === userId && !m.read_at) row.unread += 1;
      map.set(other, row);
    }
    if (active && !map.has(active)) map.set(active, { id: active, last: undefined as unknown as ChatMessage, unread: 0 });
    return [...map.values()].sort((a, b) => new Date(b.last?.created_at ?? Date.now()).getTime() - new Date(a.last?.created_at ?? Date.now()).getTime());
  }, [messages, userId, active]);

  const unreadTotal = conversations.reduce((sum, row) => sum + row.unread, 0);
  const thread = useMemo(() => (active ? messages.filter((m) => m.from_user === active || m.to_user === active) : []), [messages, active]);

  useEffect(() => {
    if (!active) return;
    endRef.current?.scrollIntoView({ block: "end" });
    if (thread.some((m) => m.to_user === userId && !m.read_at)) {
      db.rpc("chat_mark_read", { p_other: active }).then(() => {
        setMessages((prev) => prev.map((m) => (m.from_user === active && m.to_user === userId && !m.read_at ? { ...m, read_at: new Date().toISOString() } : m)));
      });
    }
  }, [active, thread, db, userId]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => setResults(await findUsers(db, q)), 250);
    return () => clearTimeout(timer);
  }, [query, db]);

  const open = (person: ChatPerson) => {
    setPeople((prev) => ({ ...prev, [person.user_id]: prev[person.user_id] ?? person }));
    setActive(person.user_id);
    setQuery("");
    setResults([]);
    setError("");
    setInfo("");
  };

  async function send() {
    if (!active || busy) return;
    setError("");
    setInfo("");
    if (!text.trim() && !file) return setError("Escribe un mensaje o adjunta una foto o vídeo.");
    setBusy(true);
    try {
      const media = file ? await uploadChatFile(db, userId, file, chatLimitMb(site.chat_max_mb)) : null;
      const { error: failure } = await db.rpc("chat_send", { p_to: active, p_body: text.trim(), p_media_path: media?.path ?? null, p_media_kind: media?.kind ?? null, p_points: 0 });
      if (failure) throw failure;
      setText("");
      setFile(null);
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function claim(id: string) {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const { data, error: failure } = await db.rpc("chat_claim_gift", { p_id: id });
      if (failure) throw failure;
      setInfo(`🎁 ¡Reclamaste ${fmtPoints(Number(data))} puntos!`);
      await load();
      onPointsClaimed?.();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const who = (id: string) => people[id];

  return (
    <div>
      {!dmsOpen && <div className="notice">Los mensajes privados están desactivados por ahora. Aún puedes leer los que ya tienes.</div>}
      <div className={`chat${active ? " in-thread" : ""}`}>
        <div className="chat-list">
          <div className="chat-list-head">
            <strong>Conversaciones{unreadTotal ? <span className="chat-dot" style={{ display: "inline-grid", marginLeft: 8 }}>{unreadTotal}</span> : null}</strong>
            <button type="button" className="secondary" onClick={load}>↻</button>
          </div>
          <div className="chat-results">
            <input placeholder="Buscar usuario para escribirle…" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={30} />
            {results.map((person) => (
              <button type="button" className="chat-conv" key={person.user_id} onClick={() => open(person)}>
                <Avatar person={person} />
                <span className="chat-conv-body"><strong>{person.username}</strong><small>Escribir mensaje</small></span>
              </button>
            ))}
            {query.trim().length >= 2 && !results.length && <small className="muted">No se encontró ese usuario.</small>}
          </div>
          {conversations.map((row) => {
            const person = who(row.id);
            return (
              <button type="button" key={row.id} className={`chat-conv${active === row.id ? " on" : ""}`} onClick={() => { setActive(row.id); setError(""); setInfo(""); }}>
                <Avatar person={person} />
                <span className="chat-conv-body">
                  <strong>{person?.username ?? "Usuario"}{person?.is_owner && <span className="owner-pill">OWNER</span>}</strong>
                  <small>{row.last ? (row.last.gift_points > 0 ? "🎁 Regalo" : row.last.body || (row.last.media_kind === "video" ? "🎬 Vídeo" : "🖼 Foto")) : "Conversación nueva"}</small>
                </span>
                {row.unread > 0 && <span className="chat-dot">{row.unread}</span>}
              </button>
            );
          })}
          {loaded && !conversations.length && <div className="empty">Aún no tienes mensajes. Busca a alguien arriba para empezar.</div>}
        </div>

        <div className="chat-thread">
          {!active ? (
            <div className="empty" style={{ padding: 30 }}>Elige una conversación.</div>
          ) : (
            <>
              <div className="chat-thread-head">
                <button type="button" className="secondary chat-back" onClick={() => setActive(null)}>←</button>
                <Avatar person={who(active)} />
                <strong style={{ flex: 1, minWidth: 0 }}>{who(active)?.username ?? "Usuario"}{who(active)?.is_owner && <span className="owner-pill">OWNER</span>}</strong>
              </div>
              <div className="chat-msgs">
                {thread.map((m) => {
                  const mine = m.from_user === userId;
                  return (
                    <div key={m.id} className={`chat-bubble${mine ? " mine" : ""}`}>
                      {m.gift_points > 0 && (
                        <div className="chat-gift">
                          <span>🎁 {mine ? "Regalo enviado" : "Tienes un regalo"}</span>
                          <strong>+{fmtPoints(m.gift_points)} puntos</strong>
                          {!mine && !m.gift_claimed_at && <button type="button" className="primary" disabled={busy} onClick={() => claim(m.id)}>Reclamar puntos</button>}
                          {m.gift_claimed_at && <small className="muted">✅ Reclamado {timeAgo(m.gift_claimed_at)}</small>}
                        </div>
                      )}
                      <MessageMedia message={m} url={m.media_path ? urls[m.media_path] : undefined} />
                      {m.body}
                      <small>{timeAgo(m.created_at)}{mine && m.read_at ? " · visto" : ""}</small>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <div className="chat-compose">
                <textarea placeholder={dmsOpen ? "Escribe un mensaje…" : "Mensajes desactivados"} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} disabled={!dmsOpen || busy} />
                <div className="chat-compose-row">
                  <label className="upload-label">
                    {file ? `📎 ${file.name.slice(0, 24)}` : "📎 Foto o vídeo"}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/3gpp" disabled={!dmsOpen || busy} onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                  </label>
                  {file && <button type="button" className="secondary" onClick={() => setFile(null)}>Quitar</button>}
                  <button type="button" className="primary" style={{ marginLeft: "auto" }} disabled={!dmsOpen || busy} onClick={send}>{busy ? "Enviando…" : "Enviar"}</button>
                </div>
                {error && <div className="error">{error}</div>}
                {info && <div className="status">{info}</div>}
              </div>
            </>
          )}
          <div className="chat-note">{PRIVACY_NOTE} Máximo {chatLimitMb(site.chat_max_mb)} MB por archivo.</div>
        </div>
      </div>
    </div>
  );
}
