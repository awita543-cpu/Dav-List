"use client";

import type { Session } from "@supabase/supabase-js";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { BanForm } from "@/components/BanForm";
import { ColorField } from "@/components/ColorField";
import { banActive, banText, safeColor, DEFAULT_ADMIN_PERMS, type Perms } from "@/lib/perms";
import { PermToggles } from "./PermToggles";
import type { Ctx } from "./types";

type StaffRow = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  role_label: string;
  role_color: string | null;
  is_owner: boolean;
  permissions: Perms;
  is_banned: boolean;
  banned_until: string | null;
  ban_reason: string | null;
  created_at: string;
};

async function callApi(session: Session | null, payload: Record<string, unknown>) {
  const response = await fetch("/api/staff", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify(payload),
  });
  const json = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(json.error ?? "No se pudo completar la acción.");
}

export function TeamTab({ ctx, session }: { ctx: Ctx; session: Session | null }) {
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [query, setQuery] = useState("");

  const reload = useCallback(async () => {
    const { data, error } = await ctx.db.from("staff").select("*").order("created_at");
    if (error) return ctx.fail(error.message);
    setRows(((data ?? []) as StaffRow[]).map((row) => ({ ...row, permissions: row.permissions ?? {} })));
  }, [ctx]);

  useEffect(() => {
    reload();
  }, [reload]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return rows.filter((row) => `${row.email ?? ""} ${row.display_name ?? ""} ${row.role_label}`.toLowerCase().includes(text));
  }, [rows, query]);

  return (
    <section>
      <div className="section-head">
        <h2>Equipo</h2>
        <span>{rows.length} CUENTAS CON RANGO</span>
      </div>
      <CreateStaff ctx={ctx} session={session} onDone={reload} />
      <div className="field">
        <input placeholder="Buscar por correo, nombre o rango…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="stack">
        {visible.map((row) => (
          <StaffCard key={row.user_id} ctx={ctx} session={session} row={row} onDone={reload} />
        ))}
        {!visible.length && <div className="empty panel">No hay resultados.</div>}
      </div>
    </section>
  );
}

function CreateStaff({ ctx, session, onDone }: { ctx: Ctx; session: Session | null; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [label, setLabel] = useState("Administrador");
  const [color, setColor] = useState("");
  const [perms, setPerms] = useState<Perms>({ ...DEFAULT_ADMIN_PERMS });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    return ctx.run("create-staff", async () => {
      await callApi(session, {
        action: "create",
        email,
        password,
        username,
        role_label: label,
        role_color: safeColor(color) ?? null,
        permissions: perms,
      });
      setEmail("");
      setPassword("");
      setUsername("");
      setOpen(false);
      await onDone();
      return `Cuenta creada: ${email}. Pásale el correo y la contraseña a la persona.`;
    });
  };

  return (
    <div className="form-card">
      <button type="button" className="manage-head" onClick={() => setOpen(!open)} style={{ padding: 0 }}>
        <strong>➕ Crear cuenta de administrador</strong>
        <span className="chevron" style={{ marginLeft: "auto" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <form onSubmit={submit}>
          <div className="admin-grid">
            <div className="field">
              <label>CORREO</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label>CONTRASEÑA (mín. 8)</label>
              <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="off" />
            </div>
            <div className="field">
              <label>NOMBRE</label>
              <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} placeholder="Cómo se llama" />
            </div>
            <div className="field">
              <label>NOMBRE DEL RANGO (administrador, ayudante…)</label>
              <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} required />
            </div>
          </div>
          <ColorField label="COLOR DEL RANGO" value={color} onChange={setColor} />
          <h4 className="perm-title">Permisos</h4>
          <PermToggles value={perms} onChange={setPerms} />
          <button className="primary" disabled={ctx.busy === "create-staff"}>
            {ctx.busy === "create-staff" ? "Creando…" : "Crear cuenta"}
          </button>
        </form>
      )}
    </div>
  );
}

