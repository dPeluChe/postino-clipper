/**
 * Postino Clipper — Notification helpers
 * Toast messages (via content script or injection) and badge updates.
 */

import { MESSAGE_ACTIONS } from '../shared/constants.js';

// ──────────────────────────────────────────────
// Badge
// ──────────────────────────────────────────────

export async function updateBadgeText(count) {
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
}

// ──────────────────────────────────────────────
// Toast notifications
// ──────────────────────────────────────────────

export function notify(tabId, message, type = 'success') {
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
    background: type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#0ea5e9',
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
