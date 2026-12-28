/* =========================================================
   本地存储的安全封装
   localStorage 可能被隐私模式、浏览器策略或配额异常阻断，
   这里统一降级为默认值，避免整个页面初始化失败。
   ========================================================= */
export function readStorage(key, fallback = null) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, String(value));
    return true;
  } catch (error) {
    return false;
  }
}
