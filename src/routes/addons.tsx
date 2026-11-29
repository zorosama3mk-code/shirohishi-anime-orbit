import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, Plus, Puzzle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addAddon, removeAddon, useAddons } from "@/lib/store";
import { fetchManifest } from "@/lib/stremio";

export const Route = createFileRoute("/addons")({
  head: () => ({
    meta: [
      { title: "الإضافات — شيروهيشي" },
      { name: "description", content: "ثبّت إضافات ستريميو لجلب روابط البث." },
      { property: "og:title", content: "الإضافات — شيروهيشي" },
      { property: "og:description", content: "ثبّت إضافات ستريميو لجلب روابط البث." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Addons,
});

function Addons() {
  const addons = useAddons();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  async function install(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    try {
      const a = await fetchManifest(url);
      addAddon(a);
      toast.success(`تم تثبيت ${a.name}`);
      setUrl("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "فشل التثبيت");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <div>
        <h1 className="font-display text-4xl">الإضافات</h1>
        <p className="mt-2 text-muted-foreground">الصق رابط manifest.json لأي إضافة ستريميو تدعم معرّفات Kitsu لجلب روابط البث في المشغل.</p>
      </div>
      <form onSubmit={install} className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" placeholder="https://example.com/manifest.json" aria-label="رابط الإضافة"
          className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-3 outline-hidden focus:border-primary" />
        <button disabled={busy} className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-primary px-5 font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} تثبيت
        </button>
      </form>
      <div className="space-y-3">
        {addons.map((a) => (
          <div key={a.base} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border bg-card p-4">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-secondary">
              {a.logo ? <img src={a.logo} alt="" className="h-full w-full object-contain" /> : <Puzzle className="h-6 w-6 text-primary" />}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold" dir="auto">{a.name} {a.version && <span className="text-xs text-muted-foreground">v{a.version}</span>}</p>
              <p className="truncate text-sm text-muted-foreground" dir="auto">{a.description}</p>
              <p className="truncate text-xs text-muted-foreground" dir="ltr">{a.manifestUrl}</p>
            </div>
            <button onClick={() => removeAddon(a.base)} aria-label={`إزالة ${a.name}`} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/15 hover:text-destructive">
              <Trash2 className="h-5 w-5" />
            </button>
          </div>
        ))}
        {!addons.length && <p className="py-10 text-center text-muted-foreground">لا توجد إضافات مثبتة.</p>}
      </div>
    </div>
  );
}
