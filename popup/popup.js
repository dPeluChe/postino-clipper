/**
 * Postino Clipper — Popup UI
 *
 * Views:
 *   1. Offline   — No token AND Postino not running
 *   2. Pairing   — Postino running but no token
 *   3. Connected — Has token (works online AND offline via queue)
 *
 * Connected tabs:
 *   - Clips    — today's sent clips
 *   - Queue    — queued (pending) + failed clips
 *   - Settings — port, dark mode, disconnect
 */

import { MESSAGE_ACTIONS, ERROR_CODES, CLIP_STATUS } from '../shared/constants.js';
import { getToken, saveToken, clearToken, getPort, savePort } from '../shared/storage.js';

// ──────────────────────────────────────────────
// DOM refs
// ──────────────────────────────────────────────

const $ = (sel) => document.querySelector(sel);

const el = {
  statusDot:      $('#status-dot'),
  viewPairing:    $('#view-pairing'),
  viewConnected:  $('#view-connected'),
  viewOffline:    $('#view-offline'),
  offlineBanner:  $('#offline-banner'),
  tokenInput:     $('#token-input'),
  btnToggleToken: $('#btn-toggle-token'),
  btnPair:        $('#btn-pair'),
  pairingError:   $('#pairing-error'),
  btnSavePage:    $('#btn-save-page'),
  saveFeedback:   $('#save-feedback'),
  sessionCount:   $('#session-count'),
  queueCount:     $('#queue-count'),
  clipHistory:    $('#clip-history'),
  queueList:      $('#queue-list'),
  portInput:      $('#port-input'),
  darkToggle:     $('#dark-mode-toggle'),
  btnDisconnect:  $('#btn-disconnect'),
  btnRetry:       $('#btn-retry'),
};

// ──────────────────────────────────────────────
// State
// ──────────────────────────────────────────────

let isOnline = false;

// ──────────────────────────────────────────────
// Dark mode
// ──────────────────────────────────────────────

const DARK_KEY = 'postino_dark_mode';

function applyTheme(isDark) {
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.classList.toggle('light', !isDark);
  if (el.darkToggle) el.darkToggle.checked = isDark;
}

async function loadTheme() {
  const data = await chrome.storage.local.get(DARK_KEY);
  const stored = data[DARK_KEY];
  if (stored === undefined) {
    // Follow system preference — remove manual overrides so media query applies
    document.documentElement.classList.remove('dark', 'light');
    if (el.darkToggle) {
      el.darkToggle.checked = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
  } else {
    applyTheme(stored);
  }
}

async function handleDarkToggle() {
  const isDark = el.darkToggle.checked;
  await chrome.storage.local.set({ [DARK_KEY]: isDark });
  applyTheme(isDark);
}

// ──────────────────────────────────────────────
// Lifecycle
// ──────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', init);

async function init() {
  await loadTheme();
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
  el.darkToggle.addEventListener('change', handleDarkToggle);

  el.tokenInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handlePair(); });

  el.portInput.addEventListener('change', async () => {
    await savePort(el.portInput.value);
    await checkConnectionAndRoute();
  });

  // Tab navigation
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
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

  if (!token && !isOnline) { showView('offline'); return; }
  if (!token)               { showView('pairing'); return; }

  // Has token — show connected (queue works offline too)
  el.offlineBanner.hidden = isOnline;

  if (isOnline) sendMessage(MESSAGE_ACTIONS.FLUSH_QUEUE); // fire & forget

  await refreshHistory();
  showView('connected');
}

function showView(name) {
  el.viewPairing.hidden   = name !== 'pairing';
  el.viewConnected.hidden = name !== 'connected';
  el.viewOffline.hidden   = name !== 'offline';
  if (name === 'pairing') setTimeout(() => el.tokenInput.focus(), 50);
}

function updateStatusDot() {
  el.statusDot.className = isOnline
    ? 'status-dot status-dot--online'
    : 'status-dot status-dot--offline';
  el.statusDot.title = isOnline ? 'Connected' : 'Disconnected';
}

// ──────────────────────────────────────────────
// Tab switching
// ──────────────────────────────────────────────

function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === name;
    btn.classList.toggle('tab-btn--active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  $('#tab-clips').hidden    = name !== 'clips';
  $('#tab-queue').hidden    = name !== 'queue';
  $('#tab-settings').hidden = name !== 'settings';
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
    await refreshHistory();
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

  const result = await sendMessage(MESSAGE_ACTIONS.SAVE_PAGE_WITH_CONTENT, {
    url: tab.url, title: tab.title, tabId: tab.id,
  });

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

  await refreshHistory();
  el.btnSavePage.disabled = false;
}

