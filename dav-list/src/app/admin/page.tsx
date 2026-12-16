"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Admin() {
  const [session, setSession] = useState<any>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [username,setUsername]=useState("");
  const [country,setCountry]=useState("");
  const [demonName,setDemonName]=useState("");
  const [creator,setCreator]=useState("");
  const [position,setPosition]=useState("1");
  const [points,setPoints]=useState("1000");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  useEffect(()=>{
    if(!supabase)return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);

  async function login(e:FormEvent){
    e.preventDefault();setError("");setMessage("");
    if(!supabase)return setError("Configure Supabase first.");
    const {error}=await supabase.auth.signInWithPassword({email,password});
    if(error)setError(error.message);
  }
  async function addPlayer(e:FormEvent){
    e.preventDefault();setError("");setMessage("");
    if(!supabase)return;
    const {error}=await supabase.from("players").insert({username:username.trim(),country:country.trim()||null});
    if(error)setError(error.message);else{setMessage("Player added.");setUsername("");setCountry("");}
  }
  async function addDemon(e:FormEvent){
    e.preventDefault();setError("");setMessage("");
    if(!supabase)return;
    const {error}=await supabase.from("demons").insert({name:demonName.trim(),creator:creator.trim()||null,position:Number(position),points:Number(points),is_active:true});
    if(error)setError(error.message);else{setMessage("Demon added.");setDemonName("");setCreator("");}
  }

  return <main className="shell">
    <header className="topbar"><Link href="/" className="brand">DAV<span>.</span>LIST<div className="kicker">ADMINISTRATION</div></Link><nav className="nav"><Link href="/">← Public list</Link></nav></header>
    <section className="hero"><div className="eyebrow">CONTROL PANEL</div><h1>ADMIN<span style={{color:"var(--accent)"}}>ISTRATION.</span></h1><p>Manage the DAV List database. Only approved staff accounts can make changes.</p></section>
    {!supabase ? <div className="notice">Supabase is not configured. Follow the README setup instructions first.</div> : !session ? <div className="form-card" style={{maxWidth:430}}><h3>Staff login</h3><form onSubmit={login}><div className="field"><label>EMAIL</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div><div className="field"><label>PASSWORD</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></div><button className="primary">Sign in</button></form></div> : <>
      <div className="notice">Signed in as {session.user.email}. Database permissions still determine which actions this account can perform.</div>
      <div className="admin-grid" style={{marginTop:16}}>
        <div className="form-card"><h3>Add player</h3><form onSubmit={addPlayer}><div className="field"><label>PLAYER USERNAME</label><input value={username} onChange={e=>setUsername(e.target.value)} required maxLength={40}/></div><div className="field"><label>COUNTRY (OPTIONAL)</label><input value={country} onChange={e=>setCountry(e.target.value)} maxLength={40}/></div><button className="primary">Add player</button></form></div>
        <div className="form-card"><h3>Add demon</h3><form onSubmit={addDemon}><div className="field"><label>LEVEL NAME</label><input value={demonName} onChange={e=>setDemonName(e.target.value)} required maxLength={100}/></div><div className="field"><label>CREATOR (OPTIONAL)</label><input value={creator} onChange={e=>setCreator(e.target.value)} maxLength={80}/></div><div className="field"><label>LIST POSITION</label><input type="number" min="1" value={position} onChange={e=>setPosition(e.target.value)} required/></div><div className="field"><label>POINT VALUE</label><input type="number" min="0" value={points} onChange={e=>setPoints(e.target.value)} required/></div><button className="primary">Add demon</button></form></div>
      </div>
      <div style={{marginTop:16}}><button className="secondary" onClick={()=>supabase?.auth.signOut()}>Sign out</button></div>
    </>}
    {message&&<div className="status">{message}</div>}{error&&<div className="error">{error}</div>}
    <footer className="footer"><span>DAV LIST · ADMIN</span><span>STAFF ACCESS ONLY</span></footer>
  </main>;
}
