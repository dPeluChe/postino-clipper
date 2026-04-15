/**
 * Shared constants for Postino Clipper extension
 */

// ---------- Storage keys ----------
export const STORAGE_KEYS = {
  TOKEN: 'postino_token',
  PORT: 'postino_port',
  SESSION_COUNT: 'postino_session_count',
  CLIP_QUEUE: 'postino_clip_queue',
  CLIP_HISTORY: 'postino_clip_history', // legacy — migrated to CLIP_QUEUE on first run
};

// ---------- Message actions ----------
export const MESSAGE_ACTIONS = {
  CHECK_HEALTH: 'checkHealth',
  SAVE_CLIP: 'saveClip',
  SAVE_PAGE_WITH_CONTENT: 'savePageWithContent',
  SHOW_TOAST: 'showToast',

  // Queue & history
  GET_SESSION_COUNT: 'getSessionCount',
  RESET_SESSION_COUNT: 'resetSessionCount',
  GET_CLIP_HISTORY: 'getClipHistory',
  FLUSH_QUEUE: 'flushQueue',
  RETRY_CLIP: 'retryClip',
  DELETE_CLIP: 'deleteClip',
};

// ---------- Context menu IDs ----------
export const MENU_IDS = {
  SAVE_PAGE: 'postino-save-page',
  SAVE_SELECTION: 'postino-save-selection',
  SAVE_LINK: 'postino-save-link',
};

// ---------- API ----------
export const API = {
  DEFAULT_PORT: 9090,
  FALLBACK_PORT: 9091,
  BASE: (port) => `http://127.0.0.1:${port}`,
  ENDPOINTS: {
    HEALTH: '/health',
    INGEST: '/ingest',
    DELETE: (id) => `/resources/${id}`,
  },
  HEADERS: {
    TOKEN: 'X-Postino-Token',
  },
};

// ---------- Queue ----------
export const QUEUE = {
  MAX_SIZE: 100,
  MAX_ATTEMPTS: 5,
  ALARM_NAME: 'postino-queue-retry',
  ALARM_INTERVAL_MINUTES: 2,
};

// ---------- Clip statuses ----------
export const CLIP_STATUS = {
  QUEUED: 'queued',
  SENT: 'sent',
  FAILED: 'failed',
};

// ---------- Extraction ----------
export const EXTRACTION = {
  MAX_CONTENT_LENGTH: 50000, // ~50KB — adjustable if Postino handles larger payloads
  MIN_IMAGE_SIZE: 100,       // skip images smaller than 100px (icons, trackers)
};

// ---------- Clip sources ----------
export const SOURCES = {
  WEB: 'web',
  YOUTUBE: 'youtube',
  TWITTER: 'twitter',
  GITHUB: 'github',
};

// ---------- API error codes (returned by api.js) ----------
export const ERROR_CODES = {
  NO_TOKEN: 'no_token',
  INVALID_TOKEN: 'invalid_token',
};

// ---------- User-facing error messages ----------
export const ERRORS = {
  INVALID_TOKEN: 'Invalid token. Check Settings > Clipper in Postino.',
  NO_TOKEN: 'No token configured. Pair this extension with Postino first.',
  SAVE_FAILED: 'Failed to save. Please try again.',
};
