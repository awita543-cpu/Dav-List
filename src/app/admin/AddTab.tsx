"use client";

import { FormEvent, useState } from "react";
import { ColorField } from "@/components/ColorField";
import { CountrySelect } from "@/components/CountrySelect";
import { ImagePicker } from "@/components/ImagePicker";
import { countryByCode } from "@/lib/countries";
import { uploadImage } from "@/lib/images";
import { DIFFICULTIES } from "@/lib/difficulty";
import { safeColor } from "@/lib/perms";
import { parsePoints } from "@/lib/points";
import type { Ctx } from "./types";

export function AddTab({ ctx }: { ctx: Ctx }) {
  return (
    <div className="admin-grid top-gap">
      {ctx.can("add_players") && <AddPlayerForm ctx={ctx} />}
      {ctx.can("add_demons") && <AddDemonForm ctx={ctx} />}
    </div>
  );
}

function AddPlayerForm({ ctx }: { ctx: Ctx }) {
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [rank, setRank] = useState("");
  const [initialPoints, setInitialPoints] = useState("");
  const [color, setColor] = useState("");
  const [description, setDescription] = useState("");
  const busy = ctx.busy === "add-player";
  const canPoints = ctx.can("manage_points");
  const canRank = ctx.can("move_rank") || canPoints;
  const canProfile = ctx.can("edit_profiles");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nickname = username.trim();
    if (!nickname) return;
    return ctx.run("add-player", async () => {
      const avatar = file ? await uploadImage(file, "avatars") : null;
      const country = countryByCode(code);
      const { data, error } = await ctx.db
        .from("players")
        .insert({
          username: nickname,
          country: country?.name ?? null,
          country_code: country?.code ?? null,
          avatar_url: avatar,
          manual_points: rank || !canPoints ? 0 : Math.max(0, parsePoints(initialPoints) || 0),
          ...(canProfile ? { name_color: safeColor(color) ?? null, description: description.trim() || null } : {}),
        })
        .select("id")
        .single();
      if (error) throw error;
      if (rank && canRank) {
        const placed = await ctx.db.rpc("player_set_rank", { p_id: data.id, p_rank: Math.max(1, Math.floor(Number(rank))) });
        if (placed.error) throw placed.error;
      }
      setUsername("");
      setCode("");
      setFile(null);
      setRank("");
      setInitialPoints("");
      setColor("");
      setDescription("");
      return rank ? `Jugador añadido en el puesto #${rank}.` : "Jugador añadido.";
    });
  };

  return (
    <div className="form-card">
      <h3>Añadir jugador</h3>
      <form onSubmit={submit}>
        <div className="field">
          <label>NICKNAME</label>
          <input value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={40} />
        </div>
        <CountrySelect value={code} onChange={setCode} />
        <ImagePicker label="FOTO DE PERFIL (OPCIONAL)" file={file} onChange={setFile} />
        {canRank && (
          <div className="field">
            <label>PUESTO EN EL RANKING (OPCIONAL)</label>
            <input type="number" min="1" value={rank} onChange={(event) => setRank(event.target.value)} placeholder="1 = Top 1, el anterior baja al 2" />
          </div>
        )}
        {canProfile && (
          <>
            <ColorField label="COLOR DEL NOMBRE (OPCIONAL)" value={color} onChange={setColor} />
            <div className="field">
              <label>DESCRIPCIÓN (OPCIONAL)</label>
              <textarea rows={3} maxLength={600} value={description} onChange={(event) => setDescription(event.target.value)} />
            </div>
          </>
        )}
        {canPoints && !rank && (
          <div className="field">
            <label>PUNTOS INICIALES (OPCIONAL)</label>
            <input type="number" min="0" step="0.01" value={initialPoints} onChange={(event) => setInitialPoints(event.target.value)} />
          </div>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Añadiendo…" : "Añadir jugador"}
        </button>
      </form>
    </div>
  );
}

function AddDemonForm({ ctx }: { ctx: Ctx }) {
  const [name, setName] = useState("");
  const [creator, setCreator] = useState("");
  const [position, setPosition] = useState("");
  const [points, setPoints] = useState("1000");
  const [file, setFile] = useState<File | null>(null);
  const [active, setActive] = useState(true);
  const [nameColor, setNameColor] = useState("");
  const [creatorColor, setCreatorColor] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState("extreme");
  const busy = ctx.busy === "add-demon";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const title = name.trim();
    if (!title) return;
    return ctx.run("add-demon", async () => {
      const image = file ? await uploadImage(file, "levels") : null;
      const { error } = await ctx.db.rpc("demon_insert", {
        p_name: title,
        p_creator: creator.trim() || null,
        p_position: position ? Math.max(1, Math.floor(Number(position))) : null,
        p_points: Math.max(0, parsePoints(points) || 0),
        p_image_url: image,
        p_active: active,
        p_description: description.trim() || null,
        p_name_color: safeColor(nameColor) ?? null,
        p_creator_color: safeColor(creatorColor) ?? null,
        p_difficulty: difficulty,
      });
      if (error) throw error;
      setName("");
      setCreator("");
      setPosition("");
      setFile(null);
      setNameColor("");
      setCreatorColor("");
      setDescription("");
      return position ? `Nivel añadido en el puesto #${position} de su lista; los demás de esa lista bajaron un lugar.` : "Nivel añadido al final de la lista.";
    });
  };

  return (
    <div className="form-card">
      <h3>Añadir nivel</h3>
      <form onSubmit={submit}>
        <div className="field">
          <label>NOMBRE DEL NIVEL</label>
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} />
        </div>
        <div className="field">
          <label>CREADOR (OPCIONAL)</label>
          <input value={creator} onChange={(event) => setCreator(event.target.value)} maxLength={60} />
        </div>
        <ColorField label="COLOR DEL NOMBRE DEL NIVEL (OPCIONAL)" value={nameColor} onChange={setNameColor} />
        <ColorField label="COLOR DEL CREADOR (OPCIONAL)" value={creatorColor} onChange={setCreatorColor} />
        <div className="field">
          <label>DESCRIPCIÓN (OPCIONAL)</label>
          <textarea rows={3} maxLength={600} value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        <ImagePicker label="IMAGEN DEL NIVEL" file={file} onChange={setFile} wide />
        <div className="field">
          <label>LISTA / DIFICULTAD</label>
          <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
            {DIFFICULTIES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>POSICIÓN EN LA LISTA</label>
          <input type="number" min="1" value={position} onChange={(event) => setPosition(event.target.value)} placeholder="Vacío = al final. 1 = Top 1 de esa lista" />
        </div>
        <div className="field">
          <label>VALOR EN PUNTOS</label>
          <input type="number" min="0" step="0.01" value={points} onChange={(event) => setPoints(event.target.value)} />
        </div>
        <label className="check">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Visible en la lista pública
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Añadiendo…" : "Añadir nivel"}
        </button>
      </form>
    </div>
  );
}
