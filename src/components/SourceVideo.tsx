import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { transcodeUrl } from "@/lib/stremio";

export function SourceVideo({ url, title, localBase }: { url: string; title: string; localBase?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [hls, setHls] = useState(false);
  const [error, setError] = useState(false);
  const mediaUrl = useMemo(() => hls && localBase ? transcodeUrl(localBase, url) : url, [hls, localBase, url]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let disposed = false;
    let destroy: (() => void) | undefined;
    const failed = () => {
      if (localBase && !hls) setHls(true);
      else setError(true);
    };
    if (/\.m3u8(?:\?|$)/i.test(mediaUrl) && !video.canPlayType("application/vnd.apple.mpegurl")) {
      void import("hls.js").then(({ default: Hls }) => {
        if (disposed) return;
        if (!Hls.isSupported()) { failed(); return; }
        const engine = new Hls();
        destroy = () => engine.destroy();
        engine.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) failed(); });
        engine.loadSource(mediaUrl);
        engine.attachMedia(video);
      }).catch(failed);
    } else video.src = mediaUrl;
    video.addEventListener("error", failed);
    return () => { disposed = true; destroy?.(); video.removeEventListener("error", failed); video.pause(); video.removeAttribute("src"); video.load(); };
  }, [mediaUrl, localBase, hls]);

  return <>
    <video ref={ref} controls autoPlay playsInline aria-label={title} className="h-full w-full" />
    {error && <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/95 p-4 text-center">
      <p>تعذّر تشغيل هذا المصدر. اختر مصدراً آخر أو افتحه في ستريميو.</p>
      <Button variant="secondary" onClick={() => { setError(false); ref.current?.load(); }}>إعادة المحاولة</Button>
    </div>}
  </>;
}