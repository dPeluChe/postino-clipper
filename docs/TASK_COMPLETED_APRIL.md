# Tareas Completadas — Abril 2026

## 2026-04-04 — Creacion del proyecto base

### Scaffolding & Build
- [x] Estructura del proyecto (shared/, background/, content/, popup/, scripts/)
- [x] manifest.json MV3 con permisos minimos (activeTab, contextMenus, storage)
- [x] package.json con scripts de build, watch, lint, clean
- [x] scripts/build.mjs con esbuild (IIFE, Chrome 110+, minificacion, sourcemaps en watch)
- [x] Generacion automatica de ZIP con version y fecha
- [x] .gitignore, .env.example, .eslintrc.cjs
- [x] Iconos generados desde el SVG de Postino (16, 32, 48, 128px)

### Shared Modules
- [x] shared/constants.js — MESSAGE_ACTIONS, STORAGE_KEYS, ERROR_CODES, API config, SOURCES
- [x] shared/storage.js — Wrapper de chrome.storage.local (token, port, session counter, clip history)
- [x] shared/api.js — Cliente API: checkHealth() con fallback de puerto, ingest() con token header

### Background Service Worker
- [x] Context menus: "Save page", "Save selection", "Save link" to Postino
- [x] Message routing unificado (single SAVE_CLIP action)
- [x] Badge counter con color de marca (#0ea5e9)
- [x] Toast notifications via content script o scripting.executeScript
- [x] Clip history �� guarda cada clip exitoso en storage

### Popup UI
- [x] 3 vistas: Offline → Pairing → Connected
- [x] Colores de marca Postino (gradient #0ea5e9 → #0369a1)
- [x] Status dot (verde/rojo) en header
- [x] Token input con toggle visibility
- [x] Boton "Save current page"
- [x] Historial del dia con badge de fuente (web/youtube/twitter), URL, hora
- [x] Settings: puerto configurable, disconnect
- [x] Feedback visual (success/error banners)

### Content Scripts — YouTube
- [x] Boton "Postino" inyectado junto a Like/Share en paginas de video
- [x] Extraccion de metadata: video_id, channel, channel_url, description, duration, thumbnail
- [x] Deteccion de navegacion SPA (single MutationObserver)
- [x] Cache de flag de inyeccion (evita querySelector por mutation)

### Content Scripts — Twitter/X
- [x] Boton de Postino inyectado en cada tweet (action bar)
- [x] Estilo nativo: tamanio, color y hover identicos a botones de Twitter
- [x] Adaptacion dark/light mode via currentColor SVG
- [x] Extraccion de metadata: author, handle, published_at, media_urls, has_video, tweet_url
- [x] Debounce en MutationObserver (300ms)

### Content Scripts — Shared
- [x] button-factory.js — Boton reutilizable con estados (saving/saved/error), SVG white + adaptive
- [x] messaging.js — sendMessage con retry + exponential backoff, handleSaveResult, listenForToasts
- [x] toast.js — Notificaciones toast con auto-dismiss

### Code Quality (Simplify Review)
- [x] Fix: double increment de session count en context-menu saves
- [x] Fix: XSS — label de button-factory usa textContent en vez de innerHTML
- [x] Consolidacion: 5 switch cases identicos → single SAVE_CLIP action
- [x] Consolidacion: listenForMessages y handleSaveResult movidos a shared/messaging.js
- [x] Constantes: showToast → MESSAGE_ACTIONS.SHOW_TOAST, error codes → ERROR_CODES
- [x] Eficiencia: Promise.all para operaciones independientes (popup loads, badge, history)
- [x] Eficiencia: badge color set once at startup
- [x] Eficiencia: single MutationObserver en YouTube (merge de nav + DOM observer)
- [x] Eficiencia: cached buttonInjected flag reemplaza querySelector scan
- [x] CSS: inline styles de Twitter button movidos a content.css
- [x] escapeHtml: regex en vez de DOM element allocation

### Documentacion
- [x] README.md con setup, arquitectura, estructura, seguridad
- [x] docs/TASK_COMPLETED_APRIL.md
- [x] docs/TASK_TODO.md