function StaffCard({ ctx, session, row, onDone }: { ctx: Ctx; session: Session | null; row: StaffRow; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(row.role_label);
  const [color, setColor] = useState(row.role_color ?? "");
  const [name, setName] = useState(row.display_name ?? "");
  const [perms, setPerms] = useState<Perms>(row.permissions);
  const [password, setPassword] = useState("");
  const busy = ctx.busy === row.user_id;
  const banned = banActive({ is_banned: row.is_banned, banned_until: row.banned_until });
  const isSelf = row.user_id === ctx.userId;

  const update = (values: Record<string, unknown>, text: string) =>
    ctx.run(row.user_id, async () => {
      const { error } = await ctx.db.from("staff").update(values).eq("user_id", row.user_id);
      if (error) throw error;
      await onDone();
      return text;
    });

  const ban = (reason: string, until: string | null) => {
    if (!window.confirm(`¿Banear a ${row.email}? Perderá todos sus permisos y verá el mensaje de baneo.`)) return;
    return update(
      { is_banned: true, banned_until: until, ban_reason: reason || null, banned_at: new Date().toISOString() },
      "Administrador baneado.",
    );
  };

  const remove = () => {
    if (!window.confirm(`¿Quitarle el rango a ${row.email}? Dejará de ser parte del equipo (su cuenta sigue existiendo).`)) return;
    return ctx.run(row.user_id, async () => {
      const { error } = await ctx.db.from("staff").delete().eq("user_id", row.user_id);
      if (error) throw error;
      await onDone();
      return "Rango de administrador quitado.";
    });
  };

  const changePassword = () =>
    ctx.run(row.user_id, async () => {
      await callApi(session, { action: "set_password", user_id: row.user_id, password });
      setPassword("");
      return "Contraseña actualizada.";
    });

  return (
    <article className={`manage-card${banned ? " banned" : ""}`}>
      <button type="button" className="manage-head" onClick={() => setOpen(!open)}>
        <span className="manage-title">
          <strong style={{ color: safeColor(row.role_color) }}>{row.is_owner ? "👑 " : ""}{row.display_name || row.email}</strong>
          <small className="muted">{row.email}</small>
        </span>
        <span className="manage-side">
          <span className="role-tag" style={safeColor(row.role_color) ? { color: row.role_color!, borderColor: row.role_color! } : undefined}>{row.role_label}</span>
          {banned && <span className="badge danger">BANEADO</span>}
          <span className="chevron">{open ? "▲" : "▼"}</span>
        </span>
      </button>
      {open && (
        <div className="manage-body">
          {banned && <div className="ban-note">Baneado {banText({ is_banned: true, banned_until: row.banned_until, ban_reason: row.ban_reason })}</div>}
          {row.is_owner ? (
            <p className="muted help">👑 Esta es la cuenta del owner: tiene todos los permisos y no se puede banear ni eliminar.</p>
          ) : (
            <>
              <div className="admin-grid">
                <div className="field">
                  <label>NOMBRE</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
                </div>
                <div className="field">
                  <label>NOMBRE DEL RANGO</label>
                  <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} />
                </div>
              </div>
              <ColorField label="COLOR DEL RANGO" value={color} onChange={setColor} />
              <h4>Permisos</h4>
              <PermToggles value={perms} onChange={setPerms} />
              <div className="action-row">
                <button
                  className="primary"
                  disabled={busy || !label.trim()}
                  onClick={() =>
                    update(
                      { role_label: label.trim(), role_color: safeColor(color) ?? null, display_name: name.trim() || null, permissions: perms },
                      "Cambios guardados.",
                    )
                  }
                >
                  Guardar rango y permisos
                </button>
              </div>

              <h4>Contraseña</h4>
              <div className="inline-form">
                <input type="text" placeholder="Nueva contraseña (mín. 8)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
                <button className="secondary" disabled={busy || password.length < 8} onClick={changePassword}>Cambiar contraseña</button>
              </div>

              <h4>Zona de control</h4>
              {banned ? (
                <div className="action-row">
                  <button className="secondary" disabled={busy} onClick={() => update({ is_banned: false, banned_until: null, ban_reason: null, banned_at: null }, "Baneo quitado.")}>
                    Quitar baneo
                  </button>
                </div>
              ) : (
                !isSelf && <BanForm busy={busy} label="Banear administrador" onSubmit={ban} />
              )}
              {!isSelf && (
                <div className="action-row">
                  <button className="danger-btn" disabled={busy} onClick={remove}>Quitar rango de administrador</button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </article>
  );
}
