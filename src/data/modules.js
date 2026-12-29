/* =========================================================
   首页卡片与模块元数据
   - 导航、路由标题、首页卡片都从这里取数据
   ========================================================= */
export const HOME_ROUTE = 'home';
export const BASE_TITLE = 'Quartz · 个人主页';

export const MODULES = [
  {
    id: 'about',
    navLabel: '关于',
    title: '关于我',
    inNav: true,
    card: {
      eyebrow: 'PROFILE',
      description: '先生不知何许人也，已不知其姓名',
      tags: ['星夜', '樱花', '代码'],
      wide: true,
      visual: 'avatar'
    }
  },
  {
    id: 'skills',
    navLabel: '技能',
    title: '技能树',
    inNav: true,
    card: {
      eyebrow: 'SKILLS',
      description: 'HTML / CSS、JavaScript、UI 设计与 Minecraft 红石。',
      tags: ['90%', '82%', '75%', '68%']
    }
  },
  {
    id: 'works',
    navLabel: '作品',
    title: '作品集',
    inNav: true,
    card: {
      eyebrow: 'WORKS',
      description: '樱花主题博客、MC 数据包生成器与 HTML 下载功能。',
      tags: ['Website', 'Tool', 'Export']
    }
  },
  {
    id: 'markdown',
    navLabel: 'Markdown',
    title: 'Markdown 实验室',
    inNav: true,
    card: {
      eyebrow: 'MARKDOWN',
      description: '实时预览、表格、任务清单、安全渲染与代码块高亮。',
      tags: ['实时预览', '安全渲染', '代码块']
    }
  },
  {
    id: 'code',
    navLabel: '代码',
    title: '代码编辑器',
    inNav: true,
    card: {
      eyebrow: 'EDITOR',
      description: '原生语法高亮，支持 HTML、CSS、JavaScript 与 JSON。',
      tags: ['HTML', 'CSS', 'JS', 'JSON']
    }
  },
  {
    id: 'ai',
    navLabel: 'AI',
    title: 'AI 对话',
    inNav: false,
    card: {
      eyebrow: 'AI · DEEPSEEK API',
      description: '通过你自己的 DeepSeek API 对话。服务端代理，按 IP 限制每分钟请求、每日请求与每日 token 额度。',
      tags: ['API 代理', 'IP 限流', 'Markdown 回复'],
      wide: true,
      visual: 'chat'
    }
  },
  {
    id: 'contact',
    navLabel: '联系',
    title: '找到我',
    inNav: true,
    card: {
      eyebrow: 'CONTACT',
      description: '邮箱、GitHub、Twitter 与 Bilibili。',
      tags: ['邮箱', 'GitHub', 'Bilibili']
    }
  }
];

export const MODULE_IDS = new Set(MODULES.map((module) => module.id));
export const MODULE_MAP = new Map(MODULES.map((module) => [module.id, module]));

export function isValidRoute(route) {
  return route === HOME_ROUTE || MODULE_IDS.has(route);
}

export function getModule(route) {
  return MODULE_MAP.get(route) ?? null;
}
