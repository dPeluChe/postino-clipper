# Postino Browser Extension — Requirements

> This extension lives in a **separate repository**. It communicates with Postino's local clipper server via HTTP on localhost.

---

## Architecture

```
Browser Extension ──HTTP──► Postino Clipper Server (127.0.0.1:9090)
                              │
                              ├── POST /ingest  (auth required)
                              └── GET  /health  (no auth)
```

The extension NEVER talks to the internet — all data stays local (localhost only).

---

## Pairing Flow (First Use)

1. User opens extension popup
2. Extension calls `GET http://127.0.0.1:9090/health`
   - If OK → Postino is running
   - If fails → show "Postino is not running" message
3. User goes to Postino Settings > Clipper → copies the auth token
4. User pastes token into the extension popup
5. Extension stores token in `chrome.storage.local` (never synced)
6. All subsequent requests include `X-Postino-Token: <token>` header

---

## API Endpoints

### `GET /health`

No authentication required. Used to check if Postino is running.

**Response:**
```json
{
  "status": "ok",
  "service": "postino-clipper"
}
```

### `POST /ingest`

**Headers:**
```
Content-Type: application/json
X-Postino-Token: <token from Postino Settings>
```

**Request Body:**
```json
{
  "url": "https://example.com/article",        // required — page URL
  "title": "Article Title",                     // optional — defaults to URL
  "content": "Full article text in markdown...", // optional — full page content
  "selection": "Selected text snippet...",       // optional — if user highlighted text
  "tags": ["research", "ai"],                   // optional — auto-tag the resource
  "project_id": 5                               // optional — assign to a project
}
```

**Response (200):**
```json
{
  "resource_id": 42,
  "note_id": 15        // null if no selection was sent
}
```

**Error Responses:**
- `401` — Missing or invalid `X-Postino-Token`
- `500` — Internal server error (DB issue)

---

## What Postino Does With Ingested Data

1. **Creates a Resource** with type `web_clip` in the knowledge base
2. **If `selection` is present** → creates a Note titled "Clip: {title}" with the selected text, connected to the resource
3. **If `tags` are provided** → applies tags to the resource (creates new tags if needed)
4. **If `project_id` is provided** → assigns resource to that project
5. **Emits Tauri event** `clipper:ingested` so the Postino UI refreshes
6. **Background workers** automatically:
   - Generate embedding for semantic search
   - Extract entities (people, orgs, locations)
   - Suggest connections to existing knowledge

---

## Extension Features (Suggested)

### Must Have (MVP)
- [ ] **Popup UI:** Status indicator (connected/disconnected), token input field
- [ ] **Right-click context menu:** "Save to Postino" on any page
- [ ] **Right-click on selection:** "Save selection to Postino" (sends `selection` field)
- [ ] **Page save:** Button in popup to save current page URL + title
- [ ] **Connection status:** Green/red dot showing if Postino is reachable

### Nice to Have
- [ ] **Full content extraction:** Use Readability.js to extract article content (clean markdown)
- [ ] **Tag picker:** Dropdown of existing tags fetched from Postino
- [ ] **Project picker:** Dropdown of projects to assign
- [ ] **Keyboard shortcut:** Configurable (avoid Cmd+Shift+S — used by other platforms)
- [ ] **Badge counter:** Show number of items saved in current session
- [ ] **Highlight saver:** Save multiple selections from same page as separate notes

### Platform-Specific Injections (Content Scripts)
- [ ] **YouTube:** Inject "Save to Postino" button next to Like/Share on video pages. Extract: video URL, title, channel, description, transcript (if available via captions API)
- [ ] **Twitter/X:** Inject "Save to Postino" button on tweets. Extract: tweet URL, author, text content, media links, thread context
- [ ] **General pattern:** Content script detects platform by URL, injects button into known DOM locations, captures structured metadata per platform

---

## Tech Stack (Recommended)

- **Manifest V3** (Chrome) + Firefox WebExtension API
- **Framework:** Vanilla JS or lightweight (Preact/Svelte) — keep it under 100KB
- **Storage:** `chrome.storage.local` for token (NOT sync — security)
- **Permissions:** `activeTab`, `contextMenus`, `storage`
- **Content extraction:** `@mozilla/readability` for full article content → markdown

---

## Security Considerations

- Token stored in `chrome.storage.local` (encrypted at rest by browser)
- All requests go to `127.0.0.1` only — never to external servers
- No data sent to extension developer's servers
- Extension does NOT need `<all_urls>` permission — only `activeTab`
- CORS: Postino's clipper server should set `Access-Control-Allow-Origin: *` for localhost requests (or the extension uses `background.js` fetch which bypasses CORS)

---

## Testing

```bash
# Test health check
curl http://127.0.0.1:9090/health

# Test ingest (replace TOKEN with your actual token from Settings > Clipper)
curl -X POST http://127.0.0.1:9090/ingest \
  -H "Content-Type: application/json" \
  -H "X-Postino-Token: TOKEN" \
  -d '{
    "url": "https://example.com",
    "title": "Test Page",
    "content": "This is the full article content.",
    "selection": "This is a highlighted snippet.",
    "tags": ["test"]
  }'
```

---

## Port Configuration

Default port: `9090`. Configurable in Postino Settings > Clipper.
If port is busy, the server tries `port + 1` as fallback.
Extension should allow configuring the port in its settings (default 9090).
