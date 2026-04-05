/**
 * Postino Clipper — GitHub Content Script
 *
 * Injects a "Save to Postino" button on repo pages, issues, PRs, and gists.
 * Extracts: repo name, owner, description, language, stars, topics, README excerpt.
 */

import { MESSAGE_ACTIONS, SOURCES } from '../shared/constants.js';
import { sendMessage, handleSaveResult, listenForToasts } from './shared/messaging.js';
import { createSaveButton } from './shared/button-factory.js';

// ──────────────────────────────────────────────
// Page type detection
// ──────────────────────────────────────────────

function getPageType() {
  const path = location.pathname;
  if (/^\/[^/]+\/[^/]+\/issues\/\d+/.test(path)) return 'issue';
  if (/^\/[^/]+\/[^/]+\/pull\/\d+/.test(path)) return 'pr';
  if (/^\/[^/]+\/[^/]+\/?$/.test(path)) return 'repo';
  if (/^\/[^/]+\/[^/]+\/blob\//.test(path)) return 'file';
  if (/^\/[^/]+\/[^/]+\/tree\//.test(path)) return 'tree';
  if (/^\/[^/]+\/?$/.test(path) && !path.includes('/settings')) return 'profile';
  return null;
}

// ──────────────────────────────────────────────
// Selectors
// ──────────────────────────────────────────────

const SELECTORS = {
  // Repo page action bar (Watch, Fork, Star area)
  repoActions: [
    '.pagehead-actions',                       // classic
    '#repository-details-container ul',        // new UI
    '.d-flex.flex-wrap.flex-items-center.flex-justify-end', // fallback near star
  ],
  // Issue/PR header actions
  issueActions: [
    '.gh-header-actions',
    '.js-issue-header-actions',
  ],
  repoName: '[itemprop="name"] a, .AppHeader-context-item-label, strong[itemprop="name"]',
  repoOwner: '[itemprop="author"] a, .AppHeader-context-item-label',
  repoDescription: 'p.f4.my-3, [itemprop="description"], .f4.my-3.color-fg-muted',
  repoLanguage: '[itemprop="programmingLanguage"]',
  repoStars: '#repo-stars-counter-star, .js-social-count',
  repoTopics: '.topic-tag',
  issueTitle: '.js-issue-title, .gh-header-title .markdown-title',
  issueLabels: '.IssueLabel, .label',
  issueAuthor: '.author',
};

const INJECT_DEBOUNCE = 300;
let injectTimer = null;
let observer = null;
let buttonInjected = false;
let lastUrl = location.href;

// ──────────────────────────────────────────────
// Init
// ──────────────────────────────────────────────

scheduleInject();
startObserver();
listenForToasts();

// ──────────────────────────────────────────────
// Button injection
// ──────────────────────────────────────────────

function scheduleInject() {
  if (injectTimer) clearTimeout(injectTimer);
  injectTimer = setTimeout(injectButton, INJECT_DEBOUNCE);
}

function injectButton() {
  if (buttonInjected) return;

  const pageType = getPageType();
  if (!pageType) return;

  const container = findContainer(pageType);
  if (!container) return;

  const btn = createSaveButton({
    label: 'Postino',
    className: 'postino-gh-btn',
    onClick: () => handleSave(pageType),
  });

  if (pageType === 'issue' || pageType === 'pr') {
    container.prepend(btn);
  } else {
    container.appendChild(btn);
  }

  buttonInjected = true;
}

function findContainer(pageType) {
  const selectors = (pageType === 'issue' || pageType === 'pr')
    ? SELECTORS.issueActions
    : SELECTORS.repoActions;

  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}

// ──────────────────────────────────────────────
// Metadata extraction
// ──────────────────────────────────────────────

function extractRepoData() {
  const parts = location.pathname.split('/').filter(Boolean);
  const owner = parts[0] || null;
  const repo = parts[1] || null;

  const description = document.querySelector(SELECTORS.repoDescription)?.textContent?.trim() || null;
  const language = document.querySelector(SELECTORS.repoLanguage)?.textContent?.trim() || null;
  const stars = document.querySelector(SELECTORS.repoStars)?.textContent?.trim() || null;

  const topics = Array.from(document.querySelectorAll(SELECTORS.repoTopics))
    .map((el) => el.textContent.trim())
    .filter(Boolean);

  return {
    title: `${owner}/${repo}`,
    metadata: {
      source: SOURCES.GITHUB,
      owner,
      repo,
      description,
      language,
      stars,
      topics: topics.length > 0 ? topics : null,
    },
  };
}

function extractIssueData(pageType) {
  const parts = location.pathname.split('/').filter(Boolean);
  const owner = parts[0] || null;
  const repo = parts[1] || null;
  const number = parts[3] || null;

  const issueTitle = document.querySelector(SELECTORS.issueTitle)?.textContent?.trim() || '';
  const author = document.querySelector(SELECTORS.issueAuthor)?.textContent?.trim() || null;

  const labels = Array.from(document.querySelectorAll(SELECTORS.issueLabels))
    .map((el) => el.textContent.trim())
    .filter(Boolean);

  const typeLabel = pageType === 'pr' ? 'PR' : 'Issue';

  return {
    title: `${typeLabel} #${number}: ${issueTitle} — ${owner}/${repo}`,
    metadata: {
      source: SOURCES.GITHUB,
      type: pageType,
      owner,
      repo,
      number,
      author,
      labels: labels.length > 0 ? labels : null,
    },
  };
}

function extractFileData() {
  const parts = location.pathname.split('/').filter(Boolean);
  const owner = parts[0] || null;
  const repo = parts[1] || null;
  const filePath = parts.slice(3).join('/') || null;

  return {
    title: `${filePath} — ${owner}/${repo}`,
    metadata: {
      source: SOURCES.GITHUB,
      type: 'file',
      owner,
      repo,
      file_path: filePath,
    },
  };
}

function extractGenericData() {
  return {
    title: document.title,
    metadata: { source: SOURCES.GITHUB },
  };
}

// ──────────────────────────────────────────────
// Save handler
// ──────────────────────────────────────────────

async function handleSave(pageType) {
  let data;
  switch (pageType) {
    case 'repo':    data = extractRepoData(); break;
    case 'issue':
    case 'pr':      data = extractIssueData(pageType); break;
    case 'file':
    case 'tree':    data = extractFileData(); break;
    default:        data = extractGenericData(); break;
  }

  const result = await sendMessage(MESSAGE_ACTIONS.SAVE_CLIP, {
    url: location.href,
    title: data.title,
    metadata: data.metadata,
  });

  handleSaveResult(result);
}

// ──────────────────────────────────────────────
// Single observer for DOM changes + SPA navigation
// ──────────────────────────────────────────────

function startObserver() {
  if (observer) observer.disconnect();

  observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      buttonInjected = false;
      document.querySelectorAll('[data-postino-injected]').forEach((el) => el.remove());
    }

    if (!buttonInjected && getPageType()) {
      scheduleInject();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}
