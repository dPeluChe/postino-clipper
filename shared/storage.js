/**
 * Chrome storage helpers — wraps chrome.storage.local
 * Token is NEVER synced (security: stays on this device only)
 */

import { STORAGE_KEYS, API } from './constants.js';

// ---------- Token ----------

export async function getToken() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.TOKEN);
  return data[STORAGE_KEYS.TOKEN] || null;
}

export async function saveToken(token) {
  await chrome.storage.local.set({ [STORAGE_KEYS.TOKEN]: token });
}

export async function clearToken() {
  await chrome.storage.local.remove(STORAGE_KEYS.TOKEN);
}

// ---------- Port ----------

export async function getPort() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.PORT);
  return data[STORAGE_KEYS.PORT] || API.DEFAULT_PORT;
}

export async function savePort(port) {
  await chrome.storage.local.set({ [STORAGE_KEYS.PORT]: Number(port) });
}

// ---------- Session counter (badge) ----------

export async function getSessionCount() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.SESSION_COUNT);
  return data[STORAGE_KEYS.SESSION_COUNT] || 0;
}

export async function incrementSessionCount() {
  const count = await getSessionCount();
  const next = count + 1;
  await chrome.storage.local.set({ [STORAGE_KEYS.SESSION_COUNT]: next });
  return next;
}

export async function resetSessionCount() {
  await chrome.storage.local.set({ [STORAGE_KEYS.SESSION_COUNT]: 0 });
}

// ---------- Clip history ----------

const MAX_HISTORY = 50;

/**
 * Add a clip entry to today's history
 * @param {{ url: string, title: string, source: string, selection?: string, savedAt: string }} entry
 */
export async function addClipToHistory(entry) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.CLIP_HISTORY);
  const history = data[STORAGE_KEYS.CLIP_HISTORY] || [];

  history.unshift(entry); // newest first

  // Keep only last N entries
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;

  await chrome.storage.local.set({ [STORAGE_KEYS.CLIP_HISTORY]: history });
}

/**
 * Get today's clip history (filters out older entries)
 */
export async function getTodayClipHistory() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.CLIP_HISTORY);
  const history = data[STORAGE_KEYS.CLIP_HISTORY] || [];

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayISO = todayStart.toISOString();

  return history.filter((entry) => entry.savedAt >= todayISO);
}

export async function clearClipHistory() {
  await chrome.storage.local.remove(STORAGE_KEYS.CLIP_HISTORY);
}
