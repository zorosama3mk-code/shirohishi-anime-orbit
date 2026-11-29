import { describe, expect, it, vi, afterEach } from "vitest";
import { unzlibSync, strFromU8 } from "fflate";
import { filterSources, rankSources, sourceDetails, stremioSourceLink } from "@/lib/sources";
import { DEFAULT_ADDONS, TORRENTIO, streamAddons, withDefaultAddons } from "@/lib/store";
import { pickVideoFile, webMagnet } from "@/lib/webtorrent";
import { EMBED_SERVERS, fetchSourceResults, torrentUrl, type Stream } from "@/lib/stremio";

const stream = (title: string): Stream => ({ addon: "Test", title });
afterEach(() => vi.unstubAllGlobals());

describe("Episode source rules", () => {
  it("ranks 2160p/4K before 1080p before 720p", () => {
    expect(rankSources([stream("720p Remux"), stream("1080p BluRay"), stream("4K WEB-DL"), stream("2160p BluRay")]).map((s) => s.title))
      .toEqual(["2160p BluRay", "4K WEB-DL", "1080p BluRay", "720p Remux"]);
  });
  it("ranks BluRay, BDRip and Remux above WEB-DL at the same resolution", () => {
    expect(rankSources([stream("1080p WEB-DL"), stream("1080p BluRay"), stream("1080p BDRip"), stream("1080p Remux")]).map((s) => s.title))
      .toEqual(["1080p BluRay", "1080p BDRip", "1080p Remux", "1080p WEB-DL"]);
  });
  it("prioritizes Dual Audio and higher-quality audio for equal picture quality", () => {
    expect(rankSources([stream("1080p BD"), stream("1080p BD FLAC"), stream("1080p BD Dual Audio")]).map((s) => s.title))
      .toEqual(["1080p BD Dual Audio", "1080p BD FLAC", "1080p BD"]);
  });
  it("filters all, 1080p and 720p without mixing resolutions", () => {
    const list = [stream("4K"), stream("1080p"), stream("720p")];
    expect(filterSources(list, "all")).toHaveLength(3);
    expect(filterSources(list, "1080").map((s) => s.title)).toEqual(["1080p"]);
    expect(filterSources(list, "720").map((s) => s.title)).toEqual(["720p"]);
  });
  it("extracts size, BD source and audio without inventing metadata", () => {
    expect(sourceDetails(stream("1080p BD Dual Audio FLAC 💾 1.44 GB 👤 451"))).toMatchObject({ resolution: 1080, source: "BluRay", size: "1.44 GB", dualAudio: true, audio: "FLAC", seeders: 451 });
    expect(sourceDetails(stream("Unknown release"))).toMatchObject({ resolution: 0, size: null, source: null });
  });
  it("includes Torrentio by default and preserves saved custom addons", () => {
    expect(DEFAULT_ADDONS.some((a) => a.manifestUrl === "https://torrentio.strem.fun/manifest.json")).toBe(true);
    const custom = { ...TORRENTIO, base: "https://custom.test", manifestUrl: "https://custom.test/manifest.json" };
    expect(withDefaultAddons([custom])).toEqual([TORRENTIO, custom]);
    expect(withDefaultAddons([TORRENTIO, custom])).toHaveLength(2);
  });
  it("passes the selected torrent file index to the local server", () => {
    expect(torrentUrl("http://127.0.0.1:11470", "ABCDEF", 20)).toBe("http://127.0.0.1:11470/abcdef/20");
    expect(torrentUrl("http://127.0.0.1:11470", "ABCDEF")).toBe("http://127.0.0.1:11470/abcdef/-1");
    expect(torrentUrl("http://127.0.0.1:11470", "ABCDEF", 20, ["tracker:udp://tracker.test:80/announce", "dht:ABCDEF"])).toBe("http://127.0.0.1:11470/abcdef/20?tr=udp%3A%2F%2Ftracker.test%3A80%2Fannounce");
  });
  it("encodes the exact torrent source in the Stremio player link", () => {
    const hash = "7e29d8d2db9364202c1318b5eafc48729100ef8c";
    const link = stremioSourceLink({ addon: "Torrentio", title: "Episode 1", infoHash: hash, fileIdx: 20, sources: ["tracker:udp://tracker.test:80/announce"] });
    const binary = atob(decodeURIComponent(link.replace("stremio:///player/", "")));
    const decoded = JSON.parse(strFromU8(unzlibSync(Uint8Array.from(binary, (c) => c.charCodeAt(0)))));
    expect(decoded).toMatchObject({ infoHash: hash, fileIdx: 20, announce: ["udp://tracker.test:80/announce"] });
  });
  it("fetches only the selected series episode and retains torrent file metadata", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ streams: [{ name: "1080p", infoHash: "a".repeat(40), fileIdx: 4, sources: ["tracker:udp://test"], behaviorHints: { videoSize: 100 } }] }) });
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchSourceResults([TORRENTIO], "7442", 2);
    expect(fetchMock).toHaveBeenCalledWith("https://torrentio.strem.fun/stream/series/kitsu%3A7442%3A2.json", expect.any(Object));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.streams[0]).toMatchObject({ fileIdx: 4, size: 100, sources: ["tracker:udp://test"] });
  });
  it("keeps distinct files in the same torrent and reports failed addons", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ streams: [{ infoHash: "a".repeat(40), fileIdx: 1 }, { infoHash: "a".repeat(40), fileIdx: 2 }, { infoHash: "a".repeat(40), fileIdx: 1 }] }) }).mockRejectedValueOnce(new Error("offline")));
    const result = await fetchSourceResults([TORRENTIO, { ...TORRENTIO, name: "Offline" }], "7442", 1);
    expect(result.streams).toHaveLength(2);
    expect(result.failed).toEqual(["Offline"]);
  });
});
describe("Magnet links", () => {
  it("builds a magnet link with the info hash and trackers", async () => {
    const { magnetLink } = await import("@/lib/sources");
    const link = magnetLink({ addon: "Torrentio", title: "Ep 1 1080p\nmore", infoHash: "ABCDEF0123456789ABCDEF0123456789ABCDEF01", sources: ["tracker:udp://t.example:80", "dht:x"] });
    expect(link.startsWith("magnet:?xt=urn:btih:abcdef0123456789abcdef0123456789abcdef01")).toBe(true);
    expect(link).toContain(`&tr=${encodeURIComponent("udp://t.example:80")}`);
    expect(link).not.toContain("dht");
  });
});

