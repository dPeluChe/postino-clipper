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
export async function sendMessage(action, payload) {
  let delay = BASE_DELAY;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await chrome.runtime.sendMessage({ action, payload });
    } catch (err) {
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
    showToast(msg, 'error');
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
