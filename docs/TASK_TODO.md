# Tareas Pendientes — Postino Clipper Extension

## MVP — Pendientes

- [ ] **Validacion real del token** — Actualmente el pairing solo verifica que Postino este corriendo (health check). Idealmente deberia hacer un test ingest o un endpoint de validacion para confirmar que el token es valido antes de guardarlo.
- [ ] **Keyboard shortcut** — Atajo configurable para guardar pagina/seleccion rapidamente (evitar Cmd+Shift+S que ya esta tomado). Considerar Alt+Shift+P o similar.

## Nice to Have — Funcionalidad

- [ ] **Full content extraction** — Integrar `@mozilla/readability` para extraer contenido limpio de articulos y convertir a markdown antes de enviar al ingest.
- [ ] **Tag picker** — Dropdown en el popup con tags existentes obtenidos de Postino (requiere nuevo endpoint GET /tags en el clipper server).
- [ ] **Project picker** — Selector de proyecto en el popup para asignar clips a proyectos especificos (requiere GET /projects en clipper server).
- [ ] **Highlight saver** — Guardar multiples selecciones de la misma pagina como notas separadas, con UI para ver/eliminar antes de enviar.
- [ ] **Badge counter reset** — Auto-reset del contador al inicio de cada dia (actualmente persiste hasta disconnect manual).

## Content Scripts — Mejoras

- [ ] **YouTube: transcripcion** — Extraer transcripcion del video via captions API de YouTube cuando este disponible, enviarla como `content` en el ingest.
- [ ] **YouTube: descripcion completa** — Actualmente se trunca a 500 chars. Evaluar si enviar completa como `content`.
- [ ] **Twitter: imagenes** — Actualmente se extraen URLs de imagenes en `metadata.media_urls` pero no se descargan. Evaluar si enviar como contenido o solo como referencia.
- [ ] **Twitter: thread context** — Detectar si un tweet es parte de un hilo y extraer el contexto del thread (tweets anteriores/posteriores del mismo autor).
- [ ] **Twitter: quoted tweets** — Extraer contenido de tweets citados ademas del tweet principal.
- [ ] **Nuevas plataformas** — Reddit, Hacker News, GitHub issues/PRs, LinkedIn posts.

## Backend (Postino Clipper Server)

- [ ] **Campo `metadata`** — El ingest actualmente acepta campos planos. La extension ya envia `metadata` con info estructurada por plataforma (source, channel, author, media_urls, etc.). Verificar que el backend lo almacene correctamente.
- [ ] **Endpoint GET /tags** — Para el tag picker de la extension.
- [ ] **Endpoint GET /projects** — Para el project picker de la extension.
- [ ] **Endpoint POST /validate-token** — Para validar token sin hacer ingest.

## UX & Polish

- [ ] **Dark mode en popup** — Detectar preferencia del sistema y aplicar tema oscuro al popup.
- [ ] **Animacion de guardado** — Feedback visual mas rico en el boton de YouTube (checkmark animado).
- [ ] **Onboarding** — Primera vez que se instala, mostrar un mini-tour de como obtener el token.
- [ ] **Error retry** — Si falla el save, ofrecer boton de retry en vez de solo mostrar error.
- [ ] **Firefox support** — Manifest V3 de Firefox tiene diferencias menores. Evaluar polyfill o build separado.

## Infraestructura

- [ ] **Tests** — Unit tests para shared/api.js, shared/storage.js. Integration tests con mock de chrome APIs.
- [ ] **CI/CD** — GitHub Action para lint + build en PRs.
- [ ] **Chrome Web Store** — Preparar assets (screenshots, descripcion) para publicacion eventual.
