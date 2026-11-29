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

export type Stream = { addon: string; title: string; url?: string; externalUrl?: string; infoHash?: string };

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
        }));
      }),
    ),
  );
  const seen = new Set<string>();
  return results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((s) => {
      const k = s.url ?? s.externalUrl ?? s.infoHash ?? s.title;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}
