import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, Info, Zap, HardDrive, Loader2, MonitorPlay, Play, Radio, RefreshCw, Trophy, Volume2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { mappingsQuery } from "@/lib/kitsu";
import { EMBED_SERVERS, fetchSourceResults, pingServer, torrentUrl, type Stream } from "@/lib/stremio";
import { streamAddons, useAddons, useServerUrl } from "@/lib/store";
import { filterSources, magnetLink, rankSources, sourceDetails, sourceKey, stremioSourceLink, type SourceFilter } from "@/lib/sources";
import { Button } from "@/components/ui/button";
import { SourceVideo } from "./SourceVideo";

export function Player({ kitsuId, title, ep, total, onEp, movie = false }: { kitsuId: string; title: string; ep: number; total: number; onEp: (n: number) => void; movie?: boolean }) {
  const { data: map, isLoading } = useQuery(mappingsQuery(kitsuId, title));
  const addons = streamAddons(useAddons());
  const localBase = useServerUrl();
  const local = useQuery({ queryKey: ["local-server", localBase], queryFn: () => pingServer(localBase), retry: false, staleTime: 15_000, refetchInterval: 30_000 });
  const sources = useQuery({
    queryKey: ["sources", kitsuId, ep, movie, addons.map((a) => a.base)],
    queryFn: ({ signal }) => fetchSourceResults(addons, kitsuId, ep, movie, signal),
    staleTime: 120_000, retry: false,
  });
  const [server, setServer] = useState("s1");
  const [selected, setSelected] = useState<Stream | null>(null);
  const [fallbackFor, setFallbackFor] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<SourceFilter>("all");
  const [limit, setLimit] = useState(15);
  const servers = map ? EMBED_SERVERS.map((s) => ({ ...s, url: s.build(map, ep) })) : [];
  const current = servers.find((s) => s.id === server && s.url) ?? servers.find((s) => s.url);
  const ranked = rankSources(sources.data?.streams ?? []);
  const filtered = filterSources(ranked, filter);
  const playingUrl = selected?.url ?? (selected?.infoHash && local.data ? torrentUrl(localBase, selected.infoHash, selected.fileIdx, selected.sources) : null);

  async function playSource(s: Stream) {
    setFallbackFor(null); setCopied(false);
    if (s.url) { setSelected(s); return; }
    const result = await local.refetch();
    if (result.data) setSelected(s);
    else setFallbackFor(sourceKey(s));
  }

  function playWeb() {
    setSelected(null); setFallbackFor(null);
    window.scrollTo({ top: 300, behavior: "smooth" });
  }

  async function copyMagnet(s: Stream) {
    try { await navigator.clipboard.writeText(magnetLink(s)); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <div className="space-y-5">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-card ring-1 ring-border">
        {selected && playingUrl ? (
          <SourceVideo key={sourceKey(selected)} url={playingUrl} title={`${title} — الحلقة ${ep}`} {...(selected.infoHash ? { localBase } : {})} />
        ) : current?.url ? (
          <iframe key={current.url} src={current.url} title={`${title} — الحلقة ${ep}`} allowFullScreen
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture" referrerPolicy="origin" className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center gap-2 p-4 text-center text-muted-foreground">
            {isLoading ? <><Loader2 className="h-6 w-6 animate-spin text-primary" /> جاري تجهيز السيرفرات...</> : "اختر مصدراً من القائمة أدناه."}
          </div>
        )}
      </div>
      <section className="space-y-3" aria-label="سيرفرات الويب">
        <h3 className="font-display text-xl">سيرفرات المشاهدة</h3>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {(servers.length ? servers : EMBED_SERVERS.map((s) => ({ ...s, url: null as string | null }))).map((s) => (
            <Button key={s.id} variant="outline" disabled={!s.url} onClick={() => { setSelected(null); setFallbackFor(null); setServer(s.id); }} aria-pressed={!selected && current?.id === s.id}
              className={`h-auto justify-start whitespace-normal p-3 text-start ${!selected && current?.id === s.id ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
              <MonitorPlay className="text-primary" />
              <span className="min-w-0"><span className="block text-sm font-semibold">{s.name}</span><span className="block text-xs text-muted-foreground">{s.tag}</span></span>
            </Button>
          ))}
        </div>
        <p className="flex items-start gap-2 text-xs text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> إذا لم تعمل الحلقة أو ظهرت شاشة سوداء، اختر سيرفراً آخر من الأزرار أعلاه.</p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" size="sm" disabled={ep <= 1} onClick={() => onEp(ep - 1)}><ChevronRight /> الحلقة السابقة</Button>
        <span className="text-xs text-muted-foreground">الحلقة {ep}{total > 1 ? ` من ${total}` : ""}</span>
        <Button variant="secondary" size="sm" disabled={total > 0 && ep >= total} onClick={() => onEp(ep + 1)}>الحلقة التالية <ChevronLeft /></Button>
      </div>

      <section aria-label="مصادر الحلقة" className="space-y-4 border-y border-border py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Radio className="h-6 w-6 text-primary" />
            <h3 className="font-display text-2xl">مصادر الحلقة</h3>
            <span className="rounded-md bg-secondary px-2.5 py-1 text-xs" aria-live="polite">{sources.isPending ? "…" : `${ranked.length} مصدر`}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {local.data && <span className="text-primary">التشغيل المحلي متاح</span>}
            <Button variant="ghost" size="icon" aria-label="إعادة فحص الخادم والمصادر" title="إعادة فحص الخادم والمصادر" onClick={() => { void local.refetch(); void sources.refetch(); }}><RefreshCw className={sources.isFetching ? "animate-spin" : ""} /></Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-md bg-secondary p-1" role="group" aria-label="فلترة الدقة">
            {([{ id: "all", name: "الكل" }, { id: "1080", name: "1080p" }, { id: "720", name: "720p" }] as const).map((f) => <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "ghost"} aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setLimit(15); }}>{f.name}</Button>)}
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground"><Trophy className="h-3.5 w-3.5 text-primary" /> الأعلى جودة أولاً</span>
        </div>
        {sources.isPending ? <div className="flex items-center gap-2 py-8 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري جلب مصادر الحلقة...</div> : <>
          {(sources.isError || Boolean(sources.data?.failed.length)) && <p role="status" className="text-sm text-muted-foreground">تعذّر الاتصال بـ {sources.data?.failed.join("، ") || "الإضافات"}. يمكنك إعادة المحاولة أو استخدام سيرفرات الويب.</p>}
          {!ranked.length && <p className="py-4 text-sm text-muted-foreground">الإضافات لم ترجع مصادر لهذه الحلقة. <Link to="/addons" className="text-primary underline">إدارة الإضافات</Link></p>}
          {ranked.length > 0 && !filtered.length && <p className="py-4 text-sm text-muted-foreground">لا توجد مصادر بهذه الدقة.</p>}
          <div className="space-y-3">
            {filtered.slice(0, limit).map((s) => {
              const d = sourceDetails(s), active = selected && sourceKey(selected) === sourceKey(s), best = ranked[0] && sourceKey(ranked[0]) === sourceKey(s);
              return <article key={sourceKey(s)} className={`grid gap-4 rounded-lg border p-4 md:grid-cols-[minmax(0,1fr)_auto] ${active ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-primary">{s.addon}</span>
                    {best && <span className="flex items-center gap-1 text-primary"><Trophy className="h-3 w-3" /> الأفضل جودة</span>}
                    {active && <span className="text-primary">المصدر المختار</span>}
                  </div>
                  <p dir="auto" className="break-words text-sm font-medium [overflow-wrap:anywhere]">{(s.title.split(" — ").slice(1).join(" — ") || s.title).split("\n")[0]}</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {d.resolution > 0 && <span className="rounded border border-primary/30 bg-primary/10 px-2 py-1 font-semibold text-primary">{d.resolution === 2160 ? "4K · 2160p" : `${d.resolution}p`}</span>}
                    {d.source && <span className="rounded bg-secondary px-2 py-1">{d.source}</span>}
                    {d.size && <span className="flex items-center gap-1 rounded bg-secondary px-2 py-1" dir="ltr"><HardDrive className="h-3 w-3" />{d.size}</span>}
                    {d.dualAudio && <span className="flex items-center gap-1 rounded border border-primary/30 px-2 py-1 text-primary"><Volume2 className="h-3 w-3" />Dual Audio</span>}
                    {d.audio && <span className="rounded bg-secondary px-2 py-1">{d.audio}</span>}
                    {d.seeders > 0 && <span className="px-2 py-1 text-muted-foreground">{d.seeders} مشارك</span>}
                  </div>
                  <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">تفاصيل المصدر</summary><p dir="auto" className="mt-2 whitespace-pre-line break-words [overflow-wrap:anywhere]">{s.title}</p></details>
                </div>
                <div className="flex flex-wrap items-center gap-2 md:flex-col md:justify-center">
                  <Button size="sm" className="min-w-32" disabled={local.isFetching && !s.url} onClick={() => void playSource(s)}><Play /> تشغيل هنا</Button>
                  <Button size="sm" variant="outline" className="min-w-32" asChild><a href={stremioSourceLink(s)}><ExternalLink /> فتح في ستريميو</a></Button>
                </div>
                {fallbackFor === sourceKey(s) && <div role="status" className="space-y-3 rounded-md border border-primary/30 bg-primary/5 p-3 md:col-span-2">
                  <p className="text-sm">هذا المصدر تورنت ويحتاج تشغيلاً محلياً. اختر طريقة أخرى للمشاهدة:</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={playWeb}><Zap /> تشغيل فوري عبر سيرفر الويب</Button>
                    <Button size="sm" variant="outline" asChild><a href={stremioSourceLink(s)}><ExternalLink /> فتح في تطبيق Stremio</a></Button>
                    <Button size="sm" variant="outline" onClick={() => void copyMagnet(s)}>{copied ? <Check /> : <Copy />} {copied ? "تم النسخ" : "نسخ رابط Magnet"}</Button>
                  </div>
                </div>}
              </article>;
            })}
          </div>
          {filtered.length > limit && <Button variant="secondary" className="w-full" onClick={() => setLimit(limit + 15)}>عرض المزيد ({filtered.length - limit})</Button>}
        </>}
      </section>
    </div>
  );
}
