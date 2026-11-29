import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { CATEGORIES, listQuery } from "@/lib/kitsu";
import { Grid } from "@/components/AnimeCard";

type S = { q?: string; cat?: string; sort?: string; page?: number };

export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): S => {
    const out: S = {};
    if (typeof s["q"] === "string" && s["q"]) out.q = s["q"];
    if (typeof s["cat"] === "string" && s["cat"]) out.cat = s["cat"];
    if (typeof s["sort"] === "string" && s["sort"]) out.sort = s["sort"];
    const p = Number(s["page"]);
    if (p > 1) out.page = Math.floor(p);
    return out;
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(toQuery(deps)),
  head: () => ({
    meta: [
      { title: "اكسبلور — شيروهيشي" },
      { name: "description", content: "ابحث وتصفح الأنمي حسب التصنيف والتقييم." },
      { property: "og:title", content: "اكسبلور — شيروهيشي" },
      { property: "og:description", content: "ابحث وتصفح الأنمي حسب التصنيف والتقييم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Explore,
});

function toQuery(s: S) {
  const o: { sort?: string; cat?: string; q?: string; offset?: number } = { offset: ((s.page ?? 1) - 1) * 20 };
  if (s.sort) o.sort = s.sort;
  if (s.cat) o.cat = s.cat;
  if (s.q) o.q = s.q;
  return listQuery(o);
}

const SORTS = [
  { v: "-userCount", l: "الأشهر" },
  { v: "-averageRating", l: "الأعلى تقييماً" },
  { v: "-startDate", l: "الأحدث" },
];

function Explore() {
  const search = Route.useSearch();
  const { data } = useSuspenseQuery(toQuery(search));
  const navigate = useNavigate({ from: "/explore" });
  const [q, setQ] = useState(search.q ?? "");
  const page = search.page ?? 1;
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm transition ${on ? "border-primary bg-primary/15 text-primary" : "border-border bg-card hover:border-primary/50"}`;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
      <h1 className="font-display text-4xl">اكسبلور</h1>
      <form onSubmit={(e) => { e.preventDefault(); navigate({ search: (p) => { const n = { ...p, q }; delete n.page; return n; } }); }} className="relative">
        <Search className="absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن أنمي..." aria-label="بحث" className="w-full rounded-xl border border-border bg-card py-3 pr-12 pl-4 outline-hidden focus:border-primary" />
      </form>
      <div className="flex flex-wrap gap-2">
        <Link to="/explore" search={(p) => { const n = { ...p }; delete n.cat; delete n.page; return n; }} className={chip(!search.cat)}>الكل</Link>
        {CATEGORIES.map((c) => (
          <Link key={c.slug} to="/explore" search={(p) => { const n = { ...p, cat: c.slug }; delete n.page; return n; }} className={chip(search.cat === c.slug)}>{c.label}</Link>
        ))}
      </div>
      {!search.q && (
        <div className="flex gap-2">
          {SORTS.map((s) => (
            <Link key={s.v} to="/explore" search={(p) => { const n = { ...p, sort: s.v }; delete n.page; return n; }} className={chip((search.sort ?? "-userCount") === s.v)}>{s.l}</Link>
          ))}
        </div>
      )}
      {data.length ? <Grid items={data} /> : <p className="py-20 text-center text-muted-foreground">لا توجد نتائج.</p>}
      <div className="flex justify-center gap-3">
        {page > 1 && <Link to="/explore" search={(p) => ({ ...p, page: page - 1 })} className="rounded-lg bg-secondary px-4 py-2">السابق</Link>}
        {data.length === 20 && <Link to="/explore" search={(p) => ({ ...p, page: page + 1 })} className="rounded-lg bg-secondary px-4 py-2">التالي</Link>}
      </div>
    </div>
  );
}
