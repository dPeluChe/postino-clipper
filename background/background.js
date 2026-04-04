/**
 * Postino Clipper — Background Service Worker
 *
 * Responsibilities:
 * - Context menu management (right-click → Save to Postino)
 * - Message routing between popup/content scripts and the API
 * - Badge counter for session saves
 * - All fetch() calls to localhost happen here (bypasses CORS)
 */

import { MESSAGE_ACTIONS, MENU_IDS, ERRORS, ERROR_CODES, SOURCES, EXTRACTION } from '../shared/constants.js';
import { checkHealth, ingest } from '../shared/api.js';
import { getToken, incrementSessionCount, getSessionCount, resetSessionCount, addClipToHistory, getTodayClipHistory, clearClipHistory } from '../shared/storage.js';

// ────────────────────────────────────────��─────
// Badge color (set once at startup)
// ──────────────────────────────────────────────

chrome.action.setBadgeBackgroundColor({ color: '#0ea5e9' });

// Restore badge count on startup
getSessionCount().then(updateBadgeText);

// ──────────────────────────────────────────────
// Context Menus
// ──────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_IDS.SAVE_PAGE,
    title: 'Save page to Postino',
    contexts: ['page'],
  });

  chrome.contextMenus.create({
    id: MENU_IDS.SAVE_SELECTION,
    title: 'Save selection to Postino',
    contexts: ['selection'],
  });

  chrome.contextMenus.create({
    id: MENU_IDS.SAVE_LINK,
    title: 'Save link to Postino',
    contexts: ['link'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const token = await getToken();
  if (!token) {
    notify(tab.id, ERRORS.NO_TOKEN, 'error');
    return;
  }

  let payload;

  switch (info.menuItemId) {
    case MENU_IDS.SAVE_PAGE: {
      const extracted = await extractContent(tab.id);
      payload = {
        url: tab.url,
        title: extracted?.title || tab.title,
        content: extracted?.content || null,
        metadata: {
          source: SOURCES.WEB,
          byline: extracted?.byline || null,
          site_name: extracted?.siteName || null,
          excerpt: extracted?.excerpt || null,
        },
      };
      break;
    }

    case MENU_IDS.SAVE_SELECTION:
      payload = {
        url: tab.url,
        title: tab.title,
        selection: info.selectionText,
        metadata: { source: SOURCES.WEB },
      };
      break;

    case MENU_IDS.SAVE_LINK:
      payload = {
        url: info.linkUrl,
        title: info.linkUrl,
        metadata: { source: SOURCES.WEB, origin_page: tab.url },
      };
      break;
  }

  if (payload) {
    const result = await handleSaveClip(payload);
    notifyIngestResult(result, tab.id);
  }
});

// ──────────────────────────────────────────────
// Message Handler
// ──────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;

  handleMessage(message)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: err.message }));

  return true;
});

async function handleMessage(message) {
  const { action, payload } = message;

  switch (action) {
    case MESSAGE_ACTIONS.CHECK_HEALTH:
      return checkHealth();

    case MESSAGE_ACTIONS.SAVE_CLIP:
      return handleSaveClip(payload);

    case MESSAGE_ACTIONS.SAVE_PAGE_WITH_CONTENT:
      return handleSavePageWithContent(payload);

    case MESSAGE_ACTIONS.GET_SESSION_COUNT:
      return { ok: true, count: await getSessionCount() };

    case MESSAGE_ACTIONS.RESET_SESSION_COUNT:
      await resetSessionCount();
      await updateBadgeText(0);
      return { ok: true };

    case MESSAGE_ACTIONS.GET_CLIP_HISTORY:
      return { ok: true, history: await getTodayClipHistory() };

    case MESSAGE_ACTIONS.CLEAR_CLIP_HISTORY:
      await Promise.all([clearClipHistory(), resetSessionCount()]);
      await updateBadgeText(0);
      return { ok: true };

    default:
      return { ok: false, error: `Unknown action: ${action}` };
  }
}

// ──────────────────────────────────────────────
// Ingest
// ──────────────────────────────────────────────

async function handleSaveClip(payload) {
  const result = await ingest(payload);

  if (result.ok) {
    const [count] = await Promise.all([
      incrementSessionCount(),
      addClipToHistory({
        url: payload.url || '',
        title: payload.title || payload.url || 'Untitled',
        source: payload.metadata?.source || SOURCES.WEB,
        selection: payload.selection ? payload.selection.slice(0, 120) : null,
        savedAt: new Date().toISOString(),
      }),
    ]);
    await updateBadgeText(count);
  }

  return result;
}

async function handleSavePageWithContent(payload) {
  const extracted = await extractContent(payload.tabId);
  return handleSaveClip({
    url: payload.url,
    title: extracted?.title || payload.title,
    content: extracted?.content || null,
    metadata: {
      source: SOURCES.WEB,
      byline: extracted?.byline || null,
      site_name: extracted?.siteName || null,
      excerpt: extracted?.excerpt || null,
    },
  });
}

// ──────────────────────────────────────────────
// Content extraction (injected on demand)
// ──────────────────────────────────────────────

async function extractContent(tabId) {
  if (!tabId) return null;

  try {
    // Pass config to the page before running extractor
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (config) => { window.__postinoExtractorConfig = config; },
      args: [EXTRACTION],
    });

    const results = await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/extractor.js'],
    });
    return results?.[0]?.result || null;
  } catch (err) {
    console.warn('[Postino] Extraction failed:', err.message);
    return null;
  }
}

function notifyIngestResult(result, tabId) {
  if (result.ok) {
    notify(tabId, 'Saved to Postino!', 'success');
  } else if (result.error === ERROR_CODES.INVALID_TOKEN) {
    notify(tabId, ERRORS.INVALID_TOKEN, 'error');
  } else if (result.error === ERROR_CODES.NO_TOKEN) {
    notify(tabId, ERRORS.NO_TOKEN, 'error');
  } else {
    notify(tabId, ERRORS.SAVE_FAILED, 'error');
  }
}

// ──────────────────────────────────────────────
// Badge
// ──────────────────────────────────────────────

async function updateBadgeText(count) {
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
}

// ──────────────────────────────────────────────
// Notifications (via content script or injection)
// ──────────────────────────────────────────────

function notify(tabId, message, type = 'success') {
  if (!tabId) return;

  chrome.tabs.sendMessage(tabId, {
    action: MESSAGE_ACTIONS.SHOW_TOAST,
    payload: { message, type },
  }).catch(() => {
    chrome.scripting.executeScript({
      target: { tabId },
      func: showToastInPage,
      args: [message, type],
    }).catch(() => {});
  });
}

/**
 * Injected into pages without a content script.
 * Colors must stay in sync with content.css / popup.css --postino-500.
 */
function showToastInPage(message, type) {
  const existing = document.getElementById('postino-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'postino-toast';
  toast.textContent = message;
  Object.assign(toast.style, {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    padding: '12px 20px',
    borderRadius: '8px',
    fontSize: '14px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: '500',
    color: '#fff',
    background: type === 'error' ? '#ef4444' : '#0ea5e9',
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
    zIndex: '2147483647',
    opacity: '0',
    transform: 'translateY(8px)',
    transition: 'opacity 0.2s, transform 0.2s',
  });

  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 200);
  }, 3000);
}
