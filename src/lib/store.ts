import { useSyncExternalStore } from "react";
import type { Anime } from "./kitsu";

export type Addon = { manifestUrl: string; base: string; name: string; description: string; logo?: string; version: string };
export type WatchItem = Pick<Anime, "id" | "title" | "poster" | "rating" | "year">;

export const TORRENTIO: Addon = {
  manifestUrl: "https://torrentio.strem.fun/manifest.json",
  base: "https://torrentio.strem.fun",
  name: "Torrentio",
  description: "مصادر التورنت للحلقات",
  version: "",
};

export const DEFAULT_ADDONS: Addon[] = [TORRENTIO];

/** Catalog-only addons have no stream endpoint; asking them for episodes only produces errors. */
const CATALOG_ONLY = ["https://anime-kitsu.strem.fun"];
export const streamAddons = (addons: Addon[]) => addons.filter((a) => !CATALOG_ONLY.includes(a.base.replace(/\/$/, "")));

const listeners = new Set<() => void>();
const cache = new Map<string, unknown>();

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  if (!cache.has(key)) {
    try {
      const raw = localStorage.getItem(key);
      cache.set(key, raw ? JSON.parse(raw) : fallback);
    } catch {
      cache.set(key, fallback);
    }
  }
  return cache.get(key) as T;
}
function write<T>(key: string, v: T) {
  cache.set(key, v);
  localStorage.setItem(key, JSON.stringify(v));
  listeners.forEach((l) => l());
}
const sub = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

const EMPTY: never[] = [];
function useKey<T>(key: string, fallback: T, server: T) {
  return useSyncExternalStore(sub, () => read(key, fallback), () => server);
}

export function withDefaultAddons(addons: Addon[]): Addon[] {
  return addons.some((a) => a.base === TORRENTIO.base) ? addons : [TORRENTIO, ...addons];
}

export const useAddons = () => withDefaultAddons(useKey<Addon[]>("shiro.addons", DEFAULT_ADDONS, EMPTY));
export const useWatchlist = () => useKey<WatchItem[]>("shiro.watchlist", EMPTY, EMPTY);

export function addAddon(a: Addon) {
  const list = read<Addon[]>("shiro.addons", DEFAULT_ADDONS).filter((x) => x.base !== a.base);
  write("shiro.addons", [...list, a]);
}
export function removeAddon(base: string) {
  write("shiro.addons", read<Addon[]>("shiro.addons", DEFAULT_ADDONS).filter((x) => x.base !== base));
}
export function toggleWatch(item: WatchItem) {
  const list = read<WatchItem[]>("shiro.watchlist", EMPTY);
  write(
    "shiro.watchlist",
    list.some((x) => x.id === item.id) ? list.filter((x) => x.id !== item.id) : [item, ...list],
  );
}

export const useServerUrl = () => useKey<string>("shiro.server", "http://127.0.0.1:11470", "http://127.0.0.1:11470");
export const setServerUrl = (u: string) => write("shiro.server", u.trim().replace(/\/$/, ""));
