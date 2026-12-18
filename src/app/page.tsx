"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { CountrySelect } from "@/components/CountrySelect";
import { CountryLabel, Flag } from "@/components/Flag";
import { countryByCode } from "@/lib/countries";
import { PlayerName } from "@/components/PlayerName";
import { DIFFICULTIES, diffInfo } from "@/lib/difficulty";
import { safeColor } from "@/lib/perms";
import { Rich } from "@/lib/rich";
import { DEFAULT_MOD_URL, lines, useSiteSettings } from "@/lib/site";
import { supabase } from "@/lib/supabase";

type Player = { id: string; username: string; country: string | null; country_code: string | null; points: number; avatar_url?: string | null; name_color?: string | null; role_label?: string | null; role_color?: string | null; verified?: boolean };
type Demon = { id: string; position: number; name: string; creator: string | null; points: number; image_url?: string | null; name_color?: string | null; creator_color?: string | null; difficulty?: string };

export default function Home() {
  const settings=useSiteSettings(); const [totals,setTotals]=useState({players:0,demons:0}); const [players,setPlayers]=useState<Player[]>([]); const [demons,setDemons]=useState<Demon[]>([]);
  const [tab,setTab]=useState("extreme"); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  const [playerName,setPlayerName]=useState(""); const [country,setCountry]=useState(""); const [demonName,setDemonName]=useState("");
  const [description,setDescription]=useState(""); const [videoUrl,setVideoUrl]=useState(""); const [video,setVideo]=useState<File|null>(null);
  const [sending,setSending]=useState(false); const [submitMessage,setSubmitMessage]=useState(""); const [submitError,setSubmitError]=useState("");

  useEffect(()=>{ async function load(){ if(!supabase){setLoading(false);return;} const [p,d,pc,dc]=await Promise.all([
    supabase.from("player_rankings").select("id,username,country,country_code,avatar_url,points,name_color,role_label,role_color,verified").limit(10),
    supabase.from("demons").select("id,position,name,creator,points,image_url,name_color,creator_color,difficulty").eq("is_active",true).order("position"),
    supabase.from("player_rankings").select("id",{count:"exact",head:true}),
    supabase.from("demons").select("id",{count:"exact",head:true}).eq("is_active",true)
  ]); setTotals({players:pc.count??0,demons:dc.count??0}); if(p.error||d.error)setError("No se pudieron cargar los rankings. Revisa la configuración de Supabase."); setPlayers((p.data??[]) as Player[]);setDemons((d.data??[]) as Demon[]);setLoading(false); } load(); },[]);

  const tabDemons=demons.filter(d=>d.difficulty===tab); const shownDemons=tabDemons.slice(0,10);

  async function submitRecord(e:FormEvent){ e.preventDefault();setSubmitError("");setSubmitMessage("");if(!supabase)return setSubmitError("La base de datos todavía no está conectada.");
    if(!video&&!videoUrl.trim())return setSubmitError("Adjunta un vídeo o pega un enlace de prueba.");
    if(video && (!video.type.startsWith("video/") || video.size>50*1024*1024))return setSubmitError("El archivo debe ser un vídeo de máximo 50 MB.");
    setSending(true);let videoPath:string|null=null;
    try { if(video){ const safeName=video.name.replace(/[^a-zA-Z0-9._-]/g,"_");videoPath=`submissions/${crypto.randomUUID()}-${safeName}`;
      const {error:uploadError}=await supabase.storage.from("dav-media").upload(videoPath,video,{contentType:video.type,upsert:false});if(uploadError)throw uploadError; }
      const {error:insertError}=await supabase.from("submissions").insert({player_name:playerName.trim(),country:countryByCode(country)?.name??null,demon_name:demonName.trim(),description:description.trim(),video_path:videoPath,video_url:videoUrl.trim()||null});
      if(insertError)throw insertError;setSubmitMessage("¡Envío recibido! Tu récord quedó pendiente de revisión.");setPlayerName("");setCountry("");setDemonName("");setDescription("");setVideoUrl("");setVideo(null);const fileInput=document.getElementById("proof-video") as HTMLInputElement|null;if(fileInput)fileInput.value="";
    }catch(err){setSubmitError(err instanceof Error?err.message:"No se pudo enviar el récord.");}finally{setSending(false);} }

  return <main className="shell">
    <header className="topbar"><Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">INDEPENDENT GD RANKINGS</div></Link><nav className="nav"><a href="#players">Jugadores</a><a href="#demons">Demon List</a><a href="#submit">Enviar récord</a><button type="button" onClick={()=>window.dispatchEvent(new Event("dav-show-rules"))}>Reglas · Rules</button><Link href="/cuenta">Mi cuenta</Link><Link href="/admin">Administración</Link></nav></header>
    <section className="hero"><div className="eyebrow">GEOMETRY DASH · COMPETITIVE RANKINGS</div><h1>THE PLAYER <span style={{color:"var(--accent)"}}>RANKING.</span></h1><p>{settings.hero_text}</p><a className="mod-download" href={/^https?:\/\//i.test(settings.mod_url)?settings.mod_url:DEFAULT_MOD_URL} target="_blank" rel="noopener noreferrer">⬇ Download mod</a></section>{settings.announcement&&<div className="notice announcement">📢 {settings.announcement}</div>}
    <section className="stats"><div className="stat"><span>JUGADORES</span><strong>{loading?"—":totals.players}</strong></div><div className="stat"><span>NIVELES</span><strong>{loading?"—":totals.demons}</strong></div><div className="stat"><span>SISTEMA</span><strong>RÉCORDS</strong></div></section>
    {!supabase&&<div className="notice">Base de datos desconectada. Configura las variables de Supabase.</div>}{error&&<div className="notice">{error}</div>}
    <section id="players"><div className="section-head"><h2>Ranking de jugadores</h2><span>TOP 10 · POR PUNTOS</span></div><div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>JUGADOR</th><th className="hide-mobile">PAÍS</th><th style={{textAlign:"right"}}>PUNTOS</th></tr></thead><tbody>{loading?<tr><td colSpan={4} className="empty">Cargando…</td></tr>:players.length?players.map((p,i)=><tr key={p.id}><td className="rank">{String(i+1).padStart(2,"0")}</td><td><div className="player-cell">{p.avatar_url?<img src={p.avatar_url} alt=""/>:<span className="avatar-placeholder">{p.username.slice(0,1).toUpperCase()}</span>}<PlayerName name={p.username} color={p.name_color} roleLabel={p.role_label} roleColor={p.role_color} verified={p.verified}/><Flag code={p.country_code} name={p.country} className="show-mobile"/></div></td><td className="muted hide-mobile"><CountryLabel code={p.country_code} name={p.country}/></td><td className="points">{Number(p.points).toLocaleString("es-CO")}</td></tr>):<tr><td colSpan={4} className="empty">Todavía no hay jugadores.</td></tr>}</tbody></table></div>{totals.players>players.length&&<div className="more-row"><Link href="/jugadores" className="more-btn">Ver más jugadores ({totals.players}) →</Link></div>}</section>
    <section id="demons"><div className="section-head"><h2>Demon List</h2><span>TOP 10 · {diffInfo(tab).label.toUpperCase()}</span></div><div className="tabs">{DIFFICULTIES.map(x=><button type="button" key={x.value} className={`tab${tab===x.value?" on":""}`} onClick={()=>setTab(x.value)}>{x.label} ({demons.filter(d=>d.difficulty===x.value).length})</button>)}</div><div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>NIVEL</th><th className="hide-mobile">CREADOR</th><th style={{textAlign:"right"}}>PUNTOS</th></tr></thead><tbody>{loading?<tr><td colSpan={4} className="empty">Cargando…</td></tr>:shownDemons.length?shownDemons.map((d,i)=><tr key={d.id}><td className="rank">{String(i+1).padStart(2,"0")}</td><td><div className="player-cell">{d.image_url?<img className="demon-thumb" src={d.image_url} alt=""/>:<span className="avatar-placeholder">◆</span>}<strong style={{color:safeColor(d.name_color)}}>{d.name}</strong><span className="diff-badge" style={{color:diffInfo(d.difficulty).color,borderColor:diffInfo(d.difficulty).color}}>{diffInfo(d.difficulty).label}</span></div></td><td className="muted hide-mobile" style={{color:safeColor(d.creator_color)}}>{d.creator||"—"}</td><td className="points">{Number(d.points).toLocaleString("es-CO")}</td></tr>):<tr><td colSpan={4} className="empty">Todavía no hay niveles en esta lista.</td></tr>}</tbody></table></div>{tabDemons.length>shownDemons.length&&<div className="more-row"><Link href={`/demons?d=${tab}`} className="more-btn">Ver más {diffInfo(tab).label} ({tabDemons.length}) →</Link></div>}</section>
    <section id="submit" className="submit-section"><div className="section-head"><h2>Enviar una completación</h2><span>ENVÍO PÚBLICO · SIN CUENTA</span></div><div className="form-card submit-card"><p className="muted">Cualquiera puede enviar un récord, sin cuenta. Indica tu nombre y el nivel, y adjunta tu vídeo desde el celular o pega un enlace. El récord no suma puntos hasta que un administrador lo revise y apruebe.</p><form onSubmit={submitRecord}><div className="admin-grid"><div className="field"><label>NOMBRE DE JUGADOR *</label><input value={playerName} onChange={e=>setPlayerName(e.target.value)} maxLength={40} required placeholder="Tu nickname"/></div><CountrySelect value={country} onChange={setCountry} label="PAÍS (OPCIONAL)"/><div className="field"><label>NIVEL COMPLETADO *</label><input value={demonName} onChange={e=>setDemonName(e.target.value)} maxLength={100} required placeholder="Nombre del demon"/></div><div className="field"><label>VÍDEO DESDE TU DISPOSITIVO</label><input id="proof-video" type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" onChange={e=>setVideo(e.target.files?.[0]??null)}/><small className="muted">Máximo 50 MB en esta configuración. También puedes enviar un enlace.</small></div></div><div className="field"><label>DESCRIPCIÓN (OPCIONAL)</label><textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={1500} rows={4} placeholder="Explica tu récord, versión del juego, si usaste algún modificador permitido, etc."/></div><div className="field"><label>ENLACE DEL VÍDEO (OPCIONAL)</label><input type="url" value={videoUrl} onChange={e=>setVideoUrl(e.target.value)} placeholder="https://youtube.com/... o Google Drive"/></div><button className="primary" disabled={sending}>{sending?"Enviando vídeo y récord…":"Enviar récord"}</button>{submitMessage&&<div className="status">{submitMessage}</div>}{submitError&&<div className="error">{submitError}</div>}</form></div></section>
    <section id="credits" className="credits"><div className="section-head"><h2>Créditos</h2><span>CREDITS</span></div><div className="panel credits-box">{lines(settings.credits).map((line,i)=><p key={i}><Rich text={line}/></p>)}</div></section>
    <footer className="footer"><span>DAV LIST · COMMUNITY RANKINGS</span><span>NOT AFFILIATED WITH POINTERCRATE</span></footer>
  </main>;
}
