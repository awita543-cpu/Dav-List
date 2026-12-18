"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ImagePicker } from "@/components/ImagePicker";
import { uploadImage } from "@/lib/images";
import type { Ctx } from "./types";

export type UnratedLevel = {
  id: string;
  name: string;
  creator: string | null;
  position: number;
  image_url: string | null;
  description: string | null;
};

export function UnratedTab({ ctx }: { ctx: Ctx }) {
  const [levels, setLevels] = useState<UnratedLevel[]>([]);
  const [name, setName] = useState("");
  const [creator, setCreator] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await ctx.db.from("unrated_levels").select("id,name,creator,position,image_url,description").order("position").order("created_at");
    if (error) return ctx.fail(error.message);
    setLevels((data ?? []) as UnratedLevel[]);
  }, [ctx]);

  useEffect(() => {
    load();
  }, [load]);

  const add = (event: FormEvent) => {
    event.preventDefault();
    return ctx.run("unrated-add", async () => {
      const imageUrl = file ? await uploadImage(file, "levels") : null;
      const last = levels.reduce((max, level) => Math.max(max, level.position), 0);
      const { error } = await ctx.db.from("unrated_levels").insert({
        name: name.trim(),
        creator: creator.trim() || null,
        description: description.trim() || null,
        image_url: imageUrl,
        position: last + 1,
      });
      if (error) throw error;
      setName("");
      setCreator("");
      setDescription("");
      setFile(null);
      await load();
      return "Nivel añadido a la lista unrated.";
    });
  };

  const move = (index: number, step: -1 | 1) => {
    const other = levels[index + step];
    const current = levels[index];
    if (!other) return;
    return ctx.run(current.id, async () => {
      const first = await ctx.db.from("unrated_levels").update({ position: other.position }).eq("id", current.id);
      if (first.error) throw first.error;
      const second = await ctx.db.from("unrated_levels").update({ position: current.position }).eq("id", other.id);
      if (second.error) throw second.error;
      await load();
    });
  };

  const save = (level: UnratedLevel, values: Partial<UnratedLevel>) =>
    ctx.run(level.id, async () => {
      const { error } = await ctx.db.from("unrated_levels").update(values).eq("id", level.id);
      if (error) throw error;
      await load();
      return "Nivel actualizado.";
    });

  const remove = (level: UnratedLevel) => {
    if (!window.confirm(`¿Quitar "${level.name}" de la lista unrated?`)) return;
    return ctx.run(level.id, async () => {
      const { error } = await ctx.db.from("unrated_levels").delete().eq("id", level.id);
      if (error) throw error;
      await load();
      return "Nivel eliminado.";
    });
  };

  const changeImage = (level: UnratedLevel, picked: File | null) => {
    if (!picked) return;
    return ctx.run(level.id, async () => {
      const url = await uploadImage(picked, "levels");
      const { error } = await ctx.db.from("unrated_levels").update({ image_url: url }).eq("id", level.id);
      if (error) throw error;
      await load();
      return "Imagen actualizada.";
    });
  };

  return (
    <section>
      <div className="section-head">
        <h2>Lista unrated</h2>
        <span>{levels.length} NIVELES SIN RATE</span>
      </div>
      <form className="form-card" onSubmit={add}>
        <div className="admin-grid">
          <div className="field">
            <label>NOMBRE DEL NIVEL *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
          </div>
          <div className="field">
            <label>CREADOR</label>
            <input value={creator} onChange={(e) => setCreator(e.target.value)} maxLength={60} />
          </div>
        </div>
        <div className="field">
          <label>DESCRIPCIÓN</label>
          <textarea rows={2} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <ImagePicker label="IMAGEN" file={file} onChange={setFile} />
        <button className="primary" disabled={ctx.busy === "unrated-add"}>Añadir a unrated</button>
      </form>
      <div className="stack">
        {levels.map((level, index) => (
          <article className="manage-card" key={level.id}>
            <div className="manage-head">
              <span className="rank">#{index + 1}</span>
              {level.image_url ? <img className="demon-thumb" src={level.image_url} alt="" /> : <span className="avatar-placeholder">◆</span>}
              <span className="manage-title"><strong>{level.name}</strong><small className="muted">{level.creator || "Sin creador"}</small></span>
            </div>
            <div className="manage-body">
              <div className="admin-grid">
                <div className="field">
                  <label>NOMBRE</label>
                  <input defaultValue={level.name} maxLength={100} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== level.name && save(level, { name: e.target.value.trim() })} />
                </div>
                <div className="field">
                  <label>CREADOR</label>
                  <input defaultValue={level.creator ?? ""} maxLength={60} onBlur={(e) => e.target.value.trim() !== (level.creator ?? "") && save(level, { creator: e.target.value.trim() || null })} />
                </div>
              </div>
              <div className="field">
                <label>DESCRIPCIÓN</label>
                <textarea rows={2} maxLength={600} defaultValue={level.description ?? ""} onBlur={(e) => e.target.value.trim() !== (level.description ?? "") && save(level, { description: e.target.value.trim() || null })} />
              </div>
              <label className="upload-label">
                Cambiar imagen
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { changeImage(level, e.target.files?.[0] ?? null); e.target.value = ""; }} />
              </label>
              <div className="action-row">
                <button className="secondary" disabled={!!ctx.busy || index === 0} onClick={() => move(index, -1)}>↑ Subir</button>
                <button className="secondary" disabled={!!ctx.busy || index === levels.length - 1} onClick={() => move(index, 1)}>↓ Bajar</button>
                <button className="secondary" disabled={!!ctx.busy} onClick={() => remove(level)}>Eliminar</button>
              </div>
            </div>
          </article>
        ))}
        {!levels.length && <div className="empty panel">Todavía no hay niveles unrated.</div>}
      </div>
    </section>
  );
}
