# Tareas Pendientes — Postino Clipper Extension

## MVP — Pendientes

- [ ] **Validacion real del token** — Actualmente el pairing solo verifica que Postino este corriendo (health check). Idealmente deberia hacer un test ingest o un endpoint de validacion para confirmar que el token es valido antes de guardarlo.
- [ ] **Keyboard shortcut** — Atajo configurable para guardar pagina/seleccion rapidamente (evitar Cmd+Shift+S que ya esta tomado). Considerar Alt+Shift+P o similar.

## Nice to Have — Funcionalidad

- [x] ~~Full content extraction~~ — Implementado con @mozilla/readability + HTML-to-markdown custom
- [ ] **Tag picker** — Dropdown en el popup con tags existentes obtenidos de Postino (requiere nuevo endpoint GET /tags en el clipper server).
- [ ] **Project picker** — Selector de proyecto en el popup para asignar clips a proyectos especificos (requiere GET /projects en clipper server).
- [ ] **Highlight saver** — Guardar multiples selecciones de la misma pagina como notas separadas, con UI para ver/eliminar antes de enviar.
- [x] ~~Badge counter reset~~ — Resuelto con offline queue (contador se resetea via disconnect o clear)

## Content Scripts — Mejoras

- [ ] **YouTube: transcripcion** — Extraer transcripcion del video via captions API de YouTube cuando este disponible, enviarla como `content` en el ingest.
- [ ] **YouTube: descripcion completa** — Actualmente se trunca a 500 chars. Evaluar si enviar completa como `content`.
- [ ] **Twitter: imagenes** — Actualmente se extraen URLs de imagenes en `metadata.media_urls` pero no se descargan. Evaluar si enviar como contenido o solo como referencia.
- [ ] **Twitter: thread context** — Detectar si un tweet es parte de un hilo y extraer el contexto del thread (tweets anteriores/posteriores del mismo autor).
- [ ] **Twitter: quoted tweets** — Extraer contenido de tweets citados ademas del tweet principal.
- [x] ~~GitHub~~ — Implementado: repos, issues, PRs, files con metadata rich
- [ ] **GitHub: README extraction** — Extraer contenido del README como `content` al guardar un repo.
- [ ] **GitHub: issue/PR body** — Extraer el body del issue/PR como `content`.
- [ ] **Nuevas plataformas** — Reddit, Hacker News, LinkedIn posts.

## Backend (Postino Clipper Server)

- [ ] **Campo `metadata`** — Verificar que el backend almacene correctamente el objeto metadata con info por plataforma (source, channel, author, media_urls, owner, repo, topics, etc.).
- [ ] **Endpoint GET /tags** — Para el tag picker de la extension.
- [ ] **Endpoint GET /projects** — Para el project picker de la extension.
- [ ] **Endpoint POST /validate-token** — Para validar token sin hacer ingest.

## UX & Polish

- [x] ~~Dark mode en popup~~ — Implementado: CSS tokens, sigue sistema por defecto, toggle manual en Settings
- [x] ~~Tabs UI~~ — Implementado: Clips / Queue / Settings reemplaza el collapse de settings
- [x] ~~Delete clips~~ — Implementado: boton bote de basura por clip, elimina local + server (best-effort)
- [ ] **Animacion de guardado** — Feedback visual mas rico en el boton de YouTube (checkmark animado).
- [ ] **Onboarding** — Primera vez que se instala, mostrar un mini-tour de como obtener el token.
- [x] ~~Error retry~~ — Implementado: clips failed muestran boton "Retry" en popup
- [ ] **Firefox support** — Manifest V3 de Firefox tiene diferencias menores. Evaluar polyfill o build separado.

## Infraestructura

- [x] ~~Offline queue~~ — Implementado con chrome.storage.local + chrome.alarms retry
- [x] ~~File splitting~~ — background.js dividido en background.js + queue.js + notifications.js
- [ ] **Tests** — Unit tests para shared/api.js, shared/storage.js, background/queue.js. Integration tests con mock de chrome APIs.
- [ ] **CI/CD** — GitHub Action para lint + build en PRs.
- [ ] **Chrome Web Store** — Preparar assets (screenshots, descripcion) para publicacion eventual.
