import type { Stream } from "./stremio";
import { magnetLink } from "./sources";

/** Public WebRTC trackers: browsers can only reach WebTorrent peers through these. */
export const WEB_TRACKERS = [
  "wss://tracker.openwebtorrent.com",
  "wss://tracker.webtorrent.dev",
  "wss://tracker.btorrent.xyz",
  "wss://tracker.files.fm:7073/announce",
];

// Pinned build with integrity so a changed CDN file is refused instead of executed.
const SCRIPT = "https://cdn.jsdelivr.net/npm/webtorrent@1.9.7/webtorrent.min.js";
const INTEGRITY = "sha384-oTt61We1oRUzsoC+3lcnJwVr/urtAOUZKXBN79Ybx/Qi/p83arPTRVE0/3F6r3Bi";

export type WtFile = { name: string; length: number; renderTo: (el: HTMLVideoElement, opts: { autoplay: boolean; controls: boolean }, cb?: (err: Error | null) => void) => void };
export type WtTorrent = { files: WtFile[]; numPeers: number; downloadSpeed: number; progress: number; on: (ev: string, cb: (...a: unknown[]) => void) => void; destroy: () => void };
export type WtClient = { add: (magnet: string, opts: { announce: string[] }, cb: (t: WtTorrent) => void) => WtTorrent; on: (ev: string, cb: (e: unknown) => void) => void; destroy: () => void };
type WtCtor = new () => WtClient;

let loading: Promise<WtCtor> | null = null;
export function loadWebTorrent(): Promise<WtCtor> {
  const w = window as unknown as { WebTorrent?: WtCtor };
  if (w.WebTorrent) return Promise.resolve(w.WebTorrent);
  loading ??= new Promise<WtCtor>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = SCRIPT; el.integrity = INTEGRITY; el.crossOrigin = "anonymous"; el.async = true;
    el.onload = () => (w.WebTorrent ? resolve(w.WebTorrent) : reject(new Error("WebTorrent missing")));
    el.onerror = () => { loading = null; el.remove(); reject(new Error("WebTorrent failed to load")); };
    document.head.appendChild(el);
  });
  return loading;
}

/** Magnet for the in-browser engine: the source's own trackers plus the WebRTC ones. */
export function webMagnet(s: Stream) {
  return magnetLink(s) + WEB_TRACKERS.map((t) => `&tr=${encodeURIComponent(t)}`).join("");
}

const VIDEO = /\.(mp4|m4v|mkv|webm|mov|avi)$/i;
/** The episode's file: the addon's fileIdx when given, otherwise the largest video. */
export function pickVideoFile<T extends { name: string; length: number }>(files: T[], fileIdx?: number): T | undefined {
  if (fileIdx !== undefined && fileIdx >= 0 && files[fileIdx]) return files[fileIdx];
  const videos = files.filter((f) => VIDEO.test(f.name));
  return (videos.length ? videos : files).reduce<T | undefined>((a, f) => (!a || f.length > a.length ? f : a), undefined);
}

export function formatSpeed(bytesPerSec: number) {
  if (bytesPerSec >= 1048576) return `${(bytesPerSec / 1048576).toFixed(1)} MB/s`;
  return `${Math.round(bytesPerSec / 1024)} KB/s`;
}
