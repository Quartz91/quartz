/* =========================================================
   Quartz 主页入口
   只做模块装配与初始化，具体功能拆在 js/modules/ 中。
   ========================================================= */
import { initTheme } from './js/modules/theme.js';
import { initSiteHeader } from './js/modules/site-header.js';
import { initViewRouter } from './js/modules/view-router.js';
import { initTyping } from './js/modules/typing.js';
import { initSkillBars } from './js/modules/skill-bars.js';
import { initSakura } from './js/modules/sakura.js';
import { initMarkdownLab } from './js/modules/markdown-lab.js';
import { initCodeEditor } from './js/modules/code-editor.js';
import { initAiChat } from './js/modules/ai-chat.js';
import { initPageDownload } from './js/modules/page-download.js';

const MODULES = [
  ['主题切换', initTheme],
  ['吸顶导航', initSiteHeader],
  ['视图路由', initViewRouter],
  ['打字机', initTyping],
  ['技能条', initSkillBars],
  ['樱花装饰', initSakura],
  ['Markdown 实验室', initMarkdownLab],
  ['代码编辑器', initCodeEditor],
  ['AI 对话入口', initAiChat],
  ['HTML 下载', initPageDownload]
];

function boot() {
  for (const [name, initialize] of MODULES) {
    try {
      initialize();
    } catch (error) {
      // 单个模块出问题时，其余模块仍然可以工作。
      console.error(`[Quartz] ${name} 初始化失败`, error);
    }
  }

  document.dispatchEvent(new CustomEvent('quartz:ready'));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
