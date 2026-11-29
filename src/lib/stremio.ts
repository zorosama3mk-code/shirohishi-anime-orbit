import type { Addon } from "./store";

export function normalizeManifestUrl(input: string) {
  let u = input.trim().replace(/^stremio:\/\//, "https://");
  if (!u.endsWith("manifest.json")) u = u.replace(/\/$/, "") + "/manifest.json";
  return u;
}

export async function fetchManifest(input: string): Promise<Addon> {
  const manifestUrl = normalizeManifestUrl(input);
  const res = await fetch(manifestUrl);
  if (!res.ok) throw new Error("تعذّر جلب ملف manifest.json");
  const m = await res.json();
  if (!m.id || !m.name) throw new Error("ملف manifest غير صالح");
  return {
    manifestUrl,
    base: manifestUrl.replace(/\/manifest\.json$/, ""),
    name: m.name,
    description: m.description ?? "",
    logo: m.logo,
    version: m.version ?? "",
  };
}

export type Stream = { addon: string; title: string; url?: string; externalUrl?: string; infoHash?: string; fileIdx?: number };

export async function fetchStreams(addons: Addon[], kitsuId: string, ep: number): Promise<Stream[]> {
  const ids = [
    ["series", `kitsu:${kitsuId}:${ep}`],
    ["movie", `kitsu:${kitsuId}`],
  ] as const;
  const results = await Promise.allSettled(
    addons.flatMap((a) =>
      ids.map(async ([type, id]) => {
        const r = await fetch(`${a.base}/stream/${type}/${encodeURIComponent(id)}.json`);
        if (!r.ok) return [];
        const j = await r.json();
        return ((j.streams ?? []) as any[]).map((s) => ({
          addon: a.name,
          title: [s.name, s.title ?? s.description].filter(Boolean).join(" — ") || "بث",
          url: s.url,
          externalUrl: s.externalUrl,
          infoHash: s.infoHash,
          ...(typeof s.fileIdx === "number" ? { fileIdx: s.fileIdx } : {}),
        }));
      }),
    ),
  );
  const seen = new Set<string>();
  return results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((s) => s.url || s.infoHash)
    .filter((s) => {
      const k = s.url ?? s.externalUrl ?? s.infoHash ?? s.title;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

export const DEFAULT_SERVER = "http://127.0.0.1:11470";

/** Checks whether a local Stremio streaming server answers. */
export async function pingServer(base: string): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`${base}/settings`, { signal: ctrl.signal });
    clearTimeout(t);
    return r.ok;
  } catch {
    return false;
  }
}

/** Direct file stream of a torrent through the local Stremio server (-1 = largest video file). */
export function torrentUrl(base: string, infoHash: string, fileIdx?: number) {
  return `${base}/${infoHash.toLowerCase()}/${fileIdx ?? -1}`;
}

/** Same stream transcoded to browser-friendly HLS by the Stremio server (for MKV/HEVC/AC3). */
export function transcodeUrl(base: string, mediaUrl: string) {
  const id = Math.random().toString(36).slice(2, 10);
  return `${base}/hlsv2/${id}/master.m3u8?mediaURL=${encodeURIComponent(mediaUrl)}`;
}

export type EmbedServer = { id: string; name: string; tag: string; build: (m: { anilist?: string; mal?: string }, ep: number) => string | null };

export const EMBED_SERVERS: EmbedServer[] = [
  { id: "s1", name: "سيرفر 1", tag: "سريع — مترجم", build: (m, ep) => (m.anilist ? `https://vidsrc.cc/v2/embed/anime/ani${m.anilist}/${ep}/sub` : null) },
  { id: "s2", name: "سيرفر 2", tag: "FHD — جودة عالية", build: (m, ep) => (m.anilist ? `https://player.videasy.net/anime/${m.anilist}/${ep}?color=ff4d6d` : null) },
  { id: "s3", name: "سيرفر 3", tag: "احتياطي بديل", build: (m, ep) => (m.mal ? `https://vidlink.pro/anime/${m.mal}/${ep}/sub` : null) },
  { id: "s4", name: "سيرفر 4", tag: "مدبلج", build: (m, ep) => (m.anilist ? `https://vidsrc.cc/v2/embed/anime/ani${m.anilist}/${ep}/dub` : m.mal ? `https://vidlink.pro/anime/${m.mal}/${ep}/dub` : null) },
];
