import { createFileRoute, Link } from "@tanstack/react-router";
import { useWatchlist } from "@/lib/store";
import { Grid } from "@/components/AnimeCard";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "مكتبتي — شيروهيشي" },
      { name: "description", content: "قائمة المشاهدة الخاصة بك." },
      { property: "og:title", content: "مكتبتي — شيروهيشي" },
      { property: "og:description", content: "قائمة المشاهدة الخاصة بك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Library,
});

function Library() {
  const list = useWatchlist();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="mb-6 font-display text-4xl">مكتبتي</h1>
      {list.length ? <Grid items={list} /> : (
        <div className="rounded-2xl border border-dashed border-border py-20 text-center text-muted-foreground">
          قائمة المشاهدة فارغة. <Link to="/explore" className="text-primary underline">اكتشف أنميات جديدة</Link>
        </div>
      )}
    </div>
  );
}
