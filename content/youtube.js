/**
 * Postino Clipper — YouTube Content Script
 *
 * Injects a "Save to Postino" button in YouTube video pages.
 * Extracts rich metadata: title, channel, description, duration, thumbnail.
 */

import { MESSAGE_ACTIONS, SOURCES } from '../shared/constants.js';
import { sendMessage, handleSaveResult, listenForToasts } from './shared/messaging.js';
import { createSaveButton } from './shared/button-factory.js';

// ──────────────────────────────────────────────
// Selectors (YouTube updates these periodically)
// ──────────────────────────────────────────────

const SELECTORS = {
  actionsBar: [
    '#top-level-buttons-computed',
    'ytd-menu-renderer #top-level-buttons',
  ],
  title: 'h1.ytd-watch-metadata yt-formatted-string, h1.title yt-formatted-string',
  channel: '#channel-name yt-formatted-string a, #owner #channel-name a',
  description: '#description-inner, ytd-text-inline-expander #snippet-text',
  duration: '.ytp-time-duration',
  thumbnail: 'link[rel="image_src"], meta[property="og:image"]',
};

const INJECT_DEBOUNCE = 200;
let injectTimer = null;
let observer = null;
let buttonInjected = false;
let lastUrl = location.href;

// ──────────────────────────────────────────────
// Init
// ──────────────────────────────────────────────

startObserver();
listenForToasts();

if (isVideoPage()) {
  scheduleInject();
}

// ──────────────────────────────────────────────
// Button injection
// ──────────────────────────────────────────────

function isVideoPage() {
  return location.pathname === '/watch';
}

function scheduleInject() {
  if (injectTimer) clearTimeout(injectTimer);
  injectTimer = setTimeout(injectButton, INJECT_DEBOUNCE);
}

function injectButton() {
  if (!isVideoPage() || buttonInjected) return;

  const container = findContainer();
  if (!container) return;

  const btn = createSaveButton({
    label: 'Postino',
    className: 'postino-yt-btn',
    onClick: handleSaveVideo,
  });

  container.appendChild(btn);
  buttonInjected = true;
}

function findContainer() {
  for (const selector of SELECTORS.actionsBar) {
    const el = document.querySelector(selector);
    if (el) return el;
  }
  return null;
}

// ──────────────────────────────────────────────
// Metadata extraction
// ──────────────────────────────────────────────

function extractVideoData() {
  const title = document.querySelector(SELECTORS.title)?.textContent?.trim() || document.title;

  const channelEl = document.querySelector(SELECTORS.channel);
  const channel = channelEl?.textContent?.trim() || null;
  const channelUrl = channelEl?.href || null;

  const description = document.querySelector(SELECTORS.description)?.textContent?.trim() || null;
  const duration = document.querySelector(SELECTORS.duration)?.textContent?.trim() || null;

  const thumbnailEl = document.querySelector(SELECTORS.thumbnail);
  const thumbnail = thumbnailEl?.getAttribute('href') || thumbnailEl?.getAttribute('content') || null;

  const videoId = new URLSearchParams(location.search).get('v');

  return {
    title,
    metadata: {
      source: SOURCES.YOUTUBE,
      video_id: videoId,
      channel,
      channel_url: channelUrl,
      description: description?.slice(0, 500),
      duration,
      thumbnail,
    },
  };
}

// ──────────────────────────────────────────────
// Save handler
// ──────────────────────────────────────────────

async function handleSaveVideo() {
  const { title, metadata } = extractVideoData();

  const result = await sendMessage(MESSAGE_ACTIONS.SAVE_CLIP, {
    url: location.href,
    title,
    metadata,
  });

  handleSaveResult(result);
}

// ──────────────────────────────────────────────
// Single observer for DOM changes + SPA navigation
// ──────────────────────────────────────────────

function startObserver() {
  if (observer) observer.disconnect();

  observer = new MutationObserver(() => {
    // Detect SPA navigation
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      buttonInjected = false;
      document.querySelectorAll('[data-postino-injected]').forEach((el) => el.remove());
    }

    if (isVideoPage() && !buttonInjected) {
      scheduleInject();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}
