/**
 * Messaging helpers for content scripts → background
 */

import { MESSAGE_ACTIONS } from '../../shared/constants.js';
import { showToast } from './toast.js';

const MAX_RETRIES = 3;
const BASE_DELAY = 500;

/**
 * Send message to background with retry + exponential backoff
 * (service worker may be waking up)
 */
function isContextInvalidated(err) {
  // chrome.runtime is undefined after reload → TypeError on access.
  // Otherwise runtime throws with "Extension context invalidated" string.
  if (!chrome.runtime?.id) return true;
  const msg = err?.message || '';
  return msg.includes('Extension context invalidated') || msg.includes('context invalidated');
}

export async function sendMessage(action, payload) {
  let delay = BASE_DELAY;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    // Fail fast if extension was reloaded — retrying won't help.
    if (!chrome.runtime?.id) {
      showToast('Reload this page to reconnect Postino', 'error');
      return { ok: false, error: 'context_invalidated' };
    }
    try {
      return await chrome.runtime.sendMessage({ action, payload });
    } catch (err) {
      if (isContextInvalidated(err)) {
        showToast('Reload this page to reconnect Postino', 'error');
        return { ok: false, error: 'context_invalidated' };
      }
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, delay));
        delay *= 1.5;
      } else {
        console.warn('[Postino] Message failed after retries:', err.message);
        return { ok: false, error: err.message };
      }
    }
  }
}

/**
 * Handle ingest result — show toast and throw on error
 * (throwing triggers the button-factory error state)
 */
export function handleSaveResult(result) {
  if (result?.ok) {
    showToast('Saved to Postino!');
  } else {
    const msg = result?.error || 'Failed to save';
    // context_invalidated already shown a dedicated toast in sendMessage
    if (msg !== 'context_invalidated') showToast(msg, 'error');
    throw new Error(msg);
  }
}

/**
 * Listen for toast messages from background script
 */
export function listenForToasts() {
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === MESSAGE_ACTIONS.SHOW_TOAST) {
      showToast(msg.payload.message, msg.payload.type);
    }
  });
}
