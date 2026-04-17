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
- [x] CLAUDE.md con overview, comandos, arquitectura, reglas de extraccion
- [x] docs/TASK_COMPLETED_APRIL.md
- [x] docs/TASK_TODO.md

## 2026-04-05 — Offline queue, file splitting, GitHub provider

### Offline Queue + Unified History
- [x] Cola local en chrome.storage.local — clips nunca se pierden si Postino esta offline
- [x] La cola ES el historial: cada entry tiene status (queued/sent/failed)
- [x] Flush automatico: intenta enviar al guardar, retry via chrome.alarms cada 2 min
- [x] Lock en storage para evitar doble flush concurrente
- [x] Clips failed muestran boton "Retry" en popup
- [x] Banner amarillo "Offline" en popup cuando no hay server pero si token
- [x] Migracion automatica del historial viejo al nuevo formato de cola
- [x] Payload se nullea despues de sent para ahorrar espacio en storage

### File Splitting (background.js refactor)
- [x] background/background.js — entry point, menus, routing (291 → 173 LOC)
- [x] background/queue.js — enqueueClip, flushQueue, retryClip, alarm scheduling (139 LOC)
- [x] background/notifications.js — notify, showToastInPage, updateBadgeText (75 LOC)

### Popup UI Updates
- [x] Nuevo routing: con token + offline = vista connected (queue funciona siempre)
- [x] Status dots en historial: verde (sent), amarillo (queued), rojo (failed)
- [x] Boton retry en clips failed
- [x] Banner offline en connected view
- [x] Feedback warning (amarillo) para saves offline
- [x] Badge de fuente para GitHub

### Content Scripts — GitHub
- [x] Boton "Postino" inyectado en repos (junto a Star/Fork/Watch)
- [x] Boton en issues y PRs (header actions)
- [x] Estilo nativo GitHub (outlined, font system, hover gris)
- [x] Extraccion por tipo de pagina:
  - Repo: owner, repo, description, language, stars, topics
  - Issue/PR: owner, repo, number, author, labels
  - File: owner, repo, file_path
- [x] Deteccion de SPA navigation (GitHub usa turbo/pjax)

### Readability Content Extraction
- [x] @mozilla/readability para extraccion limpia de articulos
- [x] HTML-to-markdown custom: solo texto informativo, cero JS/CSS/styles
- [x] Links: solo informativos (limpia tracking params utm, fbclid, etc.)
- [x] Images: solo contenido (skip icons <100px, trackers, base64, SVGs)
- [x] Limites de extraccion en shared/constants.js (configurable)
- [x] Inyeccion on-demand via chrome.scripting.executeScript

## 2026-04-15 — Delete clips, tabs UI, dark mode (v0.3.0)

### Delete Clips
- [x] shared/storage.js — removeFromQueue(id)
- [x] shared/api.js — deleteResource(resourceId) → DELETE /resources/:id (best-effort)
- [x] shared/constants.js — MESSAGE_ACTIONS.DELETE_CLIP + API.ENDPOINTS.DELETE(id)
- [x] background/queue.js — deleteClip(id): server delete si sent + resource_id, siempre elimina local
- [x] background/queue.js — flushQueue ahora guarda resource_id en la entrada al hacer send
- [x] background/background.js — handler DELETE_CLIP
- [x] popup: boton bote de basura SVG por clip (aparece en hover, rojo al pasar encima)

### Tabs UI (Clips / Queue / Settings)
- [x] Tab "Clips" — clips enviados hoy, con contador de sesion en la pestaña
- [x] Tab "Queue" — clips pendientes (queued) + fallidos (failed), badge naranja con conteo
- [x] Tab "Settings" — puerto, toggle dark mode, boton disconnect
- [x] Elimina el collapse `<details>` de settings del diseño anterior
- [x] renderClipList() reutilizable para ambas listas

### Dark Mode
- [x] CSS custom properties en :root (--bg, --text-primary, --border, etc.)
- [x] :root.dark con tokens oscuros (fondo #0f172a, texto #f1f5f9, bordes slate)
- [x] Media query prefers-color-scheme como default sin override
- [x] Toggle en Settings guarda postino_dark_mode en chrome.storage.local
- [x] Tema aplicado en init antes de renderizar (sin flash)

### UX Polish
- [x] Vista offline rediseñada como banner compacto en footer (icono + texto + Retry inline)
- [x] Popup width 320px → 340px para las tres pestañas
- [x] Version bump 0.1.0 → 0.3.0

## 2026-04-17 — Bugfixes popup & messaging

### Popup: vistas apiladas
- [x] Fix critico: `[hidden] { display: none !important; }` global en popup.css
- [x] `.view { display: flex }` y `.offline-banner { display: flex }` ganaban especificidad sobre el atributo `hidden`, rendereando pairing + connected + offline simultaneamente
- [x] Sintoma: botones "no reaccionaban" porque los clicks caian en la capa superior (offline) en vez del handler real

### Content script: context invalidated
- [x] `content/shared/messaging.js` — chequeo de `chrome.runtime?.id` antes de enviar
- [x] Cuando la extension se recarga, `chrome.runtime` queda undefined → TypeError
- [x] Detecta contexto muerto y falla rapido con toast claro ("Reload this page to reconnect Postino")
- [x] Evita 3 retries innecesarios + stack trace feo en consola
- [x] `handleSaveResult` evita duplicar el toast para el caso context_invalidated
