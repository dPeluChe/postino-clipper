# CLAUDE.md — Postino Clipper Extension

## Project Overview

Chrome MV3 extension that clips web content to the local **Postino** knowledge base via HTTP on localhost. All data stays local — never contacts external servers.

## Tech Stack

- **Vanilla JavaScript** (ES2021+) — no frameworks, no TypeScript
- **esbuild** — bundler (IIFE format, Chrome 110+ target)
- **Manifest V3** — Chrome extension APIs
- **@mozilla/readability** — article content extraction

## Commands

```bash
npm run build     # Build to dist/, create ZIP in builds/
npm run watch     # Watch mode with sourcemaps
npm run lint      # ESLint
npm run clean     # Remove dist/ and builds/
```

## Architecture

```
Extension ──HTTP──► Postino Clipper Server (127.0.0.1:9090)
                    ├── GET    /health         (no auth)
                    ├── POST   /ingest         (X-Postino-Token header)
                    └── DELETE /resources/:id  (X-Postino-Token header, best-effort)
```

### Key flows
- **Background (service worker)**: Orchestration — context menus, message routing. Delegates to `queue.js` (offline queue + flush + delete) and `notifications.js` (toast + badge).
- **Offline queue**: Clips always enqueue first (chrome.storage.local), then flush to Postino. If offline, chrome.alarms retries every 2 min. Statuses: `queued` → `sent` | `failed`. `resource_id` stored on send for server-side delete.
- **Delete**: `DELETE_CLIP` action removes locally always; also calls `DELETE /resources/:id` for sent clips with a `resource_id` (best-effort — local delete succeeds even if server delete fails).
- **Popup**: 3-tab UI (Clips / Queue / Settings). Clips tab shows today's sent clips. Queue tab shows pending/failed with retry & delete. Settings has port, dark mode toggle, disconnect.
- **Dark mode**: CSS custom properties on `:root`. Follows `prefers-color-scheme` by default; manual override stored in `chrome.storage.local` (`postino_dark_mode`).
- **Content scripts**: Platform-specific (YouTube, Twitter, GitHub). Inject buttons, extract metadata, send to background via messaging with retry.
- **Extractor**: Injected on-demand via `chrome.scripting.executeScript` to extract clean article content from any page.

### Message protocol
All messages use `{ action, payload }` shape. Actions defined in `shared/constants.js → MESSAGE_ACTIONS`. Single `SAVE_CLIP` action for all save operations.

## Project Structure

```
shared/              → Constants, storage wrapper, API client (imported by all)
background/
  background.js      → Entry point: context menus, message router (~170 LOC)
  queue.js           → Offline queue: enqueue, flush, retry, alarms (~140 LOC)
  notifications.js   → Toast messages and badge updates (~75 LOC)
popup/               → HTML + JS + CSS (pairing, save, history)
content/
  youtube.js         → YouTube button + metadata (channel, duration, etc.)
  twitter.js         → Twitter button + metadata (author, handle, media)
  github.js          → GitHub button + metadata (repo, issues, PRs, files)
  extractor.js       → Readability + HTML-to-markdown (injected on demand)
  shared/            → button-factory, messaging, toast (imported by content scripts)
scripts/             → Build tooling
icons/               → Generated from Postino SVG
docs/                → Requirements, task tracking
```

## Design Decisions

- **Token in chrome.storage.local** — NEVER sync (security). Only stored on device.
- **Queue IS the history** — Single array with `status` per entry (queued/sent/failed). No separate history. Migrates legacy `CLIP_HISTORY` automatically on first run.
- **Single SAVE_CLIP action** — All save flows (page, selection, YouTube, Twitter, GitHub) use the same message action. The payload shape carries the differences.
- **Delete is best-effort on server** — Local queue removal always succeeds. Server delete is attempted only for sent clips with a stored `resource_id`. A 404 or network error doesn't block the local delete.
- **Tabs split sent vs pending** — Clips tab = sent today (read-only, deletable). Queue tab = queued + failed (actionable: retry, delete). Keeps the UI clean with clear intent per tab.
- **Dark mode via CSS vars** — All colors are tokens on `:root`. Theme switch is instant (no re-render). System preference applies by default; user override stored in storage.
- **Adaptive SVG** — Twitter button uses `currentColor` SVG to match dark/light mode. YouTube uses white SVG on gradient background. GitHub uses outlined style matching native buttons.
- **On-demand extraction** — Readability script not loaded on every page. Injected only when user saves with content extraction.
- **Metadata field** — Extension sends `metadata` object with platform-specific enrichment (source, channel, author, media_urls, owner, repo, topics, etc.). Backend stores as-is.

## Brand Colors (from Postino)

- Primary: `#0ea5e9` (postino-500)
- Dark: `#0369a1` (postino-700)
- Gradient: `135deg, #0ea5e9 → #0369a1`
- Font: Inter, system-ui

## Content Extraction Rules

When extracting page content for ingest:
- Readability.js strips navigation, ads, sidebars, scripts
- Custom HTML-to-markdown converts to clean text
- **Include**: headings, paragraphs, lists, blockquotes, code blocks
- **Links**: only informative (skip tracking, anchors, javascript:)
- **Images**: only content images (skip icons <100px, trackers, base64, 1px)
- **Strip**: all JS, CSS, inline styles, iframes, forms, inputs
- **Limit**: truncate at ~50KB to avoid oversized payloads (configurable in `shared/constants.js → EXTRACTION`)
