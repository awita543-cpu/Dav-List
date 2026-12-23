"use client";

import { applyPrefs, DEFAULT_PREFS, PREFS_EVENT, PREFS_KEY, readPrefs, type Prefs } from "./prefs";
import { readJson, writeJson } from "./qol";
import { supabase } from "./supabase";
import { isTheme, THEME_EVENT, THEME_KEY } from "./themes";
import { setTheme } from "./useTheme";

export const SYNC_EVENT = "dav-sync";

const META_KEY = "dav-sync-meta";
const OFF_KEY = "dav-sync-off";
const LOCAL_ONLY: (keyof Prefs)[] = ["layout", "dock", "bigTouch"];

type Meta = { at: number; owner: string };
type Remote = { at?: number; theme?: string | null; prefs?: Record<string, unknown> };

let applying = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let status = "";

const meta = () => readJson<Meta>(META_KEY, { at: 0, owner: "" });
export const syncStatus = () => status;
export const syncEnabled = () => readJson<boolean>(OFF_KEY, false) !== true;

function report(text: string) {
  status = text;
  window.dispatchEvent(new Event(SYNC_EVENT));
}

function snapshot(): Remote {
  const current = readPrefs();
  const changed: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]) {
    if (!LOCAL_ONLY.includes(key) && current[key] !== DEFAULT_PREFS[key]) changed[key] = current[key];
  }
  let theme: string | null = null;
  try {
    theme = localStorage.getItem(THEME_KEY);
  } catch {}
  return { at: meta().at, theme, prefs: changed };
}

async function push() {
  if (!supabase || !syncEnabled()) return;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;
  writeJson(META_KEY, { at: meta().at, owner: user.id });
  const { error } = await supabase.auth.updateUser({ data: { dav_prefs: snapshot() } });
  report(error ? "No se pudo sincronizar. Se reintentará con el próximo cambio." : "Ajustes sincronizados.");
}

function adopt(remote: Remote, owner: string) {
  const current = readPrefs();
  const next: Record<string, unknown> = { ...DEFAULT_PREFS };
  for (const key of LOCAL_ONLY) next[key] = current[key];
  for (const [key, value] of Object.entries(remote.prefs ?? {})) {
    const known = key as keyof Prefs;
    if (key in DEFAULT_PREFS && !LOCAL_ONLY.includes(known) && typeof value === typeof DEFAULT_PREFS[known]) next[key] = value;
  }
  applying = true;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {}
  writeJson(META_KEY, { at: remote.at ?? 0, owner });
  setTheme(isTheme(remote.theme) ? remote.theme : null);
  applyPrefs(readPrefs());
  window.dispatchEvent(new Event(PREFS_EVENT));
  applying = false;
  report("Ajustes recibidos de tu cuenta.");
}

export async function pull() {
  if (!supabase || !syncEnabled()) return;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return;
  const remote = user.user_metadata?.dav_prefs as Remote | undefined;
  const local = meta();
  const otherOwner = !!local.owner && local.owner !== user.id;
  if (remote && (otherOwner || (remote.at ?? 0) > local.at)) adopt(remote, user.id);
  else if (!otherOwner && local.at > (remote?.at ?? 0)) await push();
}

export function localChanged() {
  if (applying) return;
  writeJson(META_KEY, { at: Date.now(), owner: meta().owner });
  clearTimeout(timer);
  timer = setTimeout(push, 1200);
}

export function setSyncEnabled(on: boolean) {
  writeJson(OFF_KEY, !on);
  if (on) pull();
  else report("");
}

export function startSync() {
  if (!supabase) return () => {};
  window.addEventListener(PREFS_EVENT, localChanged);
  window.addEventListener(THEME_EVENT, localChanged);
  pull();
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") setTimeout(pull, 0);
  });
  return () => {
    window.removeEventListener(PREFS_EVENT, localChanged);
    window.removeEventListener(THEME_EVENT, localChanged);
    data.subscription.unsubscribe();
  };
}
