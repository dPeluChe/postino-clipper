/**
 * Toast notification for content scripts
 */

let activeToast = null;
let hideTimer = null;

export function showToast(message, type = 'success') {
  if (activeToast) {
    activeToast.remove();
    clearTimeout(hideTimer);
  }

  const toast = document.createElement('div');
  toast.className = `postino-toast ${type === 'error' ? 'postino-toast--error' : ''}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('postino-toast--visible');
  });

  activeToast = toast;

  hideTimer = setTimeout(() => {
    toast.classList.remove('postino-toast--visible');
    setTimeout(() => toast.remove(), 200);
    activeToast = null;
  }, 3000);
}
