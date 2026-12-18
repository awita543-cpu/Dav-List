"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

export function SeenPing() {
  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    const ping = () => {
      db.rpc("touch_seen").then(() => undefined, () => undefined);
    };
    db.auth.getSession().then(({ data }) => {
      if (data.session) ping();
    });
    const { data: { subscription } } = db.auth.onAuthStateChange((event, session) => {
      if (session && event === "SIGNED_IN") ping();
    });
    return () => subscription.unsubscribe();
  }, []);
  return null;
}
