/**
 * Creates Postino "Save" buttons for injection into pages
 */

// White icon for colored backgrounds (YouTube, generic)
const POSTINO_SVG_WHITE = `<svg class="postino-icon" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <path d="M20 35 L50 55 L80 35 L80 70 L20 70 Z" fill="white" opacity="0.9"/>
  <path d="M20 35 L50 55 L80 35" fill="none" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// currentColor icon for transparent backgrounds (Twitter — adapts to dark/light)
const POSTINO_SVG_ADAPTIVE = `<svg class="postino-icon" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <path d="M20 35 L50 55 L80 35 L80 70 L20 70 Z" fill="currentColor"/>
  <path d="M20 35 L50 55 L80 35" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/**
 * Create a Postino save button
 * @param {object} opts
 * @param {string} [opts.label]   — Button text (default: "Postino")
 * @param {string} [opts.className] — Extra CSS class
 * @param {function} opts.onClick — Async click handler, receives the button element
 */
/**
 * @param {object} opts
 * @param {string} [opts.label]     — Button text (default: "Postino")
 * @param {string} [opts.className] — Extra CSS class
 * @param {boolean} [opts.adaptive] — Use currentColor SVG (for transparent bg, dark/light mode)
 * @param {function} opts.onClick   — Async click handler
 */
export function createSaveButton({ label = 'Postino', className = '', adaptive = false, onClick }) {
  const btn = document.createElement('button');
  btn.className = `postino-save-btn ${className}`.trim();
  btn.innerHTML = adaptive ? POSTINO_SVG_ADAPTIVE : POSTINO_SVG_WHITE;
  const labelSpan = document.createElement('span');
  labelSpan.textContent = label;
  btn.appendChild(labelSpan);
  btn.dataset.postinoInjected = 'true';

  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (btn.classList.contains('postino-save-btn--saving')) return;

    btn.classList.add('postino-save-btn--saving');
    const originalLabel = btn.querySelector('span').textContent;
    btn.querySelector('span').textContent = 'Saving...';

    try {
      await onClick(btn);
      btn.classList.add('postino-save-btn--done');
      btn.querySelector('span').textContent = 'Saved!';
      setTimeout(() => {
        btn.classList.remove('postino-save-btn--done');
        btn.querySelector('span').textContent = originalLabel;
      }, 2000);
    } catch {
      btn.querySelector('span').textContent = 'Error';
      setTimeout(() => {
        btn.querySelector('span').textContent = originalLabel;
      }, 2000);
    } finally {
      btn.classList.remove('postino-save-btn--saving');
    }
  });

  return btn;
}
