"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Item = { key: string; label: string; hint: string; href: string };

const PAGES: Item[] = [
  { key: "p-home", label: "Inicio", hint: "Página", href: "/" },
  { key: "p-players", label: "Todos los jugadores", hint: "Página", href: "/jugadores" },
  { key: "p-demons", label: "Demon List", hint: "Página", href: "/demons" },
  { key: "p-unrated", label: "Niveles sin rate", hint: "Página", href: "/unrated" },
  { key: "p-submit", label: "Enviar un récord", hint: "Página", href: "/#submit" },
  { key: "p-account", label: "Mi cuenta", hint: "Página", href: "/cuenta" },
  { key: "p-admin", label: "Administración", hint: "Página", href: "/admin" },
];

const norm = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function QuickNav() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [data, setData] = useState<Item[]>([]);
  const loaded = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (loaded.current || !supabase) return;
    loaded.current = true;
    const [players, demons, unrated] = await Promise.all([
      supabase.from("player_rankings").select("id,username").limit(500),
      supabase.from("demons").select("id,name,difficulty").eq("is_active", true).limit(500),
      supabase.from("unrated_levels").select("id,name").limit(500),
    ]);
    const items: Item[] = [];
    for (const row of (players.data ?? []) as { id: string; username: string }[]) {
      items.push({ key: `u-${row.id}`, label: row.username, hint: "Jugador", href: `/jugadores?q=${encodeURIComponent(row.username)}` });
    }
    for (const row of (demons.data ?? []) as { id: string; name: string; difficulty: string }[]) {
      items.push({ key: `d-${row.id}`, label: row.name, hint: "Demon", href: `/demons?d=${encodeURIComponent(row.difficulty)}&q=${encodeURIComponent(row.name)}` });
    }
    for (const row of (unrated.data ?? []) as { id: string; name: string }[]) {
      items.push({ key: `n-${row.id}`, label: row.name, hint: "Unrated", href: `/unrated?q=${encodeURIComponent(row.name)}` });
    }
    setData(items);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("dav-quicknav", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("dav-quicknav", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setCursor(0);
    load();
    const timer = setTimeout(() => input.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open, load]);

  const results = useMemo(() => {
    const text = norm(query.trim());
    if (!text) return PAGES;
    return [...PAGES, ...data].filter((item) => norm(item.label).includes(text)).slice(0, 30);
  }, [query, data]);

  const go = (item?: Item) => {
    if (!item) return;
    setOpen(false);
    window.location.assign(item.href);
  };

  if (!open) return null;

  return (
    <div className="qn-backdrop no-sound" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div className="qn-card" role="dialog" aria-label="Búsqueda rápida">
        <input
          ref={input}
          className="qn-input"
          value={query}
          placeholder="Busca un jugador, un nivel o una página…"
          onChange={(event) => { setQuery(event.target.value); setCursor(0); }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") { event.preventDefault(); setCursor((value) => Math.min(results.length - 1, value + 1)); }
            else if (event.key === "ArrowUp") { event.preventDefault(); setCursor((value) => Math.max(0, value - 1)); }
            else if (event.key === "Enter") { event.preventDefault(); go(results[cursor]); }
          }}
        />
        <div className="qn-list">
          {results.map((item, index) => (
            <button type="button" key={item.key} className={`qn-item${index === cursor ? " on" : ""}`} onMouseEnter={() => setCursor(index)} onClick={() => go(item)}>
              <span>{item.label}</span>
              <small>{item.hint}</small>
            </button>
          ))}
          {!results.length && <div className="qn-empty">Sin resultados.</div>}
        </div>
        <div className="qn-foot"><span>↑↓ moverte</span><span>Enter abrir</span><span>Esc cerrar</span></div>
      </div>
    </div>
  );
}