describe("Playback defaults", () => {
  it("never asks the catalog-only Anime Kitsu addon for episode streams", () => {
    const kitsu = { manifestUrl: "https://anime-kitsu.strem.fun/manifest.json", base: "https://anime-kitsu.strem.fun", name: "Anime Kitsu", description: "", version: "" };
    expect(DEFAULT_ADDONS.map((a) => a.base)).toEqual([TORRENTIO.base]);
    expect(streamAddons([TORRENTIO, kitsu]).map((a) => a.name)).toEqual(["Torrentio"]);
  });
  it("uses Vidlink subbed as server 1, preferring the MAL id", () => {
    expect(EMBED_SERVERS[0]?.build({ anilist: "16498", mal: "16498m" }, 3)).toBe("https://vidlink.pro/anime/16498m/3/sub");
    expect(EMBED_SERVERS[0]?.build({ anilist: "16498" }, 1)).toBe("https://vidlink.pro/anime/16498/1/sub");
  });
});

describe("In-browser torrent playback", () => {
  it("adds WebRTC trackers to the magnet so browsers can find peers", () => {
    const m = webMagnet({ addon: "Torrentio", title: "Ep 1", infoHash: "ABC", sources: ["tracker:udp://t.example:80"] });
    expect(m.startsWith("magnet:?xt=urn:btih:abc")).toBe(true);
    expect(m).toContain(encodeURIComponent("udp://t.example:80"));
    expect(m).toContain(encodeURIComponent("wss://tracker.openwebtorrent.com"));
  });
  it("plays the addon's file index, otherwise the largest video file", () => {
    const files = [{ name: "a.nfo", length: 9e9 }, { name: "ep1.mkv", length: 5e8 }, { name: "ep2.mkv", length: 6e8 }];
    expect(pickVideoFile(files, 1)?.name).toBe("ep1.mkv");
    expect(pickVideoFile(files)?.name).toBe("ep2.mkv");
  });
});
