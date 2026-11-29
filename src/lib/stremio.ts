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

export type Stream = {
  addon: string;
  title: string;
  url?: string;
  externalUrl?: string;
  infoHash?: string;
  fileIdx?: number;
  sources?: string[];
  size?: number;
};

export type StreamResult = { streams: Stream[]; failed: string[] };

export async function fetchSourceResults(addons: Addon[], kitsuId: string, ep: number, movie = false, signal?: AbortSignal): Promise<StreamResult> {
  const type = movie ? "movie" : "series";
  const id = movie ? `kitsu:${kitsuId}` : `kitsu:${kitsuId}:${ep}`;
  const results = await Promise.allSettled(
    addons.map(async (a) => {
        const timeout = AbortSignal.timeout(15_000);
        const r = await fetch(`${a.base}/stream/${type}/${encodeURIComponent(id)}.json`, {
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
        if (!r.ok) throw new Error(a.name);
        const j = await r.json();
        return ((j.streams ?? []) as any[]).map((s) => ({
          addon: a.name,
          title: [s.name, s.title ?? s.description].filter(Boolean).join(" — ") || "بث",
          ...(typeof s.url === "string" && /^https?:\/\//i.test(s.url) ? { url: s.url } : {}),
          ...(typeof s.externalUrl === "string" ? { externalUrl: s.externalUrl } : {}),
          ...(typeof s.infoHash === "string" && /^[a-f\d]{40}$/i.test(s.infoHash) ? { infoHash: s.infoHash } : {}),
          ...(typeof s.fileIdx === "number" ? { fileIdx: s.fileIdx } : {}),
          ...(Array.isArray(s.sources) ? { sources: s.sources.filter((x: unknown) => typeof x === "string") } : {}),
          ...(typeof s.behaviorHints?.videoSize === "number" ? { size: s.behaviorHints.videoSize } : {}),
        }));
    }),
  );
  const seen = new Set<string>();
  const streams = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((s) => s.url || s.infoHash)
    .filter((s) => {
      const k = s.url ?? `${s.infoHash}:${s.fileIdx ?? -1}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  return { streams, failed: results.flatMap((r, i) => r.status === "rejected" ? [addons[i]?.name ?? "إضافة"] : []) };
}

export async function fetchStreams(addons: Addon[], kitsuId: string, ep: number): Promise<Stream[]> {
  return (await fetchSourceResults(addons, kitsuId, ep)).streams;
}

export const DEFAULT_SERVER = "http://127.0.0.1:11470";

/** Checks whether a local Stremio streaming server answers. */
export async function pingServer(base: string): Promise<boolean> {
  try {
    const r = await fetch(`${base}/settings`, { signal: AbortSignal.timeout(2500) });
    return r.ok;
  } catch {
    return false;
  }
}

/** Direct file stream of a torrent through the local Stremio server (-1 = largest video file). */
export function torrentUrl(base: string, infoHash: string, fileIdx?: number, sources: string[] = []) {
  const trackers = sources.filter((s) => s.startsWith("tracker:")).map((s) => `tr=${encodeURIComponent(s.slice(8))}`);
  return `${base}/${infoHash.toLowerCase()}/${fileIdx ?? -1}${trackers.length ? `?${trackers.join("&")}` : ""}`;
}

/** Same stream transcoded to browser-friendly HLS by the Stremio server (for MKV/HEVC/AC3). */
export function transcodeUrl(base: string, mediaUrl: string) {
  const id = Math.random().toString(36).slice(2, 10);
  return `${base}/hlsv2/${id}/master.m3u8?mediaURL=${encodeURIComponent(mediaUrl)}`;
}

export type EmbedServer = { id: string; name: string; tag: string; build: (m: { anilist?: string; mal?: string }, ep: number) => string | null };

const animeId = (m: { anilist?: string; mal?: string }) => m.mal ?? m.anilist ?? null;

export const EMBED_SERVERS: EmbedServer[] = [
  { id: "s1", name: "سيرفر 1", tag: "Vidlink — مترجم", build: (m, ep) => { const id = animeId(m); return id ? `https://vidlink.pro/anime/${id}/${ep}/sub` : null; } },
  { id: "s2", name: "سيرفر 2", tag: "Vidlink — مدبلج", build: (m, ep) => { const id = animeId(m); return id ? `https://vidlink.pro/anime/${id}/${ep}/dub` : null; } },
  { id: "s3", name: "سيرفر 3", tag: "2Embed", build: (m, ep) => { const id = animeId(m); return id ? `https://2embed.cc/embedtv/${id}&s=1&e=${ep}` : null; } },
  { id: "s4", name: "سيرفر 4", tag: "احتياطي بديل", build: (m, ep) => (m.anilist ? `https://vidsrc.icu/embed/anime/${m.anilist}/${ep}/0` : null) },
];
