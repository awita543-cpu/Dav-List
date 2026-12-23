"use client";

import { useCallback, useEffect, useState } from "react";
import { readPrefs } from "./prefs";
import { readJson, removeKey, writeJson } from "./qol";

const PREFIX = "dav-view-";

export function useRemembered<T>(key: string, initial: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    if (!readPrefs().remember) return;
    const saved = readJson<T | null>(PREFIX + key, null);
    if (saved !== null && typeof saved === typeof initial) setValue(saved);
  }, [key]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      if (readPrefs().remember) writeJson(PREFIX + key, next);
    },
    [key],
  );

  return [value, update];
}

export function clearRemembered() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach(removeKey);
  } catch {}
}
