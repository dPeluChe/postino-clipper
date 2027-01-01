/**
 * Postino Clipper — Content Extractor
 *
 * Injected on-demand via chrome.scripting.executeScript.
 * Uses Readability to extract article content, then converts to clean markdown.
 *
 * Leaves { title, content, byline, siteName, excerpt } in window.__postinoExtracted:
 * the bundle wraps this file in a function, so executeScript cannot see a return value.
 */

import { Readability } from '@mozilla/readability';

// Config injected by background before this script runs
const CONFIG = window.__postinoExtractorConfig || {};
const MAX_CONTENT_LENGTH = CONFIG.MAX_CONTENT_LENGTH || 50000;
const MIN_IMAGE_SIZE = CONFIG.MIN_IMAGE_SIZE || 100;

window.__postinoExtracted = (function extractPageContent() {
  try {
    // Clone document so Readability doesn't mutate the live page
    const doc = document.cloneNode(true);
    const reader = new Readability(doc);
    const article = reader.parse();

    if (!article || !article.content) {
      return { title: document.title, content: null };
    }

    const markdown = htmlToCleanMarkdown(article.content);

    return {
      title: article.title || document.title,
      content: markdown,
      byline: article.byline || null,
      siteName: article.siteName || null,
      excerpt: article.excerpt || null,
    };
  } catch (err) {
    return { title: document.title, content: null, error: err.message };
  }
})();

// ──────────────────────────────────────────────
// HTML → Clean Markdown
// ──────────────────────────────────────────────

function htmlToCleanMarkdown(html) {
  const container = document.createElement('div');
  container.innerHTML = html;

  // Remove unwanted elements before processing
  stripElements(container, 'script, style, iframe, form, input, textarea, select, button, nav, svg, canvas, video, audio, object, embed, noscript');

  const lines = [];
  walkNodes(container, lines);

  let md = lines.join('\n');

  // Clean up excessive whitespace
  md = md.replace(/\n{3,}/g, '\n\n');  // max 2 consecutive newlines
  md = md.replace(/[ \t]+$/gm, '');     // trailing whitespace per line
  md = md.trim();

  // Enforce size limit
  if (md.length > MAX_CONTENT_LENGTH) {
    md = md.slice(0, MAX_CONTENT_LENGTH) + '\n\n[Content truncated]';
  }

  return md || null;
}

function stripElements(container, selector) {
  container.querySelectorAll(selector).forEach((el) => el.remove());
}

// ──────────────────────────────────────────────
// Recursive DOM walker
// ──────────────────────────────────────────────

function walkNodes(node, lines) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent.replace(/\s+/g, ' ');
      if (text.trim()) lines.push(text);
      continue;
    }

    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const tag = child.tagName.toLowerCase();

    // Skip hidden elements
    if (child.hidden || child.getAttribute('aria-hidden') === 'true') continue;

    switch (tag) {
      case 'h1': lines.push('\n# ' + getTextContent(child)); break;
      case 'h2': lines.push('\n## ' + getTextContent(child)); break;
      case 'h3': lines.push('\n### ' + getTextContent(child)); break;
      case 'h4': lines.push('\n#### ' + getTextContent(child)); break;
      case 'h5': lines.push('\n##### ' + getTextContent(child)); break;
      case 'h6': lines.push('\n###### ' + getTextContent(child)); break;

      case 'p':
        lines.push('\n' + getInlineMarkdown(child) + '\n');
        break;

      case 'br':
        lines.push('\n');
        break;

      case 'hr':
        lines.push('\n---\n');
        break;

      case 'blockquote':
        lines.push('');
        const quoteLines = [];
        walkNodes(child, quoteLines);
        for (const ql of quoteLines) {
          if (ql.trim()) lines.push('> ' + ql.trim());
        }
        lines.push('');
        break;

      case 'pre': {
        const code = child.querySelector('code');
        const text = (code || child).textContent.trim();
        if (text) {
          lines.push('\n```');
          lines.push(text);
          lines.push('```\n');
        }
        break;
      }

      case 'code':
        // Inline code (not inside pre) handled by getInlineMarkdown
        if (child.parentElement?.tagName.toLowerCase() !== 'pre') {
          lines.push('`' + child.textContent.trim() + '`');
        }
        break;

      case 'ul':
      case 'ol':
        lines.push('');
        processListItems(child, lines, tag === 'ol', 0);
        lines.push('');
        break;

      case 'img':
        processImage(child, lines);
        break;

      case 'a':
        // Standalone links (not inline in text)
        lines.push(processLink(child));
        break;

      case 'figure': {
        const img = child.querySelector('img');
        if (img) processImage(img, lines);
        const cap = child.querySelector('figcaption');
        if (cap) lines.push('*' + getTextContent(cap) + '*');
        walkNodes(child, lines);
        break;
      }

      case 'table':
        processTable(child, lines);
        break;

      // Semantic containers — just recurse
      case 'div':
      case 'section':
      case 'article':
      case 'main':
      case 'aside':
      case 'header':
      case 'footer':
      case 'span':
      case 'li':
        walkNodes(child, lines);
        break;

      default:
        walkNodes(child, lines);
        break;
    }
  }
}

