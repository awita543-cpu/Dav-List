"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { BanForm } from "@/components/BanForm";
import { ColorField } from "@/components/ColorField";
import { daysSince, timeAgo } from "@/lib/format";
import { banActive, banText, safeColor, DEFAULT_ADMIN_PERMS } from "@/lib/perms";
import type { Ctx, Player } from "./types";

type Profile = {
  user_id: string;
  username: string;
  email: string | null;
  role_label: string | null;
  role_color: string | null;
  linked_player_id: string | null;
  is_banned: boolean;
  banned_until: string | null;
  ban_reason: string | null;
  created_at: string;
  last_seen_at: string | null;
};

async function callAccounts(session: Session | null, payload: Record<string, unknown>) {
  const response = await fetch("/api/accounts", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify(payload),
  });
  const json = (await response.json().catch(() => ({}))) as { error?: string; deleted?: number; failed?: string[] };
  if (!response.ok) throw new Error(json.error ?? "No se pudo completar la acción.");
  return json;
}

export function AccountsTab({ ctx, players, session }: { ctx: Ctx; players: Player[]; session: Session | null }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [autoDays, setAutoDays] = useState("0");
  const [autoPlayer, setAutoPlayer] = useState(false);
  const [alsoPlayer, setAlsoPlayer] = useState(false);
  const isOwner = ctx.me.is_owner;

  const reload = useCallback(async () => {
    const [prof, staff] = await Promise.all([
      ctx.db.from("profiles").select("*").order("created_at", { ascending: false }),
      ctx.db.from("staff").select("user_id"),
    ]);
    if (prof.error) return ctx.fail(prof.error.message);
    setProfiles((prof.data ?? []) as Profile[]);
    setStaffIds(((staff.data ?? []) as { user_id: string }[]).map((row) => row.user_id));
    if (ctx.me.is_owner) {
      const cfg = await ctx.db.from("app_config").select("key,value").in("key", ["inactive_days", "inactive_delete_player"]);
      const map = Object.fromEntries(((cfg.data ?? []) as { key: string; value: string }[]).map((row) => [row.key, row.value]));
      setAutoDays(map.inactive_days ?? "0");
      setAutoPlayer(map.inactive_delete_player === "true");
    }
  }, [ctx]);

  useEffect(() => {
    reload();
  }, [reload]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    const minDays = filter === "all" ? 0 : Number(filter);
    return profiles.filter(
      (item) =>
        `${item.username} ${item.email ?? ""}`.toLowerCase().includes(text) &&
        (!minDays || (daysSince(item.last_seen_at ?? item.created_at) >= minDays && !staffIds.includes(item.user_id))),
    );
  }, [profiles, query, filter, staffIds]);

  const saveAuto = (days: string, deletePlayer: boolean) =>
    ctx.run("auto-purge", async () => {
      const { error } = await ctx.db.from("app_config").upsert([
        { key: "inactive_days", value: days },
        { key: "inactive_delete_player", value: String(deletePlayer) },
      ]);
      if (error) throw error;
      setAutoDays(days);
      setAutoPlayer(deletePlayer);
      return days === "0" ? "Borrado automático desactivado." : `Se borrarán solas las cuentas sin conexión por ${days} días.`;
    });

  const purgeNow = () => {
    const days = Number(filter);
    const count = visible.filter((item) => !item.is_banned).length;
    if (!days || !count) return ctx.fail("No hay cuentas inactivas que borrar con este filtro.");
    if (!window.confirm(`¿Borrar por completo las cuentas sin conexión hace ${days}+ días? Esto no se puede deshacer.${alsoPlayer ? " También se quitará su jugador del ranking." : ""}`)) return;
    return ctx.run("purge", async () => {
      const result = await callAccounts(session, { action: "purge", days, delete_player: alsoPlayer });
      await reload();
      return `Cuentas borradas: ${result.deleted ?? 0}.${result.failed?.length ? ` Fallaron ${result.failed.length}.` : ""}`;
    });
  };

  return (
    <section>
      <div className="section-head">
        <h2>Cuentas</h2>
        <span>{profiles.length} REGISTRADAS</span>
      </div>
      <p className="muted help">
        Aquí aparecen quienes crearon una cuenta opcional en <strong>/cuenta</strong>. Vincula una cuenta a un jugador del top para
        mostrar su rango verificado ✔, ponle nombre y color de rango, bánala o dale acceso de administrador.
      </p>
      <div className="field">
        <input placeholder="Buscar por nombre de cuenta o correo…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="field">
        <label>FILTRAR POR ÚLTIMA CONEXIÓN</label>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">Todas</option>
          <option value="7">Inactivas hace 7 días o más</option>
          <option value="30">Inactivas hace 30 días o más</option>
        </select>
      </div>
      {isOwner && (
        <div className="form-card" style={{ margin: "12px 0" }}>
          <h3>Borrar cuentas inactivas</h3>
          <label className="check">
            <input type="checkbox" checked={alsoPlayer} onChange={(e) => setAlsoPlayer(e.target.checked)} />
            Borrar también su jugador del ranking (si no, el jugador se queda sin cuenta)
          </label>
          {filter !== "all" && (
            <div className="action-row">
              <button className="danger-btn" disabled={ctx.busy === "purge"} onClick={purgeNow}>
                Borrar las {visible.length} cuentas mostradas
              </button>
            </div>
          )}
          <div className="field">
            <label>BORRADO AUTOMÁTICO (corre una vez al día)</label>
            <select value={autoDays} disabled={ctx.busy === "auto-purge"} onChange={(e) => saveAuto(e.target.value, autoPlayer)}>
              <option value="0">Desactivado</option>
              <option value="7">Borrar tras 7 días sin conectarse</option>
              <option value="30">Borrar tras 30 días sin conectarse</option>
            </select>
          </div>
          <label className="check">
            <input type="checkbox" checked={autoPlayer} disabled={ctx.busy === "auto-purge"} onChange={(e) => saveAuto(autoDays, e.target.checked)} />
            El borrado automático también quita su jugador del ranking
          </label>
          <p className="muted help">Nunca se borran el owner, los administradores ni las cuentas baneadas.</p>
        </div>
      )}
      <div className="stack">
        {visible.map((item) => (
          <ProfileCard key={item.user_id} ctx={ctx} session={session} item={item} players={players} isStaff={staffIds.includes(item.user_id)} onDone={reload} />
        ))}
        {!visible.length && <div className="empty panel">No hay cuentas.</div>}
      </div>
    </section>
  );
}

