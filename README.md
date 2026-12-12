# SOURAJITVFX DOWNLOADER API

## Supported sources
- Internet Archive (archive.org) items with a Creative Commons / public domain licence (downloadable formats only when an MP3/MP4 file exists)
- Apple iTunes Search API for song discovery metadata and short previews (not full-track downloads)
- Direct `.mp3` / `.mp4` HTTPS links on your own hosts (`ALLOWED_HOSTS`)

This API does not provide every song or universal downloads. Search results depend on provider catalogs and regional availability. YouTube, Spotify and Instagram are not implemented. Do not bypass login, private-account restrictions, DRM or platform controls. There is no transcoding: MP3/MP4 is served only if the source already has that file. Check each item's licence and provider terms before reuse.

## Endpoints
| Endpoint | Notes |
|---|---|
| `/api/health` | status |
| `/api/search?q=jazz&type=song` | `type` = song / video, optional; song search aggregates Internet Archive + iTunes metadata/previews |
| `/api/info?url=MEDIA_URL` | metadata and all formats |
| `/api/download?url=MEDIA_URL&format=mp3` | streams the file (mp3 / mp4) |
| `...&json=1` | JSON with `download_url` instead of the stream |

`MEDIA_URL` = `https://archive.org/details/<id>` (URL-encode it).
Errors: `{"success":false,"error":{"code":"...","message":"..."}}`

## Local
    npm install
    npm test
    npm run dev      # Cloudflare local
    npm start        # plain Node

## Cloudflare
    npx wrangler login
    npm run deploy
Set variables in `wrangler.toml`; secrets with `npx wrangler secret put API_KEY`.

## Vercel
1. Push this folder to a GitHub repo.
2. Vercel > Add New Project > import it (Framework: Other, no build command).
3. Settings > Environment Variables: add values from `.env.example`, then redeploy.

## Limits
- Rate limiting is in memory, per server instance. Use Cloudflare Rate Limiting or Vercel Firewall for strict limits.
- Vercel stops functions after the max duration; for big videos use `json=1` and download directly.
- Cloudflare free plan limits subrequests per request (search uses several).
