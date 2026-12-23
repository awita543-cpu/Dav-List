export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export const FAV_KEY = "dav-fav-demons";
export const FAV_EVENT = "dav-fav-change";

export const UNRATED_FAV_KEY = "dav-fav-unrated";

export const readFavs = (key: string = FAV_KEY): string[] => {
  const list = readJson<unknown>(key, []);
  return Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : [];
};

export function toggleFav(id: string, key: string = FAV_KEY): string[] {
  const current = readFavs(key);
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  writeJson(key, next);
  window.dispatchEvent(new Event(FAV_EVENT));
  return next;
}

export const queryParam = (name: string): string => new URLSearchParams(window.location.search).get(name) ?? "";
