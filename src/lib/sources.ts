import { strToU8, zlibSync } from "fflate";
import type { Stream } from "./stremio";

export type SourceFilter = "all" | "1080" | "720";

export function sourceDetails(stream: Stream) {
  const text = stream.title;
  const resolution = /\b(2160p?|4k|uhd)\b/i.test(text) ? 2160 : /\b1080p?\b/i.test(text) ? 1080 : /\b720p?\b/i.test(text) ? 720 : /\b480p?\b/i.test(text) ? 480 : 0;
  const source = /\bremux\b/i.test(text) ? "Remux" : /\bblu[ .-]?ray\b/i.test(text) ? "BluRay" : /\bbd[ .-]?rip\b/i.test(text) ? "BDRip" : /\bbd\b/i.test(text) ? "BluRay" : /\bweb[ .-]?dl\b/i.test(text) ? "WEB-DL" : /\bweb[ .-]?rip\b/i.test(text) ? "WEBRip" : null;
  const sourceRank = source && ["Remux", "BluRay", "BDRip"].includes(source) ? 3 : source === "WEB-DL" ? 2 : source === "WEBRip" ? 1 : 0;
  const dualAudio = /dual[ .-]?audio|multi[ .-]?audio/i.test(text);
  const audio = /true[ .-]?hd|dts[ .-]?hd|flac|atmos/i.test(text) ? (text.match(/true[ .-]?hd|dts[ .-]?hd|flac|atmos/i)?.[0] ?? "Lossless").toUpperCase() : null;
  const size = stream.size ? `${(stream.size / 1024 ** 3).toFixed(2)} GB` : text.match(/\b\d+(?:\.\d+)?\s*(?:GB|MB|GiB|MiB|TB)\b/i)?.[0] ?? null;
  const seeders = Number(text.match(/👤\s*(\d+)/)?.[1] ?? 0);
  return { resolution, source, sourceRank, dualAudio, audio, size, seeders };
}

export function rankSources(streams: Stream[]) {
  return [...streams].sort((a, b) => {
    const x = sourceDetails(a), y = sourceDetails(b);
    return y.resolution - x.resolution || y.sourceRank - x.sourceRank || Number(y.dualAudio) - Number(x.dualAudio) || Number(Boolean(y.audio)) - Number(Boolean(x.audio)) || y.seeders - x.seeders;
  });
}

export function filterSources(streams: Stream[], filter: SourceFilter) {
  return filter === "all" ? streams : streams.filter((s) => sourceDetails(s).resolution === Number(filter));
}

export function sourceKey(s: Stream) {
  return s.url ?? `${s.infoHash}:${s.fileIdx ?? -1}`;
}

// Stremio's official player link is URI-encoded base64 of zlib-compressed stream JSON.
export function stremioSourceLink(s: Stream) {
  const stream = s.infoHash ? {
    infoHash: s.infoHash, ...(s.fileIdx !== undefined ? { fileIdx: s.fileIdx } : {}), announce: (s.sources ?? []).filter((source) => source.startsWith("tracker:")).map((source) => source.slice(8)), name: s.addon, title: s.title,
  } : { url: s.url, name: s.addon, title: s.title };
  const bytes = zlibSync(strToU8(JSON.stringify(stream)));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return `stremio:///player/${encodeURIComponent(btoa(binary))}`;
}
/** Magnet link for a torrent source, with its trackers, for copying into any torrent client. */
export function magnetLink(s: Stream) {
  if (!s.infoHash) return s.url ?? "";
  const trackers = (s.sources ?? []).filter((x) => x.startsWith("tracker:")).map((x) => `&tr=${encodeURIComponent(x.slice(8))}`).join("");
  return `magnet:?xt=urn:btih:${s.infoHash.toLowerCase()}&dn=${encodeURIComponent(s.title.split("\n")[0] ?? s.addon)}${trackers}`;
}