function showFeedback(msg, type) {
  el.saveFeedback.textContent = msg;
  el.saveFeedback.className = `feedback feedback--${type}`;
  el.saveFeedback.hidden = false;
  setTimeout(() => { el.saveFeedback.hidden = true; }, 3000);
}

// ──────────────────────────────────────────────
// History — load & split into Clips / Queue tabs
// ──────────────────────────────────────────────

const SOURCE_ICONS = {
  web:     { emoji: '🌐', cssClass: 'clip-source-badge--web' },
  youtube: { emoji: '▶',  cssClass: 'clip-source-badge--youtube' },
  twitter: { emoji: '𝕏',  cssClass: 'clip-source-badge--twitter' },
  github:  { emoji: '⌂',  cssClass: 'clip-source-badge--github' },
};

async function refreshHistory() {
  const [countRes, histRes] = await Promise.all([
    sendMessage(MESSAGE_ACTIONS.GET_SESSION_COUNT),
    sendMessage(MESSAGE_ACTIONS.GET_CLIP_HISTORY),
  ]);

  el.sessionCount.textContent = countRes?.count ?? 0;

  const clips = histRes?.history || [];
  const sent    = clips.filter((c) => c.status === CLIP_STATUS.SENT);
  const pending = clips.filter((c) => c.status !== CLIP_STATUS.SENT);

  // Queue badge
  if (pending.length > 0) {
    el.queueCount.textContent = pending.length;
    el.queueCount.hidden = false;
  } else {
    el.queueCount.hidden = true;
  }

  renderClipList(el.clipHistory, sent, 'No clips sent today. Save a page above or right-click any page.');
  renderClipList(el.queueList, pending, 'Nothing pending — all clips sent.');
}

function renderClipList(container, clips, emptyMsg) {
  if (clips.length === 0) {
    container.innerHTML = `<p class="clip-list-empty">${emptyMsg}</p>`;
    return;
  }

  container.innerHTML = '';

  for (const clip of clips) {
    const item = document.createElement('a');
    item.className = `clip-item${clip.status === CLIP_STATUS.FAILED ? ' clip-item--failed' : ''}`;
    item.href = clip.url;
    item.target = '_blank';
    item.rel = 'noopener';

    const src  = SOURCE_ICONS[clip.source] || SOURCE_ICONS.web;
    const time = formatTime(clip.createdAt || clip.savedAt);
    const host = getHostname(clip.url);
    const statusDot = `<span class="clip-status-dot clip-status-dot--${clip.status}" title="${clip.status}"></span>`;

    let selectionHtml = '';
    if (clip.selection) {
      selectionHtml = `<span class="clip-selection">"${escapeHtml(clip.selection)}"</span>`;
    }

    let retryHtml = '';
    if (clip.status === CLIP_STATUS.FAILED) {
      retryHtml = `<button class="btn-retry-clip" data-clip-id="${clip.id}" title="Retry sending">Retry</button>`;
    }

    const deleteHtml = `<button class="btn-delete-clip" data-clip-id="${clip.id}" title="Delete clip"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h12M6 4V2.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 .5.5V4M5 4l.75 8.5h4.5L11 4"/></svg></button>`;

    item.innerHTML = `
      ${statusDot}
      <span class="clip-source-badge ${src.cssClass}">${src.emoji}</span>
      <span class="clip-body">
        <span class="clip-title">${escapeHtml(clip.title || 'Untitled')}</span>
        <span class="clip-url">${escapeHtml(host)}</span>
        ${selectionHtml}
      </span>
      <span class="clip-time">${escapeHtml(time)}</span>
      ${retryHtml}
      ${deleteHtml}
    `;

    const retryBtn = item.querySelector('.btn-retry-clip');
    if (retryBtn) {
      retryBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        retryBtn.textContent = '...';
        retryBtn.disabled = true;
        await sendMessage(MESSAGE_ACTIONS.RETRY_CLIP, { id: clip.id });
        await refreshHistory();
      });
    }

    const deleteBtn = item.querySelector('.btn-delete-clip');
    deleteBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      deleteBtn.disabled = true;
      item.style.opacity = '0.4';
      await sendMessage(MESSAGE_ACTIONS.DELETE_CLIP, { id: clip.id });
      await refreshHistory();
    });

    container.appendChild(item);
  }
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
// Messaging
// ──────────────────────────────────────────────

function sendMessage(action, payload) {
  return chrome.runtime.sendMessage({ action, payload }).catch(() => null);
}
