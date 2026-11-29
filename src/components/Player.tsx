import { useEffect, useRef, useState } from "react";
import { Loader2, ExternalLink, Magnet } from "lucide-react";
import { useAddons } from "@/lib/store";
import { fetchStreams, type Stream } from "@/lib/stremio";
import { Link } from "@tanstack/react-router";

export function Player({ kitsuId, ep }: { kitsuId: string; ep: number }) {
  const addons = useAddons();
  const [streams, setStreams] = useState<Stream[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let off = false;
    setStreams(null);
    setCurrent(null);
    fetchStreams(addons, kitsuId, ep).then((s) => {
      if (off) return;
      setStreams(s);
      const first = s.find((x) => x.url);
      if (first?.url) setCurrent(first.url);
    });
    return () => { off = true; };
  }, [addons, kitsuId, ep]);

  useEffect(() => {
    const el = video.current;
    if (!el || !current) return;
    let hls: { destroy(): void } | undefined;
    if (current.includes(".m3u8") && !el.canPlayType("application/vnd.apple.mpegurl")) {
      import("hls.js").then(({ default: Hls }) => {
        if (!Hls.isSupported()) return;
        const h = new Hls();
        h.loadSource(current);
        h.attachMedia(el);
        hls = h;
      });
    } else el.src = current;
    return () => hls?.destroy();
  }, [current]);

  return (
    <div className="space-y-4">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-card ring-1 ring-border">
        {current ? (
          <video ref={video} controls autoPlay className="h-full w-full bg-background" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            {streams === null ? (
              <><Loader2 className="h-8 w-8 animate-spin text-primary" /> جاري البحث عن مصادر من الإضافات...</>
            ) : (
              <>
                <p>لا يوجد بث مباشر قابل للتشغيل لهذه الحلقة.</p>
                <Link to="/addons" className="text-primary underline">ثبّت إضافة ستريميو توفر روابط بث</Link>
              </>
            )}
          </div>
        )}
      </div>
      {streams && streams.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">المصادر ({streams.length})</h3>
          <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
            {streams.map((s, i) => {
              const active = s.url && s.url === current;
              const cls = `flex items-start gap-2 rounded-lg border p-3 text-start text-xs transition ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`;
              const body = (
                <span className="min-w-0">
                  <span className="block font-semibold text-primary">{s.addon}</span>
                  <span className="line-clamp-2 whitespace-pre-line text-muted-foreground" dir="auto">{s.title}</span>
                </span>
              );
              if (s.url) return <button key={i} onClick={() => setCurrent(s.url!)} className={cls}>{body}</button>;
              if (s.externalUrl) return <a key={i} href={s.externalUrl} target="_blank" rel="noreferrer" className={cls}><ExternalLink className="h-4 w-4 shrink-0" />{body}</a>;
              return (
                <a key={i} href={`stremio:///detail/series/kitsu:${kitsuId}`} className={cls + " opacity-70"} title="روابط التورنت تعمل في تطبيق ستريميو فقط">
                  <Magnet className="h-4 w-4 shrink-0" />{body}
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
