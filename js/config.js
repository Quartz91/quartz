/* =========================================================
   前端运行时配置
   - 默认请求同源 /api/*
   - 如果页面静态托管在 GitHub Pages，而 API 部署在别处，
     可把 index.html 里的 quartz-api-base meta 改成 API 地址。
   ========================================================= */
const apiBaseMeta = document.querySelector('meta[name="quartz-api-base"]');
const configuredBase = (apiBaseMeta?.content || window.QUARTZ_API_BASE || '').trim();

export const API_BASE = configuredBase.replace(/\/+$/, '');

export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}
