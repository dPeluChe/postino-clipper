/**
 * Postino Clipper — Offline Queue
 *
 * Clips are always enqueued first, then flushed to Postino.
 * If Postino is offline, clips stay queued and retry via chrome.alarms.
 * All state lives in chrome.storage.local (survives service worker unload).
 */

import { QUEUE, CLIP_STATUS } from '../shared/constants.js';
import { checkHealth, ingest, deleteResource } from '../shared/api.js';
import { addToQueue, getQueueByStatus, updateQueueEntry, removeFromQueue, hasQueuedItems } from '../shared/storage.js';

const FLUSH_LOCK_KEY = 'postino_flush_lock';
const FLUSH_LOCK_TTL = 30000; // 30s stale lock timeout

// ──────────────────────────────────────────────
// Enqueue
// ──────────────────────────────────────────────

/**
 * Add a clip to the queue. Returns the entry (status: 'queued').
 * Returns null if queue is full.
 */
export async function enqueueClip(payload) {
  const entry = await addToQueue(payload);
  if (entry) await scheduleRetryAlarm();
  return entry;
}

// ──────────────────────────────────────────────
// Flush (send queued items to Postino)
// ──────────────────────────────────────────────

/**
 * Try to send all queued clips to Postino.
 * Uses a storage-based lock to prevent concurrent flushes.
 */
export async function flushQueue() {
  if (!(await acquireLock())) return;

  try {
    const queued = await getQueueByStatus(CLIP_STATUS.QUEUED);
    if (queued.length === 0) return;

    // Check if Postino is reachable before trying each clip
    const health = await checkHealth();
    if (!health.ok) return;

    for (const entry of queued) {
      if (!entry.payload) {
        // Migrated entry without payload — mark as failed
        await updateQueueEntry(entry.id, {
          status: CLIP_STATUS.FAILED,
          error: 'No payload (migrated entry)',
        });
        continue;
      }

      const result = await ingest(entry.payload);

      if (result.ok) {
        await updateQueueEntry(entry.id, {
          status: CLIP_STATUS.SENT,
          sentAt: new Date().toISOString(),
          payload: null, // free storage space
          resource_id: result.resource_id || null,
        });
      } else if (result.error === 'invalid_token') {
        await updateQueueEntry(entry.id, {
          status: CLIP_STATUS.FAILED,
          error: result.error,
        });
      } else {
        // Network/server error — increment attempts
        const attempts = entry.attempts + 1;
        await updateQueueEntry(entry.id, {
          attempts,
          status: attempts >= QUEUE.MAX_ATTEMPTS ? CLIP_STATUS.FAILED : CLIP_STATUS.QUEUED,
          error: attempts >= QUEUE.MAX_ATTEMPTS ? result.error : null,
        });
      }
    }
  } finally {
    await releaseLock();
    await scheduleRetryAlarm();
  }
}

/**
 * Delete a clip: remove from server (if sent + has resource_id) and always remove locally.
 * Server delete failure (404, network) is non-fatal — local removal always succeeds.
 */
export async function deleteClip(id) {
  // Find entry across all statuses (need resource_id for server delete)
  const allStatuses = [CLIP_STATUS.SENT, CLIP_STATUS.QUEUED, CLIP_STATUS.FAILED];
  let entry = null;
  for (const status of allStatuses) {
    const found = (await getQueueByStatus(status)).find((e) => e.id === id);
    if (found) { entry = found; break; }
  }

  // Try server delete only for sent clips with a known resource_id — best-effort
  if (entry?.status === CLIP_STATUS.SENT && entry.resource_id) {
    await deleteResource(entry.resource_id);
  }

  return removeFromQueue(id);
}

/**
 * Reset a failed clip back to queued for retry
 */
export async function retryClip(id) {
  await updateQueueEntry(id, {
    status: CLIP_STATUS.QUEUED,
    error: null,
    attempts: 0,
  });
  await scheduleRetryAlarm();
}

// ──────────────────────────────────────────────
// Alarm-based retry
// ──────────────────────────────────────────────

export async function scheduleRetryAlarm() {
  const hasItems = await hasQueuedItems();

  if (hasItems) {
    chrome.alarms.create(QUEUE.ALARM_NAME, {
      periodInMinutes: QUEUE.ALARM_INTERVAL_MINUTES,
    });
  } else {
    chrome.alarms.clear(QUEUE.ALARM_NAME);
  }
}

export async function handleAlarm(alarm) {
  if (alarm.name === QUEUE.ALARM_NAME) {
    await flushQueue();
  }
}

// ──────────────────────────────────────────────
// Flush lock (prevents concurrent flushes)
// ──────────────────────────────────────────────

async function acquireLock() {
  const data = await chrome.storage.local.get(FLUSH_LOCK_KEY);
  const lock = data[FLUSH_LOCK_KEY];

  // Stale lock — ignore
  if (lock && Date.now() - lock < FLUSH_LOCK_TTL) return false;

  await chrome.storage.local.set({ [FLUSH_LOCK_KEY]: Date.now() });
  return true;
}

async function releaseLock() {
  await chrome.storage.local.remove(FLUSH_LOCK_KEY);
}
