import { forwardRef } from 'react';
import { MODULES } from '../data/modules.js';
import { RouteLink } from './RouteLink.jsx';
import { TypingText } from './TypingText.jsx';
import avatarUrl from '../../head.jpg';

function ModuleCard({ module, onNavigate }) {
  const { card } = module;
  const cardClass = [
    'module-card',
    card.wide ? 'is-wide' : '',
    card.visual === 'chat' ? 'is-chat' : ''
  ].filter(Boolean).join(' ');

  return (
    <RouteLink
      className={cardClass}
      route={module.id}
      onNavigate={onNavigate}
      data-module={module.id}
    >
      <div className="module-card-head">
        <span className="module-card-eyebrow">{card.eyebrow}</span>
        <span className="module-card-arrow" aria-hidden="true">↗</span>
      </div>

      <div className="module-card-copy">
        <h3>{module.title}</h3>
        <p>{card.description}</p>
      </div>

      <div className="module-card-tags">
        {card.tags.map((tag) => <span key={tag}>{tag}</span>)}
      </div>

      {card.visual === 'avatar' && (
        <div className="module-card-visual module-card-visual-avatar" aria-hidden="true">
          <img className="avatar-image" src={avatarUrl} alt="" />
        </div>
      )}

      {card.visual === 'chat' && (
        <div className="module-card-visual module-card-visual-chat" aria-hidden="true">
          <span className="mini-bubble is-user">帮我写一个函数</span>
          <span className="mini-bubble is-ai">好的，这是示例…</span>
        </div>
      )}
    </RouteLink>
  );
}

export const HomeView = forwardRef(function HomeView({ active, onNavigate }, ref) {
  return (
    <div
      className={`home-view${active ? ' is-active' : ''}`}
      id="homeView"
      tabIndex="-1"
      ref={ref}
    >
      <header className="hero">
        <div className="avatar-wrap">
          <div className="avatar-ring" aria-hidden="true" />
          <div className="avatar">
            <img className="avatar-image" src={avatarUrl} alt="Quartz 的头像" />
          </div>
        </div>

        <div className="hero-info">
          <h1>Quartz</h1>
          <TypingText />
          <div className="tags">
            <span className="tag">前端开发</span>
            <span className="tag">创意编程</span>
            <span className="tag">Minecraft</span>
            <span className="tag">UI 设计</span>
          </div>

          <div className="hero-actions">
            <RouteLink
              className="hero-btn primary"
              route="ai"
              onNavigate={onNavigate}
              data-module="ai"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
              </svg>
              <span>和 AI 对话</span>
            </RouteLink>
            <RouteLink
              className="hero-btn secondary"
              route="code"
              onNavigate={onNavigate}
              data-module="code"
            >
              <span>打开代码编辑器</span>
              <span aria-hidden="true">↗</span>
            </RouteLink>
          </div>
        </div>
      </header>

      <section className="home-modules" id="homeModules" aria-labelledby="home-modules-title">
        <div className="home-modules-head">
          <span className="eyebrow">MODULES</span>
          <h2 className="home-modules-title" id="home-modules-title">选择一个模块开始</h2>
          <p className="home-modules-subtitle">
            每个模块都保留了原来的星夜与樱花风格。点击卡片，它会以动画展开。
          </p>
        </div>

        <div className="module-grid">
          {MODULES.map((module) => (
            <ModuleCard key={module.id} module={module} onNavigate={onNavigate} />
          ))}
        </div>
      </section>
    </div>
  );
});