// ──────────────────────────────────────────────
// Inline markdown (bold, italic, links, code)
// ──────────────────────────────────────────────

function getInlineMarkdown(node) {
  let result = '';

  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      result += child.textContent.replace(/\s+/g, ' ');
      continue;
    }

    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const tag = child.tagName.toLowerCase();
    const inner = getInlineMarkdown(child);

    switch (tag) {
      case 'strong':
      case 'b':
        result += inner.trim() ? `**${inner.trim()}**` : '';
        break;
      case 'em':
      case 'i':
        result += inner.trim() ? `*${inner.trim()}*` : '';
        break;
      case 'code':
        result += inner.trim() ? `\`${inner.trim()}\`` : '';
        break;
      case 'a':
        result += processLink(child);
        break;
      case 'br':
        result += '\n';
        break;
      case 'img':
        result += processImageInline(child);
        break;
      default:
        result += inner;
        break;
    }
  }

  return result;
}

function getTextContent(node) {
  return node.textContent.replace(/\s+/g, ' ').trim();
}

// ──────────────────────────────────────────────
// Links — only informative ones
// ──────────────────────────────────────────────

function processLink(el) {
  const href = el.getAttribute('href') || '';
  const text = getTextContent(el);

  if (!text || !href) return text || '';

  // Skip non-informative links
  if (isJunkLink(href)) return text;

  // Clean the URL
  const cleanUrl = cleanLink(href);

  // If text === URL, just show the URL
  if (text === cleanUrl || text === href) return cleanUrl;

  return `[${text}](${cleanUrl})`;
}

function isJunkLink(href) {
  if (!href) return true;
  if (href.startsWith('#')) return true;
  if (href.startsWith('javascript:')) return true;
  if (href.startsWith('mailto:')) return false; // keep emails
  if (href.startsWith('data:')) return true;

  // Tracking / ad links
  const junkPatterns = [
    /doubleclick\.net/,
    /googlesyndication/,
    /googleadservices/,
    /facebook\.com\/tr/,
    /t\.co\/\w+$/,        // Twitter shortened tracking
    /bit\.ly/,
    /utm_/,
  ];

  return junkPatterns.some((p) => p.test(href));
}

function cleanLink(href) {
  try {
    const url = new URL(href, location.origin);

    // Remove common tracking params
    const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'fbclid', 'gclid', 'mc_cid', 'mc_eid'];
    for (const param of trackingParams) {
      url.searchParams.delete(param);
    }

    return url.toString();
  } catch {
    return href;
  }
}

// ──────────────────────────────────────────────
// Images — only content images
// ──────────────────────────────────────────────

function processImage(el, lines) {
  const md = processImageInline(el);
  if (md) lines.push('\n' + md + '\n');
}

function processImageInline(el) {
  const src = el.getAttribute('src') || el.getAttribute('data-src') || '';
  const alt = el.getAttribute('alt') || '';

  if (!src || isJunkImage(el, src)) return alt || '';

  const cleanSrc = cleanLink(src);
  return alt ? `![${alt}](${cleanSrc})` : `![image](${cleanSrc})`;
}

function isJunkImage(el, src) {
  // Base64 data URIs (inline images, usually icons/trackers)
  if (src.startsWith('data:')) return true;

  // Tracking pixels and tiny images
  const width = el.getAttribute('width');
  const height = el.getAttribute('height');
  if ((width && parseInt(width, 10) < MIN_IMAGE_SIZE) || (height && parseInt(height, 10) < MIN_IMAGE_SIZE)) return true;

  // Common tracker/icon patterns
  const junkPatterns = [
    /1x1/,
    /pixel/,
    /tracker/,
    /beacon/,
    /spacer/,
    /blank\.(gif|png)/,
    /\.svg$/,            // usually icons, not content images
    /gravatar\.com/,     // avatar, not content
    /favicon/,
  ];

  return junkPatterns.some((p) => p.test(src));
}

// ──────────────────────────────────────────────
// Lists
// ──────────────────────────────────────────────

function processListItems(listEl, lines, ordered, depth) {
  const indent = '  '.repeat(depth);
  let counter = 1;

  for (const child of listEl.children) {
    if (child.tagName.toLowerCase() !== 'li') continue;

    const prefix = ordered ? `${indent}${counter}. ` : `${indent}- `;
    const text = getInlineMarkdown(child).trim();

    if (text) lines.push(prefix + text);

    // Nested lists
    const nested = child.querySelector('ul, ol');
    if (nested) {
      processListItems(nested, lines, nested.tagName.toLowerCase() === 'ol', depth + 1);
    }

    counter++;
  }
}

// ──────────────────────────────────────────────
// Tables
// ──────────────────────────────────────────────

function processTable(tableEl, lines) {
  const rows = tableEl.querySelectorAll('tr');
  if (rows.length === 0) return;

  lines.push('');

  let isHeader = true;
  for (const row of rows) {
    const cells = Array.from(row.querySelectorAll('th, td')).map((c) => getTextContent(c));
    if (cells.length === 0) continue;

    lines.push('| ' + cells.join(' | ') + ' |');

    // Add separator after first row (header)
    if (isHeader) {
      lines.push('| ' + cells.map(() => '---').join(' | ') + ' |');
      isHeader = false;
    }
  }

  lines.push('');
}
