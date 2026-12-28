/* =========================================================
   Toast 提示
   只通过 textContent 写入消息，避免提示内容被当作 HTML 执行。
   ========================================================= */
let region = null;

function getRegion() {
  if (region && region.isConnected) return region;

  region = document.getElementById('toastRegion');
  if (region) return region;

  region = document.createElement('div');
  region.id = 'toastRegion';
  region.className = 'toast-region';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  document.body.appendChild(region);
  return region;
}

export function showToast(message, tone = 'success', duration = 2600) {
  const container = getRegion();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.dataset.tone = tone;
  toast.textContent = message;

  while (container.children.length >= 3) {
    container.firstElementChild?.remove();
  }

  container.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, duration);
}
