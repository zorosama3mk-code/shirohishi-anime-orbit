import { queryOptions } from "@tanstack/react-query";

const BASE = "https://kitsu.app/api/edge";

export type Anime = {
  id: string;
  title: string;
  synopsis: string;
  rating: string | null;
  year: string;
  subtype: string;
  poster: string;
  cover: string | null;
  episodeCount: number | null;
  status: string;
};

export type Episode = { id: string; number: number; title: string; thumb: string | null };

export const CATEGORIES: { slug: string; label: string }[] = [
  { slug: "action", label: "أكشن" },
  { slug: "adventure", label: "مغامرة" },
  { slug: "comedy", label: "كوميديا" },
  { slug: "drama", label: "دراما" },
  { slug: "fantasy", label: "فانتازيا" },
  { slug: "romance", label: "رومانسي" },
  { slug: "science-fiction", label: "خيال علمي" },
  { slug: "horror", label: "رعب" },
  { slug: "mystery", label: "غموض" },
  { slug: "sports", label: "رياضة" },
  { slug: "slice-of-life", label: "شريحة من الحياة" },
  { slug: "supernatural", label: "خارق للطبيعة" },
];

type Raw = { id: string; attributes: Record<string, any> };

function map(r: Raw): Anime {
  const a = r.attributes;
  const rating = a["averageRating"] ? (Number(a["averageRating"]) / 10).toFixed(1) : null;
  return {
    id: r.id,
    title: a["titles"]?.["en"] || a["canonicalTitle"] || a["titles"]?.["en_jp"] || "",
    synopsis: a["synopsis"] ?? "",
    rating,
    year: (a["startDate"] ?? "").slice(0, 4),
    subtype: a["subtype"] ?? "",
    poster: a["posterImage"]?.["medium"] ?? a["posterImage"]?.["original"] ?? "",
    cover: a["coverImage"]?.["original"] ?? a["coverImage"]?.["large"] ?? null,
    episodeCount: a["episodeCount"] ?? null,
    status: a["status"] ?? "",
  };
}

async function get(path: string) {
  const res = await fetch(BASE + path, { headers: { Accept: "application/vnd.api+json" } });
  if (!res.ok) throw new Error("تعذّر الاتصال بـ Kitsu");
  return res.json();
}

export const trendingQuery = () =>
  queryOptions({
    queryKey: ["trending"],
    queryFn: async () => ((await get("/trending/anime?limit=20")).data as Raw[]).map(map),
    staleTime: 600_000,
  });

export const listQuery = (opts: { sort?: string; cat?: string; q?: string; offset?: number }) =>
  queryOptions({
    queryKey: ["list", opts],
    queryFn: async () => {
      const p = new URLSearchParams();
      p.set("page[limit]", "20");
      p.set("page[offset]", String(opts.offset ?? 0));
      if (opts.q) p.set("filter[text]", opts.q);
      else p.set("sort", opts.sort ?? "-userCount");
      if (opts.cat) p.set("filter[categories]", opts.cat);
      return ((await get("/anime?" + p.toString())).data as Raw[]).map(map);
    },
    staleTime: 600_000,
  });

export const animeQuery = (id: string) =>
  queryOptions({
    queryKey: ["anime", id],
    queryFn: async () => map((await get(`/anime/${id}`)).data as Raw),
    staleTime: 600_000,
  });

export const episodesQuery = (id: string, offset: number) =>
  queryOptions({
    queryKey: ["episodes", id, offset],
    queryFn: async () => {
      const j = await get(`/anime/${id}/episodes?sort=number&page[limit]=20&page[offset]=${offset}`);
      const eps = (j.data as Raw[]).map((r) => ({
        id: r.id,
        number: Number(r.attributes["number"] ?? 0),
        title: r.attributes["canonicalTitle"] || r.attributes["titles"]?.["en_us"] || "",
        thumb: r.attributes["thumbnail"]?.["original"] ?? null,
      }));
      return { eps, total: Number(j.meta?.count ?? eps.length) };
    },
    staleTime: 600_000,
  });

export const mappingsQuery = (id: string, title = "") =>
  queryOptions({
    queryKey: ["mappings", id],
    queryFn: async () => {
      const j = await get(`/anime/${id}/mappings?page[limit]=20`);
      const out: { anilist?: string; mal?: string } = {};
      for (const r of j.data as Raw[]) {
        const site = r.attributes["externalSite"];
        const ext = String(r.attributes["externalId"] ?? "");
        if (site === "anilist/anime") out.anilist = ext;
        if (site === "myanimelist/anime") out.mal = ext;
      }
      if ((!out.anilist || !out.mal) && title) {
        try {
          const r = await fetch("https://graphql.anilist.co", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              query: "query($s:String){Media(search:$s,type:ANIME){id idMal}}",
              variables: { s: title },
            }),
          });
          const m = (await r.json())?.data?.Media;
          if (m) {
            out.anilist ??= String(m.id);
            if (m.idMal) out.mal ??= String(m.idMal);
          }
        } catch {
          /* keep Kitsu ids */
        }
      }
      return out;
    },
    staleTime: Infinity,
  });
