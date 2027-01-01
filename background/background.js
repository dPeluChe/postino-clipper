/**
 * Postino Clipper — Background Service Worker
 *
 * Entry point: context menus, message routing, orchestration.
 * Heavy lifting delegated to queue.js and notifications.js.
 */

import { MESSAGE_ACTIONS, MENU_IDS, ERRORS, ERROR_CODES, SOURCES, CLIP_STATUS, EXTRACTION } from '../shared/constants.js';
import { checkHealth } from '../shared/api.js';
import { getToken, incrementSessionCount, getSessionCount, resetSessionCount, getDisplayHistory, migrateClipHistory } from '../shared/storage.js';
import { enqueueClip, flushQueue, retryClip, deleteClip, scheduleRetryAlarm, handleAlarm } from './queue.js';
import { notify, updateBadgeText } from './notifications.js';

// ──────────────────────────────────────────────
// Startup
// ──────────────────────────────────────────────

chrome.action.setBadgeBackgroundColor({ color: '#0ea5e9' });
getSessionCount().then(updateBadgeText);
migrateClipHistory().then(scheduleRetryAlarm);

// ──────────────────────────────────────────────
// Alarms
// ──────────────────────────────────────────────

chrome.alarms.onAlarm.addListener(handleAlarm);

// ──────────────────────────────────────────────
// Context Menus
// ──────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU_IDS.SAVE_PAGE, title: 'Save page to Postino', contexts: ['page'] });
  chrome.contextMenus.create({ id: MENU_IDS.SAVE_SELECTION, title: 'Save selection to Postino', contexts: ['selection'] });
  chrome.contextMenus.create({ id: MENU_IDS.SAVE_LINK, title: 'Save link to Postino', contexts: ['link'] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const token = await getToken();
  if (!token) { notify(tab.id, ERRORS.NO_TOKEN, 'error'); return; }

  let payload;

  switch (info.menuItemId) {
    case MENU_IDS.SAVE_PAGE: {
      const extracted = await extractContent(tab.id);
      payload = {
        url: tab.url,
        title: extracted?.title || tab.title,
        content: extracted?.content || null,
        metadata: { source: SOURCES.WEB, byline: extracted?.byline || null, site_name: extracted?.siteName || null, excerpt: extracted?.excerpt || null },
      };
      break;
    }
    case MENU_IDS.SAVE_SELECTION:
      payload = { url: tab.url, title: tab.title, selection: info.selectionText, metadata: { source: SOURCES.WEB } };
      break;
    case MENU_IDS.SAVE_LINK:
      payload = { url: info.linkUrl, title: info.linkUrl, metadata: { source: SOURCES.WEB, origin_page: tab.url } };
      break;
  }

  if (payload) {
    const result = await saveClip(payload);
    notifyResult(result, tab.id);
  }
});

// ──────────────────────────────────────────────
// Message Handler
// ──────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;
  handleMessage(message).then(sendResponse).catch((err) => sendResponse({ ok: false, error: err.message }));
  return true;
});

async function handleMessage({ action, payload }) {
  switch (action) {
    case MESSAGE_ACTIONS.CHECK_HEALTH:
      return checkHealth();
    case MESSAGE_ACTIONS.SAVE_CLIP:
      return saveClip(payload);
    case MESSAGE_ACTIONS.SAVE_PAGE_WITH_CONTENT:
      return savePageWithContent(payload);
    case MESSAGE_ACTIONS.GET_SESSION_COUNT:
      return { ok: true, count: await getSessionCount() };
    case MESSAGE_ACTIONS.RESET_SESSION_COUNT:
      await resetSessionCount();
      await updateBadgeText(0);
      return { ok: true };
    case MESSAGE_ACTIONS.GET_CLIP_HISTORY:
      return { ok: true, history: await getDisplayHistory() };
    case MESSAGE_ACTIONS.FLUSH_QUEUE:
      await flushQueue();
      return { ok: true };
    case MESSAGE_ACTIONS.RETRY_CLIP:
      await retryClip(payload.id);
      await flushQueue();
      return { ok: true };
    case MESSAGE_ACTIONS.DELETE_CLIP:
      await deleteClip(payload.id);
      return { ok: true };
    default:
      return { ok: false, error: `Unknown action: ${action}` };
  }
}

// ──────────────────────────────────────────────
// Save flows
// ──────────────────────────────────────────────

async function saveClip(payload) {
  const entry = await enqueueClip(payload);
  if (!entry) return { ok: false, error: 'Queue full' };

  await flushQueue();

  // Check if it was sent
  const history = await getDisplayHistory();
  const updated = history.find((e) => e.id === entry.id);

  if (updated?.status === CLIP_STATUS.SENT) {
    const count = await incrementSessionCount();
    await updateBadgeText(count);
    return { ok: true };
  }

  // Still queued — will retry later
  return { ok: true, queued: true };
}

async function savePageWithContent(payload) {
  const extracted = await extractContent(payload.tabId);
  return saveClip({
    url: payload.url,
    title: extracted?.title || payload.title,
    content: extracted?.content || null,
    metadata: { source: SOURCES.WEB, byline: extracted?.byline || null, site_name: extracted?.siteName || null, excerpt: extracted?.excerpt || null },
  });
}

// ──────────────────────────────────────────────
// Content extraction (injected on demand)
// ──────────────────────────────────────────────

async function extractContent(tabId) {
  if (!tabId) return null;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, func: (c) => { window.__postinoExtractorConfig = c; }, args: [EXTRACTION] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content/extractor.js'] });
    const results = await chrome.scripting.executeScript({ target: { tabId }, func: () => window.__postinoExtracted });
    return results?.[0]?.result || null;
  } catch (err) {
    console.warn('[Postino] Extraction failed:', err.message);
    return null;
  }
}

// ──────────────────────────────────────────────
// Result notifications
// ──────────────────────────────────────────────

function notifyResult(result, tabId) {
  if (result.ok && result.queued) {
    notify(tabId, 'Saved offline — will sync when Postino is back.', 'warning');
  } else if (result.ok) {
    notify(tabId, 'Saved to Postino!', 'success');
  } else if (result.error === ERROR_CODES.INVALID_TOKEN) {
    notify(tabId, ERRORS.INVALID_TOKEN, 'error');
  } else if (result.error === ERROR_CODES.NO_TOKEN) {
    notify(tabId, ERRORS.NO_TOKEN, 'error');
  } else {
    notify(tabId, ERRORS.SAVE_FAILED, 'error');
  }
}
