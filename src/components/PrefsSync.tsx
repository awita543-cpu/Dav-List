"use client";

import { useEffect } from "react";
import { startSync } from "@/lib/sync";

export function PrefsSync() {
  useEffect(() => startSync(), []);
  return null;
}
