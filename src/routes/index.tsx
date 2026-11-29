import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Compass, Play, Star } from "lucide-react";
import { CATEGORIES, listQuery, trendingQuery } from "@/lib/kitsu";
import { Grid } from "@/components/AnimeCard";

export const Route = createFileRoute("/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(trendingQuery()),
      context.queryClient.ensureQueryData(listQuery({ sort: "-averageRating" })),
    ]),
  head: ({ loaderData }) => {
    const trending = loaderData?.[0] ?? [];
    const hero = trending.find((a) => a.cover) ?? trending[0];
    const image = hero?.cover ?? hero?.poster;
    return { meta: [
      { title: "شيروهيشي — اكسبلور الأنمي" },
      { name: "description", content: "تصفح الأنمي الرائج والأعلى تقييماً وشاهد الحلقات عبر إضافات ستريميو." },
      { property: "og:title", content: "شيروهيشي — اكسبلور الأنمي" },
      { property: "og:description", content: "تصفح الأنمي الرائج والأعلى تقييماً وشاهد الحلقات عبر إضافات ستريميو." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(image?.startsWith("https://") ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
    ],
    };
  },
  component: Index,
});

function Index() {
  const { data: trending } = useSuspenseQuery(trendingQuery());
  const { data: top } = useSuspenseQuery(listQuery({ sort: "-averageRating" }));
  const hero = trending.find((a) => a.cover) ?? trending[0];
  return (
    <div>
      {hero && (
        <section className="relative flex min-h-[78vh] items-end overflow-hidden">
          <img src={hero.cover ?? hero.poster} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-hero-fade" />
          <div className="relative mx-auto w-full max-w-7xl px-4 pb-16">
            <span className="inline-block rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs text-primary">الأكثر رواجاً الآن</span>
            <h1 className="mt-4 max-w-3xl font-display text-5xl leading-tight md:text-7xl" dir="auto">{hero.title}</h1>
            <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
              {hero.rating && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-primary text-primary" />{hero.rating}</span>}
              <span>{hero.subtype}</span><span>{hero.year}</span>
            </div>
            <p className="mt-4 line-clamp-3 max-w-2xl text-muted-foreground" dir="auto">{hero.synopsis}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/anime/$id" params={{ id: hero.id }} className="flex items-center gap-2 rounded-xl bg-gradient-primary px-6 py-3 font-semibold text-primary-foreground shadow-glow">
                <Play className="h-5 w-5 fill-current" /> شاهد الآن
              </Link>
              <Link to="/explore" className="flex items-center gap-2 rounded-xl bg-secondary px-6 py-3 font-semibold">
                <Compass className="h-5 w-5" /> اكسبلور
              </Link>
            </div>
          </div>
        </section>
      )}
      <div className="mx-auto max-w-7xl space-y-14 px-4 py-12">
        <section>
          <h2 className="mb-5 font-display text-3xl">التصنيفات</h2>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} to="/explore" search={{ cat: c.slug }} className="rounded-full border border-border bg-card px-4 py-2 text-sm transition hover:border-primary hover:text-primary">
                {c.label}
              </Link>
            ))}
          </div>
        </section>
        <section>
          <h2 className="mb-5 font-display text-3xl">رائج هذا الأسبوع</h2>
          <Grid items={trending.slice(0, 12)} />
        </section>
        <section>
          <h2 className="mb-5 font-display text-3xl">الأعلى تقييماً</h2>
          <Grid items={top.slice(0, 12)} />
        </section>
      </div>
    </div>
  );
}
