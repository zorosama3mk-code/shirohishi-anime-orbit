import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck, Play, Star } from "lucide-react";
import { useState } from "react";
import { animeQuery, episodesQuery } from "@/lib/kitsu";
import { toggleWatch, useWatchlist } from "@/lib/store";
import { Player } from "@/components/Player";

export const Route = createFileRoute("/anime/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(animeQuery(params.id)),
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.title} — شيروهيشي` : "أنمي — شيروهيشي";
    const d = loaderData?.synopsis.slice(0, 155) ?? "شاهد الأنمي على شيروهيشي";
    const meta = [
      { title: t }, { name: "description", content: d },
      { property: "og:title", content: t }, { property: "og:description", content: d },
      { property: "og:type", content: "video.tv_show" }, { name: "twitter:card", content: "summary_large_image" },
    ];
    const img = loaderData?.cover ?? loaderData?.poster;
    if (img?.startsWith("https://")) meta.push({ property: "og:image", content: img }, { name: "twitter:image", content: img });
    return { meta };
  },
  errorComponent: ({ error }: ErrorComponentProps) => <p className="p-20 text-center">{error instanceof Error ? error.message : "حدث خطأ"}</p>,
  notFoundComponent: () => <p className="p-20 text-center">الأنمي غير موجود</p>,
  component: AnimePage,
});

function AnimePage() {
  const { id } = Route.useParams();
  const { data: a } = useSuspenseQuery(animeQuery(id));
  const [offset, setOffset] = useState(0);
  const [ep, setEp] = useState<number | null>(null);
  const { data: eps, isLoading } = useQuery(episodesQuery(id, offset));
  const watch = useWatchlist();
  const saved = watch.some((w) => w.id === id);
  const total = eps?.total || a.episodeCount || 1;
  const list = eps?.eps.length ? eps.eps : Array.from({ length: Math.min(20, Math.max(0, total - offset)) }, (_, i) => ({ id: String(i), number: offset + i + 1, title: "", thumb: null }));

  return (
    <div>
      <div className="relative h-72 overflow-hidden md:h-96">
        {a.cover && <img src={a.cover} alt="" className="h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 bg-hero-fade" />
      </div>
      <div className="mx-auto -mt-48 max-w-7xl px-4 pb-16">
        <div className="relative flex flex-col gap-8 md:flex-row">
          <img src={a.poster} alt={a.title} className="w-48 shrink-0 self-start rounded-2xl shadow-glow ring-1 ring-border md:w-60" />
          <div className="min-w-0 flex-1 pt-4 md:pt-24">
            <h1 className="font-display text-4xl md:text-5xl" dir="auto">{a.title}</h1>
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
              {a.rating && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-primary text-primary" />{a.rating}</span>}
              <span>{a.subtype}</span><span>{a.year}</span>{a.episodeCount && <span>{a.episodeCount} حلقة</span>}
            </div>
            <p className="mt-4 max-w-3xl leading-relaxed text-muted-foreground" dir="auto">{a.synopsis}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => setEp(ep ?? 1)} className="flex items-center gap-2 rounded-xl bg-gradient-primary px-6 py-3 font-semibold text-primary-foreground shadow-glow">
                <Play className="h-5 w-5 fill-current" /> شاهد الآن
              </button>
              <button onClick={() => toggleWatch({ id, title: a.title, poster: a.poster, rating: a.rating, year: a.year })} className="flex items-center gap-2 rounded-xl bg-secondary px-6 py-3 font-semibold">
                {saved ? <BookmarkCheck className="h-5 w-5 text-primary" /> : <Bookmark className="h-5 w-5" />}
                {saved ? "في قائمة المشاهدة" : "أضف لقائمة المشاهدة"}
              </button>
            </div>
          </div>
        </div>

        {ep !== null && (
          <section className="mt-10">
            <h2 className="mb-4 font-display text-2xl">الحلقة {ep}</h2>
            <Player key={`${id}:${ep}`} kitsuId={id} title={a.title} ep={ep} total={total} movie={a.subtype === "movie"} onEp={setEp} />
          </section>
        )}

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">الحلقات</h2>
            <div className="flex gap-2 text-sm">
              {offset > 0 && <button onClick={() => setOffset(offset - 20)} className="rounded-lg bg-secondary px-3 py-1.5">السابق</button>}
              {offset + 20 < total && <button onClick={() => setOffset(offset + 20)} className="rounded-lg bg-secondary px-3 py-1.5">التالي</button>}
            </div>
          </div>
          {isLoading ? <p className="text-muted-foreground">جاري التحميل...</p> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((e) => (
                <button key={e.id} onClick={() => { setEp(e.number); window.scrollTo({ top: 300, behavior: "smooth" }); }}
                  className={`flex items-center gap-3 rounded-xl border p-2 text-start transition ${ep === e.number ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}>
                  <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary">
                    {e.thumb ? <img src={e.thumb} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Play className="h-5 w-5 text-muted-foreground" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">الحلقة {e.number}</p>
                    <p className="truncate text-xs text-muted-foreground" dir="auto">{e.title}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
        <Link to="/explore" className="mt-10 inline-block text-sm text-primary">← العودة للاكسبلور</Link>
      </div>
    </div>
  );
}
