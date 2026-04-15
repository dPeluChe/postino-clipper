/**
 * Chrome storage helpers — wraps chrome.storage.local
 * Token is NEVER synced (security: stays on this device only)
 */

import { STORAGE_KEYS, API, QUEUE, CLIP_STATUS, SOURCES } from './constants.js';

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

// ---------- Clip queue (the queue IS the history) ----------

async function readQueue() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.CLIP_QUEUE);
  return data[STORAGE_KEYS.CLIP_QUEUE] || [];
}

async function writeQueue(queue) {
  await chrome.storage.local.set({ [STORAGE_KEYS.CLIP_QUEUE]: queue });
}

/**
 * Add a clip to the queue with status 'queued'.
 * Stores full payload for offline retry. Returns the new entry.
 */
export async function addToQueue(payload) {
  const queue = await readQueue();

  if (queue.length >= QUEUE.MAX_SIZE) {
    // Drop oldest sent items to make room
    const sentIdx = queue.findLastIndex((e) => e.status === CLIP_STATUS.SENT);
    if (sentIdx !== -1) {
      queue.splice(sentIdx, 1);
    } else {
      return null; // queue full, all pending — reject
    }
  }

  const entry = {
    id: crypto.randomUUID(),
    payload,
    status: CLIP_STATUS.QUEUED,
    error: null,
    createdAt: new Date().toISOString(),
    sentAt: null,
    attempts: 0,
    // Denormalized for popup display
    url: payload.url || '',
    title: payload.title || payload.url || 'Untitled',
    source: payload.metadata?.source || SOURCES.WEB,
    selection: payload.selection ? payload.selection.slice(0, 120) : null,
  };

  queue.unshift(entry);
  await writeQueue(queue);
  return entry;
}

/**
 * Get all entries with a specific status
 */
export async function getQueueByStatus(status) {
  const queue = await readQueue();
  return queue.filter((e) => e.status === status);
}

/**
 * Update a single queue entry by id
 */
export async function updateQueueEntry(id, updates) {
  const queue = await readQueue();
  const idx = queue.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  Object.assign(queue[idx], updates);
  await writeQueue(queue);
  return queue[idx];
}

/**
 * Get today's entries for popup display (all statuses), newest first.
 */
export async function getDisplayHistory() {
  const queue = await readQueue();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayISO = todayStart.toISOString();

  return queue.filter((e) => e.createdAt >= todayISO);
}

/**
 * Remove a single queue entry by id
 */
export async function removeFromQueue(id) {
  const queue = await readQueue();
  const filtered = queue.filter((e) => e.id !== id);
  if (filtered.length === queue.length) return false; // not found
  await writeQueue(filtered);
  return true;
}

/**
 * Check if there are any queued items pending send
 */
export async function hasQueuedItems() {
  const queue = await readQueue();
  return queue.some((e) => e.status === CLIP_STATUS.QUEUED);
}

/**
 * One-time migration: convert old CLIP_HISTORY to new CLIP_QUEUE format
 */
export async function migrateClipHistory() {
  const data = await chrome.storage.local.get([STORAGE_KEYS.CLIP_HISTORY, STORAGE_KEYS.CLIP_QUEUE]);
  const oldHistory = data[STORAGE_KEYS.CLIP_HISTORY];

  if (!oldHistory || oldHistory.length === 0) return;

  // Don't overwrite if queue already has data
  const existingQueue = data[STORAGE_KEYS.CLIP_QUEUE] || [];
  if (existingQueue.length > 0) {
    await chrome.storage.local.remove(STORAGE_KEYS.CLIP_HISTORY);
    return;
  }

  const migrated = oldHistory.map((entry) => ({
    id: crypto.randomUUID(),
    payload: null, // old entries didn't store payloads
    status: CLIP_STATUS.SENT,
    error: null,
    createdAt: entry.savedAt,
    sentAt: entry.savedAt,
    attempts: 0,
    url: entry.url,
    title: entry.title,
    source: entry.source,
    selection: entry.selection || null,
  }));

  await chrome.storage.local.set({
    [STORAGE_KEYS.CLIP_QUEUE]: migrated,
  });
  await chrome.storage.local.remove(STORAGE_KEYS.CLIP_HISTORY);
}
