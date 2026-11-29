import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, MonitorPlay } from "lucide-react";
import { mappingsQuery } from "@/lib/kitsu";
import { EMBED_SERVERS } from "@/lib/stremio";

export function Player({ kitsuId, title, ep, total, onEp }: { kitsuId: string; title: string; ep: number; total: number; onEp: (n: number) => void }) {
  const { data: map, isLoading } = useQuery(mappingsQuery(kitsuId, title));
  const [server, setServer] = useState("s1");
  const servers = map ? EMBED_SERVERS.map((s) => ({ ...s, url: s.build(map, ep) })) : [];
  const current = servers.find((s) => s.id === server && s.url) ?? servers.find((s) => s.url);

  useEffect(() => {
    if (current && current.id !== server) setServer(current.id);
  }, [current?.id]);

  return (
    <div className="space-y-4">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-card ring-1 ring-border">
        {current?.url ? (
          <iframe key={current.url} src={current.url} title={`${title} — الحلقة ${ep}`} allowFullScreen
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture" referrerPolicy="origin" className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" /> {isLoading ? "جاري تجهيز السيرفرات..." : "جاري التحميل..."}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button disabled={ep <= 1} onClick={() => onEp(ep - 1)} className="flex items-center gap-1 rounded-lg bg-secondary px-4 py-2 text-sm disabled:opacity-40">
          <ChevronRight className="h-4 w-4" /> الحلقة السابقة
        </button>
        <span className="text-sm text-muted-foreground">الحلقة {ep}{total > 1 ? ` من ${total}` : ""}</span>
        <button disabled={total > 0 && ep >= total} onClick={() => onEp(ep + 1)} className="flex items-center gap-1 rounded-lg bg-secondary px-4 py-2 text-sm disabled:opacity-40">
          الحلقة التالية <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {(servers.length ? servers : EMBED_SERVERS.map((s) => ({ ...s, url: null as string | null }))).map((s) => (
          <button key={s.id} disabled={!s.url} onClick={() => setServer(s.id)}
            className={`flex items-center gap-2 rounded-xl border p-3 text-start transition disabled:opacity-40 ${current?.id === s.id ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}>
            <MonitorPlay className="h-5 w-5 shrink-0 text-primary" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{s.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{s.tag}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">إذا ما اشتغل سيرفر، جرّب سيرفر ثاني.</p>
    </div>
  );
}