function ProfileCard({ ctx, session, item, players, isStaff, onDone }: { ctx: Ctx; session: Session | null; item: Profile; players: Player[]; isStaff: boolean; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(item.username);
  const [label, setLabel] = useState(item.role_label ?? "");
  const [color, setColor] = useState(item.role_color ?? "");
  const [linked, setLinked] = useState(item.linked_player_id ?? "");
  const [newPass, setNewPass] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const busy = ctx.busy === item.user_id;
  const banned = banActive({ is_banned: item.is_banned, banned_until: item.banned_until });
  const linkedPlayer = players.find((player) => player.id === item.linked_player_id);

  const update = (values: Record<string, unknown>, text: string) =>
    ctx.run(item.user_id, async () => {
      const { error } = await ctx.db.from("profiles").update(values).eq("user_id", item.user_id);
      if (error) throw error;
      await onDone();
      return text;
    });

  const removeAccount = (withPlayer: boolean) => {
    const extra = withPlayer ? " También se quitará su jugador del ranking y sus completaciones." : " Su jugador seguirá en el ranking.";
    if (!window.confirm(`¿Borrar por completo la cuenta de ${item.username}?${extra} Esto no se puede deshacer.`)) return;
    return ctx.run(item.user_id, async () => {
      await callAccounts(session, { action: "delete", user_id: item.user_id, delete_player: withPlayer });
      await onDone();
      return `Cuenta de ${item.username} borrada.`;
    });
  };

  const setPassword = () =>
    ctx.run(item.user_id, async () => {
      if (!window.confirm(`¿Cambiar la contraseña de ${item.username}? Dile la nueva por un medio seguro.`)) return;
      await callAccounts(session, { action: "set_password", user_id: item.user_id, password: newPass });
      setNewPass("");
      return `Contraseña de ${item.username} cambiada.`;
    });

  const setEmailNow = () =>
    ctx.run(item.user_id, async () => {
      await callAccounts(session, { action: "set_email", user_id: item.user_id, email: newEmail });
      setNewEmail("");
      await onDone();
      return `Correo de ${item.username} cambiado.`;
    });

  const giveStaff = () =>
    ctx.run(item.user_id, async () => {
      const { error } = await ctx.db.from("staff").insert({
        user_id: item.user_id,
        role: "admin",
        email: item.email,
        display_name: item.username,
        role_label: "Administrador",
        permissions: DEFAULT_ADMIN_PERMS,
      });
      if (error) throw error;
      await onDone();
      return `${item.username} ahora es administrador. Ajusta sus permisos en la pestaña Equipo.`;
    });

  return (
    <article className={`manage-card${banned ? " banned" : ""}`}>
      <button type="button" className="manage-head" onClick={() => setOpen(!open)}>
        <span className="manage-title">
          <strong style={{ color: safeColor(item.role_color) }}>{item.username}</strong>
          <small className="muted">{item.email}{linkedPlayer ? ` · ✔ ${linkedPlayer.username}` : ""} · Conexión: {timeAgo(item.last_seen_at ?? item.created_at)}</small>
        </span>
        <span className="manage-side">
          {item.role_label && <span className="role-tag" style={safeColor(item.role_color) ? { color: item.role_color!, borderColor: item.role_color! } : undefined}>{item.role_label}</span>}
          {isStaff && <span className="badge">STAFF</span>}
          {banned && <span className="badge danger">BANEADO</span>}
          {!isStaff && daysSince(item.last_seen_at ?? item.created_at) >= 7 && <span className="badge danger">INACTIVA</span>}
          <span className="chevron">{open ? "▲" : "▼"}</span>
        </span>
      </button>
      {open && (
        <div className="manage-body">
          <p className="muted help">
            Última conexión: {item.last_seen_at ? new Date(item.last_seen_at).toLocaleString("es-CO") : "sin registro"} ({timeAgo(item.last_seen_at ?? item.created_at)}) · Cuenta creada: {new Date(item.created_at).toLocaleDateString("es-CO")}
          </p>
          {banned && <div className="ban-note">Baneado {banText({ is_banned: true, banned_until: item.banned_until, ban_reason: item.ban_reason })}</div>}
          <div className="admin-grid">
            <div className="field">
              <label>NOMBRE DE LA CUENTA</label>
              <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} />
            </div>
            <div className="field">
              <label>RANGO (ej.: Ayudante, Verificado, Creador)</label>
              <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} />
            </div>
          </div>
          <ColorField label="COLOR DEL RANGO" value={color} onChange={setColor} />
          <div className="field">
            <label>VINCULAR A JUGADOR DEL TOP (verificación)</label>
            <select value={linked} onChange={(e) => setLinked(e.target.value)}>
              <option value="">Sin vincular</option>
              {players.map((player) => (
                <option key={player.id} value={player.id}>{player.username}</option>
              ))}
            </select>
          </div>
          <div className="action-row">
            <button
              className="primary"
              disabled={busy || username.trim().length < 2}
              onClick={() =>
                update(
                  { username: username.trim(), role_label: label.trim() || null, role_color: safeColor(color) ?? null, linked_player_id: linked || null },
                  "Cuenta actualizada.",
                )
              }
            >
              Guardar cuenta
            </button>
            {!isStaff && (
              <button className="secondary" disabled={busy} onClick={giveStaff}>Dar acceso de administrador</button>
            )}
          </div>
          <h4>Zona de control</h4>
          {banned ? (
            <div className="action-row">
              <button className="secondary" disabled={busy} onClick={() => update({ is_banned: false, banned_until: null, ban_reason: null }, "Baneo quitado.")}>
                Quitar baneo
              </button>
            </div>
          ) : (
            <BanForm
              busy={busy}
              label="Banear cuenta"
              onSubmit={(reason, until) => update({ is_banned: true, banned_until: until, ban_reason: reason || null }, "Cuenta baneada.")}
            />
          )}
          {ctx.me.is_owner && (
            <>
              <h4>Acceso (solo owner)</h4>
              <p className="muted help">Las contraseñas no se pueden ver: solo puedes poner una nueva.</p>
              <div className="admin-grid">
                <div className="field">
                  <label>NUEVA CONTRASEÑA (mín. 8)</label>
                  <input type="text" autoComplete="off" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
                  <button className="secondary" disabled={busy || newPass.length < 8} onClick={setPassword}>Cambiar contraseña</button>
                </div>
                <div className="field">
                  <label>NUEVO CORREO</label>
                  <input type="email" autoComplete="off" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder={item.email ?? ""} />
                  <button className="secondary" disabled={busy || !/^\S+@\S+\.\S+$/.test(newEmail)} onClick={setEmailNow}>Cambiar correo</button>
                </div>
              </div>
            </>
          )}
          {ctx.me.is_owner && !(ctx.userId === item.user_id) && (
            <div className="action-row">
              <button className="danger-btn" disabled={busy} onClick={() => removeAccount(false)}>Borrar cuenta</button>
              {item.linked_player_id && (
                <button className="danger-btn" disabled={busy} onClick={() => removeAccount(true)}>Borrar cuenta y jugador</button>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
