# SOURAJITVFX DOWNLOADER API

## Supported sources
- Internet Archive (archive.org) items with a Creative Commons / public domain licence
- Direct `.mp3` / `.mp4` HTTPS links on your own hosts (`ALLOWED_HOSTS`)

YouTube, Spotify, Instagram etc. are NOT supported (their terms forbid downloading).
There is no transcoding: MP3/MP4 is served only if the source already has that file.
Licence labels are set by uploaders; check you have permission before reusing content.

## Endpoints
| Endpoint | Notes |
|---|---|
| `/api/health` | status |
| `/api/search?q=jazz&type=song` | `type` = song / video, optional |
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
