/**
 * Shared constants for Postino Clipper extension
 */

// ---------- Storage keys ----------
export const STORAGE_KEYS = {
  TOKEN: 'postino_token',
  PORT: 'postino_port',
  SESSION_COUNT: 'postino_session_count',
  CLIP_HISTORY: 'postino_clip_history',
};

// ---------- Message actions ----------
export const MESSAGE_ACTIONS = {
  CHECK_HEALTH: 'checkHealth',
  SAVE_CLIP: 'saveClip',
  SAVE_PAGE_WITH_CONTENT: 'savePageWithContent',
  SHOW_TOAST: 'showToast',

  // Badge & history
  GET_SESSION_COUNT: 'getSessionCount',
  RESET_SESSION_COUNT: 'resetSessionCount',
  GET_CLIP_HISTORY: 'getClipHistory',
  CLEAR_CLIP_HISTORY: 'clearClipHistory',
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
  },
  HEADERS: {
    TOKEN: 'X-Postino-Token',
  },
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
