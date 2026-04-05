/**
 * Postino Clipper — Popup UI
 *
 * Views:
 *   1. Offline  — No token AND Postino not running
 *   2. Pairing  — Postino running but no token
 *   3. Connected — Has token (works online AND offline via queue)
 */

import { MESSAGE_ACTIONS, ERROR_CODES, CLIP_STATUS } from '../shared/constants.js';
import { getToken, saveToken, clearToken, getPort, savePort } from '../shared/storage.js';

// ──────────────────────────────────────────────
// DOM refs
// ──────────────────────────────────────────────

const $ = (sel) => document.querySelector(sel);

const el = {
  statusDot: $('#status-dot'),
  viewPairing: $('#view-pairing'),
  viewConnected: $('#view-connected'),
  viewOffline: $('#view-offline'),
  offlineBanner: $('#offline-banner'),
  tokenInput: $('#token-input'),
  btnToggleToken: $('#btn-toggle-token'),
  btnPair: $('#btn-pair'),
  pairingError: $('#pairing-error'),
  btnSavePage: $('#btn-save-page'),
  saveFeedback: $('#save-feedback'),
  sessionCount: $('#session-count'),
  clipHistory: $('#clip-history'),
  portInput: $('#port-input'),
  btnDisconnect: $('#btn-disconnect'),
  btnRetry: $('#btn-retry'),
};

// ──────────────────────────────────────────────
// State
// ──────────────────────────────────────────────

let isOnline = false;

// ──────────────────────────────────────────────
// Lifecycle
// ──────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', init);

async function init() {
  bindEvents();
  el.portInput.value = await getPort();
  await checkConnectionAndRoute();
}

function bindEvents() {
  el.btnPair.addEventListener('click', handlePair);
  el.btnSavePage.addEventListener('click', handleSavePage);
  el.btnDisconnect.addEventListener('click', handleDisconnect);
  el.btnRetry.addEventListener('click', checkConnectionAndRoute);
  el.btnToggleToken.addEventListener('click', toggleTokenVisibility);
  el.tokenInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handlePair(); });
  el.portInput.addEventListener('change', async () => {
    await savePort(el.portInput.value);
    await checkConnectionAndRoute();
  });
}

// ──────────────────────────────────────────────
// Routing
// ──────────────────────────────────────────────

async function checkConnectionAndRoute() {
  const health = await sendMessage(MESSAGE_ACTIONS.CHECK_HEALTH);
  isOnline = health?.ok === true;
  updateStatusDot();

  if (isOnline && health.port && health.port !== Number(el.portInput.value)) {
    el.portInput.value = health.port;
    await savePort(health.port);
  }

  const token = await getToken();

  if (!token && !isOnline) {
    showView('offline');
    return;
  }
  if (!token) {
    showView('pairing');
    return;
  }

  // Has token — show connected (queue works offline)
  el.offlineBanner.hidden = isOnline;

  if (isOnline) {
    sendMessage(MESSAGE_ACTIONS.FLUSH_QUEUE); // fire & forget
  }

  await Promise.all([loadSessionCount(), loadClipHistory()]);
  showView('connected');
}

function showView(name) {
  el.viewPairing.hidden = name !== 'pairing';
  el.viewConnected.hidden = name !== 'connected';
  el.viewOffline.hidden = name !== 'offline';
  if (name === 'pairing') setTimeout(() => el.tokenInput.focus(), 50);
}

function updateStatusDot() {
  el.statusDot.className = isOnline ? 'status-dot status-dot--online' : 'status-dot status-dot--offline';
  el.statusDot.title = isOnline ? 'Connected' : 'Disconnected';
}

// ──────────────────────────────────────────────
// Pairing
// ──────────────────────────────────────────────

async function handlePair() {
  const token = el.tokenInput.value.trim();
  if (!token) { showPairingError('Please paste your token.'); return; }

  el.btnPair.disabled = true;
  el.btnPair.textContent = 'Connecting...';
  await saveToken(token);

  const health = await sendMessage(MESSAGE_ACTIONS.CHECK_HEALTH);
  if (health?.ok) {
    el.pairingError.hidden = true;
    await Promise.all([loadSessionCount(), loadClipHistory()]);
    showView('connected');
  } else {
    await clearToken();
    showPairingError('Could not verify connection. Is Postino running?');
  }

  el.btnPair.disabled = false;
  el.btnPair.textContent = 'Connect';
}

function showPairingError(msg) {
  el.pairingError.textContent = msg;
  el.pairingError.hidden = false;
}

function toggleTokenVisibility() {
  el.tokenInput.type = el.tokenInput.type === 'password' ? 'text' : 'password';
}

// ──────────────────────────────────────────────
// Save page
// ──────────────────────────────────────────────

