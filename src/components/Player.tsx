import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Magnet, MonitorPlay, Play, RefreshCw, Server } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { setServerUrl, useAddons, useServerUrl } from "@/lib/store";
import { mappingsQuery } from "@/lib/kitsu";
import { EMBED_SERVERS, fetchStreams, pingServer, torrentUrl, transcodeUrl, type Stream } from "@/lib/stremio";

type Src = { kind: "video"; url: string; key: string; fallback?: string } | { kind: "embed"; url: string; key: string };

export function Player({ kitsuId, ep }: { kitsuId: string; ep: number }) {
  const addons = useAddons();
  const server = useServerUrl();
  const { data: map } = useQuery(mappingsQuery(kitsuId));
  const [streams, setStreams] = useState<Stream[] | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [src, setSrc] = useState<Src | null>(null);
  const [msg, setMsg] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const embeds = map ? EMBED_SERVERS.map((s) => ({ ...s, url: s.build(map, ep) })).filter((s) => s.url) : [];

  const check = () => { setOnline(null); pingServer(server).then(setOnline); };
  useEffect(check, [server]);

  useEffect(() => {
    let off = false;
    setStreams(null);
    setSrc(null);
    fetchStreams(addons, kitsuId, ep).then((s) => { if (!off) setStreams(s); });
    return () => { off = true; };
  }, [addons, kitsuId, ep]);

  // Auto-pick: direct link → torrent via local server → first embed server.
  useEffect(() => {
    if (src || streams === null || online === null) return;
    const direct = streams.find((s) => s.url);
    if (direct?.url) return setSrc({ kind: "video", url: direct.url, key: direct.url });
    const tor = online && streams.find((s) => s.infoHash);
    if (tor) return playTorrent(tor);
    const e = embeds[0];
    if (e?.url) setSrc({ kind: "embed", url: e.url, key: e.id });
  }, [streams, online, map]);

  function playTorrent(s: Stream) {
    if (!online) return setMsg("شغّل خادم ستريميو المحلي أولاً لتشغيل مصادر التورنت.");
    const url = torrentUrl(server, s.infoHash!, s.fileIdx);
    setMsg("");
    setSrc({ kind: "video", url, key: s.infoHash! + (s.fileIdx ?? ""), fallback: transcodeUrl(server, url) });
  }

  useEffect(() => {
    const el = video.current;
    if (!el || !src || src.kind !== "video") return;
    let hls: { destroy(): void } | undefined;
    let url = src.url;
    const load = (u: string) => {
      hls?.destroy(); hls = undefined;
      if (u.includes(".m3u8") && !el.canPlayType("application/vnd.apple.mpegurl")) {
        import("hls.js").then(({ default: Hls }) => {
          if (!Hls.isSupported()) return;
          const h = new Hls();
          h.loadSource(u); h.attachMedia(el); hls = h;
        });
      } else el.src = u;
      el.play().catch(() => {});
    };
    // Browser can't decode the file (MKV/HEVC/AC3) → switch to Stremio server transcoding.
    const onErr = () => {
      if (src.fallback && url !== src.fallback) { url = src.fallback; setMsg("جاري التحويل عبر خادم ستريميو..."); load(url); }
      else setMsg("تعذّر تشغيل هذا المصدر، جرّب مصدراً آخر.");
    };
    el.addEventListener("error", onErr);
    load(url);
    return () => { el.removeEventListener("error", onErr); hls?.destroy(); el.removeAttribute("src"); el.load(); };
  }, [src]);

  const card = (active: boolean) => `flex items-start gap-2 rounded-lg border p-3 text-start text-xs transition ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`;
  const torrents = streams?.filter((s) => s.infoHash && !s.url) ?? [];
  const directs = streams?.filter((s) => s.url) ?? [];

  return (
    <div className="space-y-5">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-card ring-1 ring-border">
        {src?.kind === "video" && <video key={src.key} ref={video} controls autoPlay className="h-full w-full bg-background" />}
        {src?.kind === "embed" && (
          <iframe key={src.key} src={src.url} title="مشغل" allowFullScreen allow="autoplay; fullscreen; encrypted-media; picture-in-picture" referrerPolicy="origin" className="h-full w-full" />
        )}
        {!src && (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            {streams === null || online === null ? (
              <><Loader2 className="h-8 w-8 animate-spin text-primary" /> جاري البحث عن مصادر...</>
            ) : (
              <><p>اختر مصدراً من القائمة بالأسفل.</p><Link to="/addons" className="text-primary underline">إدارة الإضافات</Link></>
            )}
          </div>
        )}
      </div>
      {msg && <p className="rounded-lg bg-secondary px-4 py-2 text-sm">{msg}</p>}

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm sm:flex">
        <div className="flex min-w-0 items-center gap-2">
          <Server className={`h-4 w-4 shrink-0 ${online ? "text-primary" : "text-muted-foreground"}`} />
          <span className="truncate">
            خادم ستريميو المحلي: {online === null ? "جاري الفحص..." : online ? "متصل ✓" : "غير متصل — افتح تطبيق ستريميو أو Stremio Server على جهازك"}
          </span>
        </div>
        <form className="flex shrink-0 gap-2 sm:ms-auto" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("srv"); if (typeof v === "string" && v) setServerUrl(v); check(); }}>
          <input name="srv" defaultValue={server} dir="ltr" aria-label="عنوان الخادم" className="hidden w-52 rounded-md border border-border bg-background px-2 py-1 text-xs sm:block" />
          <button aria-label="إعادة الفحص" className="rounded-md bg-secondary p-1.5"><RefreshCw className="h-4 w-4" /></button>
        </form>
      </div>

      {embeds.length > 0 && (
        <Section title="سيرفرات المشاهدة الفورية">
          {embeds.map((e) => (
            <button key={e.id} onClick={() => setSrc({ kind: "embed", url: e.url!, key: e.id })} className={card(src?.key === e.id)}>
              <MonitorPlay className="h-4 w-4 shrink-0 text-primary" /><span className="font-semibold">{e.name}</span>
            </button>
          ))}
        </Section>
      )}
      {directs.length > 0 && (
        <Section title={`روابط مباشرة (${directs.length})`}>
          {directs.map((s, i) => (
            <button key={i} onClick={() => setSrc({ kind: "video", url: s.url!, key: s.url! })} className={card(src?.key === s.url)}>
              <Play className="h-4 w-4 shrink-0" /><Body s={s} />
            </button>
          ))}
        </Section>
      )}
      {torrents.length > 0 && (
        <Section title={`تورنت عبر خادم ستريميو (${torrents.length})`}>
          {torrents.map((s, i) => (
            <button key={i} onClick={() => playTorrent(s)} className={card(src?.key === s.infoHash! + (s.fileIdx ?? "")) + (online ? "" : " opacity-60")}>
              <Magnet className="h-4 w-4 shrink-0" /><Body s={s} />
            </button>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">{children}</div>
    </div>
  );
}
function Body({ s }: { s: Stream }) {
  return (
    <span className="min-w-0">
      <span className="block font-semibold text-primary">{s.addon}</span>
      <span className="line-clamp-2 whitespace-pre-line text-muted-foreground" dir="auto">{s.title}</span>
    </span>
  );
}
