import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";

export function AnimeCard({ a }: { a: { id: string; title: string; poster: string; rating: string | null; year: string } }) {
  return (
    <Link to="/anime/$id" params={{ id: a.id }} className="group block min-w-0">
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <img src={a.poster} alt={a.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        {a.rating && (
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-background/80 px-1.5 py-0.5 text-xs backdrop-blur">
            <Star className="h-3 w-3 fill-primary text-primary" /> {a.rating}
          </span>
        )}
      </div>
      <h3 className="mt-2 truncate text-sm font-medium" dir="auto">{a.title}</h3>
      <p className="text-xs text-muted-foreground">{a.year}</p>
    </Link>
  );
}

export function Grid({ items }: { items: Parameters<typeof AnimeCard>[0]["a"][] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((a) => <AnimeCard key={a.id} a={a} />)}
    </div>
  );
}