async function handleSavePage() {
  el.btnSavePage.disabled = true;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) { showFeedback('No active tab found.', 'error'); el.btnSavePage.disabled = false; return; }

  const result = await sendMessage(MESSAGE_ACTIONS.SAVE_PAGE_WITH_CONTENT, { url: tab.url, title: tab.title, tabId: tab.id });

  if (result?.ok && result.queued) {
    showFeedback('Saved offline — will sync later.', 'warning');
  } else if (result?.ok) {
    showFeedback('Saved to Postino!', 'success');
  } else if (result?.error === ERROR_CODES.NO_TOKEN) {
    showFeedback('No token. Reconnect to Postino.', 'error');
  } else if (result?.error === ERROR_CODES.INVALID_TOKEN) {
    showFeedback('Invalid token. Check Postino settings.', 'error');
  } else {
    showFeedback('Failed to save. Try again.', 'error');
  }

  await Promise.all([loadSessionCount(), loadClipHistory()]);
  el.btnSavePage.disabled = false;
}

function showFeedback(msg, type) {
  el.saveFeedback.textContent = msg;
  el.saveFeedback.className = `feedback feedback--${type}`;
  el.saveFeedback.hidden = false;
  setTimeout(() => { el.saveFeedback.hidden = true; }, 3000);
}

// ──────────────────────────────────────────────
// Session count
// ──────────────────────────────────────────────

async function loadSessionCount() {
  const res = await sendMessage(MESSAGE_ACTIONS.GET_SESSION_COUNT);
  el.sessionCount.textContent = res?.count ?? 0;
}

// ──────────────────────────────────────────────
// Clip history (unified queue view)
// ──────────────────────────────────────────────

const SOURCE_ICONS = {
  web:     { emoji: '🌐', cssClass: 'clip-source-badge--web' },
  youtube: { emoji: '▶', cssClass: 'clip-source-badge--youtube' },
  twitter: { emoji: '𝕏', cssClass: 'clip-source-badge--twitter' },
  github:  { emoji: '⌂', cssClass: 'clip-source-badge--github' },
};

async function loadClipHistory() {
  const res = await sendMessage(MESSAGE_ACTIONS.GET_CLIP_HISTORY);
  const clips = res?.history || [];

  if (clips.length === 0) {
    el.clipHistory.innerHTML = '<p class="clip-list-empty">No clips yet today. Right-click on any page or use the button above.</p>';
    return;
  }

  el.clipHistory.innerHTML = '';

  for (const clip of clips) {
    const item = document.createElement('a');
    item.className = `clip-item${clip.status === CLIP_STATUS.FAILED ? ' clip-item--failed' : ''}`;
    item.href = clip.url;
    item.target = '_blank';
    item.rel = 'noopener';

    const src = SOURCE_ICONS[clip.source] || SOURCE_ICONS.web;
    const time = formatTime(clip.createdAt || clip.savedAt);
    const hostname = getHostname(clip.url);
    const statusDot = `<span class="clip-status-dot clip-status-dot--${clip.status}" title="${clip.status}"></span>`;

    let selectionHtml = '';
    if (clip.selection) {
      selectionHtml = `<span class="clip-selection">"${escapeHtml(clip.selection)}"</span>`;
    }

    let retryHtml = '';
    if (clip.status === CLIP_STATUS.FAILED) {
      retryHtml = `<button class="btn-retry-clip" data-clip-id="${clip.id}" title="Retry sending">Retry</button>`;
    }

    item.innerHTML = `
      ${statusDot}
      <span class="clip-source-badge ${src.cssClass}">${src.emoji}</span>
      <span class="clip-body">
        <span class="clip-title">${escapeHtml(clip.title || 'Untitled')}</span>
        <span class="clip-url">${escapeHtml(hostname)}</span>
        ${selectionHtml}
      </span>
      <span class="clip-time">${escapeHtml(time)}</span>
      ${retryHtml}
    `;

    // Handle retry click without navigating
    const retryBtn = item.querySelector('.btn-retry-clip');
    if (retryBtn) {
      retryBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        retryBtn.textContent = '...';
        retryBtn.disabled = true;
        await sendMessage(MESSAGE_ACTIONS.RETRY_CLIP, { id: clip.id });
        await Promise.all([loadSessionCount(), loadClipHistory()]);
      });
    }

    el.clipHistory.appendChild(item);
  }
}

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

function formatTime(isoString) {
  try { return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  catch { return ''; }
}

function getHostname(url) {
  try { return new URL(url).hostname.replace('www.', ''); }
  catch { return url; }
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ──────────────────────────────────────────────
// Disconnect
// ──────────────────────────────────────────────

async function handleDisconnect() {
  await clearToken();
  await sendMessage(MESSAGE_ACTIONS.RESET_SESSION_COUNT);
  showView('pairing');
}

// ──────────────────────────────────────────────
// Messaging
// ──────────────────────────────────────────────

function sendMessage(action, payload) {
  return chrome.runtime.sendMessage({ action, payload }).catch(() => null);
}
