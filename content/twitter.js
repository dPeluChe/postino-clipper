/**
 * Postino Clipper — Twitter/X Content Script
 *
 * Injects a "Save to Postino" button on tweets.
 * Extracts: tweet URL, author, text, images, quoted tweets.
 */

import { MESSAGE_ACTIONS, SOURCES } from '../shared/constants.js';
import { sendMessage, handleSaveResult, listenForToasts } from './shared/messaging.js';
import { createSaveButton } from './shared/button-factory.js';

// ──────────────────────────────────────────────
// Selectors
// ──────────────────────────────────────────────

const SELECTORS = {
  tweet: 'article[data-testid="tweet"]',
  actionsBar: '[role="group"]',
  tweetText: '[data-testid="tweetText"]',
  authorName: '[data-testid="User-Name"]',
  tweetImage: '[data-testid="tweetPhoto"] img',
  tweetVideo: '[data-testid="videoPlayer"]',
  permalink: 'time',
};

const INJECT_DEBOUNCE = 300;
let injectTimer = null;
let observer = null;

// ──────────────────────────────────────────────
// Init
// ──────────────────────────────────────────────

scheduleInject();
observeDOM();
listenForToasts();

// ──────────────────────────────────────────────
// Button injection
// ──────────────────────────────────────────────

function scheduleInject() {
  if (injectTimer) clearTimeout(injectTimer);
  injectTimer = setTimeout(injectButtons, INJECT_DEBOUNCE);
}

function injectButtons() {
  const tweets = document.querySelectorAll(SELECTORS.tweet);

  for (const tweet of tweets) {
    if (tweet.querySelector('[data-postino-injected]')) continue;

    const actionsBar = tweet.querySelector(SELECTORS.actionsBar);
    if (!actionsBar) continue;

    const btn = createSaveButton({
      label: '',
      className: 'postino-tw-btn',
      adaptive: true,
      onClick: () => handleSaveTweet(tweet),
    });

    actionsBar.appendChild(btn);
  }
}

// ──────────────────────────────────────────────
// Metadata extraction
// ──────────────────────────────────────────────

function extractTweetData(tweetEl) {
  const textEl = tweetEl.querySelector(SELECTORS.tweetText);
  const tweetText = textEl?.textContent?.trim() || '';

  const userNameEl = tweetEl.querySelector(SELECTORS.authorName);
  let authorName = '';
  let authorHandle = '';

  if (userNameEl) {
    const links = userNameEl.querySelectorAll('a[role="link"]');
    if (links.length > 0) authorName = links[0]?.textContent?.trim() || '';
    if (links.length > 1) authorHandle = links[1]?.textContent?.trim() || '';
  }

  let tweetUrl = location.href;
  const timeEl = tweetEl.querySelector(SELECTORS.permalink);
  if (timeEl) {
    const link = timeEl.closest('a');
    if (link?.href) tweetUrl = link.href;
  }

  const images = Array.from(tweetEl.querySelectorAll(SELECTORS.tweetImage))
    .map((img) => img.src)
    .filter(Boolean);

  const hasVideo = !!tweetEl.querySelector(SELECTORS.tweetVideo);
  const publishedAt = timeEl?.getAttribute('datetime') || null;

  return {
    url: tweetUrl,
    title: `${authorName} ${authorHandle}: ${tweetText.slice(0, 80)}`,
    text: tweetText,
    metadata: {
      source: SOURCES.TWITTER,
      author: authorName,
      author_handle: authorHandle,
      published_at: publishedAt,
      media_urls: images,
      has_video: hasVideo,
      tweet_url: tweetUrl,
    },
  };
}

// ──────────────────────────────────────────────
// Save handler
// ──────────────────────────────────────────────

async function handleSaveTweet(tweetEl) {
  const data = extractTweetData(tweetEl);

  const result = await sendMessage(MESSAGE_ACTIONS.SAVE_CLIP, {
    url: data.url,
    title: data.title,
    content: data.text,
    selection: data.text,
    metadata: data.metadata,
  });

  handleSaveResult(result);
}

// ──────────────────────────────────────────────
// DOM observer
// ──────────────────────────────────────────────

function observeDOM() {
  if (observer) observer.disconnect();

  observer = new MutationObserver(() => {
    scheduleInject();
  });

  observer.observe(document.body, { childList: true, subtree: true });
}
