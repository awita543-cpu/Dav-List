"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BanForm } from "@/components/BanForm";
import { ColorField } from "@/components/ColorField";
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
};

export function AccountsTab({ ctx, players }: { ctx: Ctx; players: Player[] }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const reload = useCallback(async () => {
    const [prof, staff] = await Promise.all([
      ctx.db.from("profiles").select("*").order("created_at", { ascending: false }),
      ctx.db.from("staff").select("user_id"),
    ]);
    if (prof.error) return ctx.fail(prof.error.message);
    setProfiles((prof.data ?? []) as Profile[]);
    setStaffIds(((staff.data ?? []) as { user_id: string }[]).map((row) => row.user_id));
  }, [ctx]);

  useEffect(() => {
    reload();
  }, [reload]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return profiles.filter((item) => `${item.username} ${item.email ?? ""}`.toLowerCase().includes(text));
  }, [profiles, query]);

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
      <div className="stack">
        {visible.map((item) => (
          <ProfileCard key={item.user_id} ctx={ctx} item={item} players={players} isStaff={staffIds.includes(item.user_id)} onDone={reload} />
        ))}
        {!visible.length && <div className="empty panel">No hay cuentas.</div>}
      </div>
    </section>
  );
}

function ProfileCard({ ctx, item, players, isStaff, onDone }: { ctx: Ctx; item: Profile; players: Player[]; isStaff: boolean; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(item.username);
  const [label, setLabel] = useState(item.role_label ?? "");
  const [color, setColor] = useState(item.role_color ?? "");
  const [linked, setLinked] = useState(item.linked_player_id ?? "");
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
          <small className="muted">{item.email}{linkedPlayer ? ` · ✔ ${linkedPlayer.username}` : ""}</small>
        </span>
        <span className="manage-side">
          {item.role_label && <span className="role-tag" style={safeColor(item.role_color) ? { color: item.role_color!, borderColor: item.role_color! } : undefined}>{item.role_label}</span>}
          {isStaff && <span className="badge">STAFF</span>}
          {banned && <span className="badge danger">BANEADO</span>}
          <span className="chevron">{open ? "▲" : "▼"}</span>
        </span>
      </button>
      {open && (
        <div className="manage-body">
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
        </div>
      )}
    </article>
  );
}
