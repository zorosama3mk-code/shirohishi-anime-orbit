import { useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, MonitorPlay, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Stream } from "@/lib/stremio";
import { magnetLink, stremioSourceLink } from "@/lib/sources";
import { WEB_TRACKERS, formatSpeed, loadWebTorrent, pickVideoFile, webMagnet, type WtClient } from "@/lib/webtorrent";

type Phase = "engine" | "connecting" | "buffering" | "playing" | "unsupported" | "nopeers" | "error";
const NO_PEERS_MS = 45_000;

/** Streams a torrent source straight into the page with WebTorrent (WebRTC peers only). */
export function TorrentVideo({ source, title, onWeb }: { source: Stream; title: string; onWeb: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("engine");
  const [stats, setStats] = useState({ peers: 0, speed: 0, progress: 0 });
  const [file, setFile] = useState("");

  useEffect(() => {
    let client: WtClient | null = null;
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let noPeers: ReturnType<typeof setTimeout> | undefined;
    const video = ref.current;
    const unsupported = () => !disposed && setPhase("unsupported");
    const playing = () => !disposed && setPhase("playing");
    // Codecs the browser can't decode (e.g. HEVC 10-bit) load with no picture.
    const checkPicture = () => { if (video && video.videoWidth === 0) unsupported(); };
    video?.addEventListener("error", unsupported);
    video?.addEventListener("playing", playing);
    video?.addEventListener("loadedmetadata", checkPicture);

    loadWebTorrent().then((WebTorrent) => {
      if (disposed) return;
      client = new WebTorrent();
      client.on("error", () => !disposed && setPhase("error"));
      setPhase("connecting");
      noPeers = setTimeout(() => setPhase((p) => (p === "connecting" ? "nopeers" : p)), NO_PEERS_MS);
      const torrent = client.add(webMagnet(source), { announce: WEB_TRACKERS }, (t) => {
        if (disposed || !video) return;
        const f = pickVideoFile(t.files, source.fileIdx);
        if (!f) { setPhase("error"); return; }
        setFile(f.name);
        setPhase((p) => (p === "playing" ? p : "buffering"));
        f.renderTo(video, { autoplay: true, controls: true }, (err) => { if (err) unsupported(); });
      });
      torrent.on("error", () => !disposed && setPhase("error"));
      timer = setInterval(() => {
        setStats({ peers: torrent.numPeers, speed: torrent.downloadSpeed, progress: torrent.progress });
        if (torrent.numPeers > 0) clearTimeout(noPeers);
      }, 1000);
    }).catch(() => !disposed && setPhase("error"));

    return () => {
      disposed = true;
      clearInterval(timer); clearTimeout(noPeers);
      video?.removeEventListener("error", unsupported);
      video?.removeEventListener("playing", playing);
      video?.removeEventListener("loadedmetadata", checkPicture);
      client?.destroy();
    };
  }, [source]);

  const blocked = phase === "unsupported" || phase === "nopeers" || phase === "error";
  const message = {
    unsupported: "المتصفح لا يدعم ترميز هذا الملف (مثل HEVC 10-bit).",
    nopeers: "لم يتم العثور على نظراء يبثون هذا المصدر عبر الويب.",
    error: "تعذّر تشغيل محرك البث داخل المتصفح.",
  } as const;

  return <>
    <video ref={ref} controls autoPlay playsInline aria-label={title} className="h-full w-full" />
    {phase !== "playing" && !blocked && <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 p-4 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="font-semibold">{phase === "engine" ? "جاري تجهيز محرك البث..." : phase === "connecting" ? "جاري الاتصال بالنظراء..." : "جاري تحميل الفيديو وبدء البث..."}</p>
      {file && <p dir="auto" className="max-w-full truncate text-xs text-muted-foreground">{file}</p>}
      {phase !== "engine" && <>
        <div className="flex gap-4 text-xs text-muted-foreground" dir="rtl">
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-primary" /> {stats.peers} متصل</span>
          <span dir="ltr">{formatSpeed(stats.speed)}</span>
          <span>{Math.round(stats.progress * 100)}%</span>
        </div>
        <div className="h-1.5 w-64 max-w-full overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label="تقدم التحميل" aria-valuenow={Math.round(stats.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-primary transition-all" style={{ width: `${Math.max(2, stats.progress * 100)}%` }} />
        </div>
      </>}
    </div>}
    {phase === "playing" && <div className="pointer-events-none absolute start-2 top-2 flex gap-3 rounded bg-background/70 px-2 py-1 text-xs">
      <span className="flex items-center gap-1"><Users className="h-3 w-3 text-primary" /> {stats.peers}</span>
      <span dir="ltr">{formatSpeed(stats.speed)}</span>
      <span>{Math.round(stats.progress * 100)}%</span>
    </div>}
    {blocked && <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/95 p-4 text-center">
      <p className="font-semibold">{message[phase]}</p>
      <p className="text-xs text-muted-foreground">اختر طريقة أخرى للمشاهدة:</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" onClick={onWeb}><Zap /> تشغيل سيرفر الويب البديل</Button>
        <Button size="sm" variant="outline" asChild><a href={stremioSourceLink(source)}><MonitorPlay /> فتح في تطبيق ستريميو</a></Button>
        <Button size="sm" variant="outline" asChild><a href={magnetLink(source)} target="_blank" rel="noopener noreferrer"><ExternalLink /> فتح في نافذة خارجية</a></Button>
      </div>
    </div>}
  </>;
}
