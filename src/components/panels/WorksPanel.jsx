import { useToast } from '../../context/ToastContext.jsx';
import { downloadCurrentPage } from '../../lib/pageDownload.js';

export function WorksPanel({ active }) {
  const notify = useToast();

  function handleDownload() {
    downloadCurrentPage();
    notify('已下载当前页面 HTML 快照');
  }

  return (
    <section
      id="works"
      className={`module-panel${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="works-title"
    >
      <h2 className="section-title" id="works-title">作品集</h2>
      <div className="works">
        <article className="work-card">
          <h3>🌸 樱花主题博客</h3>
          <p>一个以樱花为视觉主题的个人博客模板，支持深色模式与响应式布局。</p>
        </article>
        <article className="work-card">
          <h3>🎮 MC 数据包生成器</h3>
          <p>用于快速生成 Minecraft 数据包的网页工具，支持可视化配置。</p>
        </article>
        <article className="work-card">
          <h3>✨ html下载功能</h3>
          <p>一键下载当前页面为 html 文件</p>
          <button id="downloadHtml" className="card-btn" type="button" onClick={handleDownload}>
            下载本页HTML
          </button>
        </article>
      </div>
    </section>
  );
}
