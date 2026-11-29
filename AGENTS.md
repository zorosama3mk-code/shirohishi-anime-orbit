<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Anime data comes straight from the public Kitsu API (src/lib/kitsu.ts) via React Query; no backend needed for browsing.
- Stremio addons and the watchlist are stored per-device in localStorage (src/lib/store.ts) because the app has no accounts.
- Episode playback reads installed addon streams, ranks them in src/lib/sources.ts, and offers local/direct video plus source-specific Stremio links; built-in embeds sit directly under the video (Vidlink subbed default) and a torrent click plays at once: the local engine when reachable, otherwise in-browser WebTorrent (TorrentVideo, pinned CDN build with SRI) whose failure panel offers the web server, Stremio or the magnet, so there is never a blocking box.
- Catalog-only addons (Anime Kitsu) are excluded from stream fetching via streamAddons, because they have no stream endpoint and only produce connection errors.
- Installability is manifest-only (public/manifest.json + InstallButton); no service worker, so previews never serve stale caches.
- Desktop app: electron/main.cjs serves a copied build from 127.0.0.1 (scripts electron:dev / electron:build via npx); Electron is not a project dependency, keeping the web build light, and web security stays on.
- Keep Torrentio in the effective default addon list without overwriting saved custom addons, so existing devices receive the default provider too.
- Remount the player for each anime/episode and keep URL/HLS handling in SourceVideo and WebTorrent handling in TorrentVideo; the local-vs-web engine choice is fixed per click so background server pings cannot remount playback, so selected sources and playback state cannot leak into another episode.
