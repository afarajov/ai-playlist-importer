# Playlist Importer

Turn a pasted song list or a `.txt`, `.csv`, or `.docx` file into a Spotify or YouTube playlist. Review the songs, find matching tracks or videos, and add them to a new or existing playlist. **Manual Mode** reads structured lists. **AI Mode** organizes messy text and preserves YouTube video links from the source.

## Run locally

Use Node.js 20.19+ on the 20.x line, or Node.js 22.12+.

```bash
npm ci
cp .env.example .env.local
```

Configure the services you want to use, then run these commands in separate terminals from the project directory.

| Command | When you need it |
| --- | --- |
| `npm run dev` | Always. Serves the app at `http://127.0.0.1:5173`. |
| `npm run server` | For YouTube sign-in and refresh, and for **AI Mode** on either platform. Listens at `http://127.0.0.1:8787`. |

Open **[127.0.0.1:5173](http://127.0.0.1:5173)** and choose Spotify or YouTube. Use that exact address so the OAuth callbacks match. Spotify in **Manual Mode** only needs the first process.

### Spotify

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. Register `http://127.0.0.1:5173/callback` as a redirect URI and copy the app's Client ID into `.env.local`. Spotify sign-in uses PKCE in the browser. The Client ID is the only Spotify credential the app uses. [Spotify redirect URI rules](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)
3. Select **Connect Spotify** in the app. If you're connecting a second account, check the app's user access settings. [Spotify user management](https://developer.spotify.com/personal/documentation/web-api/concepts/user-management)

```dotenv
# .env.local
VITE_SPOTIFY_CLIENT_ID=your_spotify_client_id
VITE_SPOTIFY_REDIRECT_URI=http://127.0.0.1:5173/callback
```

### YouTube

1. In your Google Cloud project, enable **YouTube Data API v3**. [YouTube Data API setup](https://developers.google.com/youtube/data/getting-started)
2. In **Google Auth Platform → Audience**, add the Google account linked to your YouTube channel as a test user if the app is in **Testing**. [Google Auth Platform setup](https://support.google.com/cloud/answer/15544987)
3. In **Clients**, create an OAuth client of type **Web application** and add `http://127.0.0.1:5173/youtube/callback` under **Authorized redirect URIs**. Copy the Client ID to `.env.local` and the matching Client secret to `server/.env`. Google displays the full secret when it is created. If you missed it, use **Add secret** on the same client. [Managing Google OAuth clients](https://support.google.com/cloud/answer/15549257)
4. With both local processes running, select **Connect YouTube** and approve the requested access.

```dotenv
# .env.local
VITE_YOUTUBE_CLIENT_ID=your_google_oauth_client_id
VITE_YOUTUBE_REDIRECT_URI=http://127.0.0.1:5173/youtube/callback
```

```dotenv
# server/.env
YOUTUBE_CLIENT_SECRET=your_google_oauth_client_secret
```

### OpenAI

To organize free-form text, add your [OpenAI API key](https://platform.openai.com/api-keys) to `server/.env` on its own line.

```dotenv
# server/.env
OPENAI_API_KEY=your_openai_api_key
```

Create `server/.env` if it is missing and keep `YOUTUBE_CLIENT_SECRET` and `OPENAI_API_KEY` there. Git ignores both local environment files. Restart `npm run server` after editing `server/.env`. After editing `.env.local`, restart Vite and, for YouTube client settings, the local API server as well.

## Import a playlist

1. Choose **Spotify** or **YouTube** and connect your account.
2. Paste a list or choose a file, then click **Review Songs**. Edit or remove entries in the review.
3. Click **Find on Spotify** or **Find on YouTube** to match the remaining songs. Review the matches before proceeding.
4. Click **Choose playlist** and confirm the import into an existing playlist or a new one. New playlists default to private on both platforms.

| Destination | What to expect |
| --- | --- |
| **Spotify** | Strong matches are selected automatically. Use **Change match** or **Search manually** to pick another recording. Existing playlists default to skipping tracks already present. Spotify imports in batches and records confirmed progress for the current browser tab. |
| **YouTube** | In AI Mode, links from the source go straight into the review as ready videos. Search runs only for songs without a video and tries Music results first. If every entry already has a video, go straight to **Choose playlist**. Videos are added individually. If an import stops, check the destination playlist before trying again. |

### Input formats

**Manual Mode** uses one `Artist - Song Title` entry per line, with spaces around the hyphen. Use one paragraph per song in DOCX. Manual CSV requires `artist` and `title` columns in either order.

```text
The Weeknd - Blinding Lights
Radiohead - Creep
```

**AI Mode** accepts free-form text, numbered lists, and song names mixed with video links. The local server can parse a list made entirely of YouTube video URLs without calling OpenAI. For other input the server sends the extracted text to OpenAI for song parsing. The file itself is read in the browser. File size is limited to 1 MiB, and lists are limited to 1,000 entries.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| **Connect Spotify** or **Connect YouTube** is disabled | Check the Client ID and redirect URI in `.env.local` and restart Vite. |
| OAuth redirect fails | Use `http://127.0.0.1:5173` in the browser and compare the full callback URL in the provider dashboard with the environment value. |
| YouTube sign-in asks you to start the local server | Run `npm run server` and open the [local API health endpoint](http://127.0.0.1:8787/health). A running server returns `{"ok":true}`. |
| Google rejects the OAuth client | Check that the Client ID and secret belong to the same OAuth client, then restart the local API server. |
| **The organizer is unavailable** | Check that `OPENAI_API_KEY` is set in `server/.env`, restart the local API server, then retry **Review Songs**. If it still fails, check the server terminal for the provider error. |

## Development

The frontend uses React, TypeScript, Vite, and Tailwind CSS. Vite proxies local `/api` requests to the Node.js server. Leave `VITE_API_BASE_URL` empty for this setup. It can override the origin for song parsing. The server handles OpenAI requests and exchanges or refreshes YouTube tokens. The browser calls the Spotify and YouTube catalog and playlist APIs. Session tokens and song drafts use browser session storage.

| Command | Purpose |
| --- | --- |
| `npm test` | Run Vitest tests |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run build` | Typecheck and build the frontend |
| `npm run preview` | Serve the built frontend locally |

- [`src/features/song-input`](src/features/song-input) contains file parsing, review, and AI input.
- [`src/features/matching`](src/features/matching), [`src/features/import`](src/features/import), and [`src/features/youtube`](src/features/youtube) contain search, matching, and playlist workflows.
- [`src/features/auth`](src/features/auth) and [`src/services`](src/services) contain account sessions and platform API clients.
- [`server`](server) contains the local API, song extraction schema, and Google token exchange.
