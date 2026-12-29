import { forwardRef } from 'react';
import { HOME_ROUTE, getModule } from '../data/modules.js';
import { AboutPanel } from './panels/AboutPanel.jsx';
import { SkillsPanel } from './panels/SkillsPanel.jsx';
import { WorksPanel } from './panels/WorksPanel.jsx';
import { MarkdownPanel } from './panels/MarkdownPanel.jsx';
import { CodePanel } from './panels/CodePanel.jsx';
import { AiPanel } from './panels/AiPanel.jsx';
import { ContactPanel } from './panels/ContactPanel.jsx';

export const ModuleView = forwardRef(function ModuleView({ active, route, onNavigate }, ref) {
  const activeModule = route === HOME_ROUTE ? null : getModule(route);

  return (
    <div
      className={`module-view${active ? ' is-active' : ''}`}
      id="moduleView"
      tabIndex="-1"
      ref={ref}
    >
      <div className="module-view-top">
        <a
          className="back-home"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate(HOME_ROUTE);
          }}
        >
          <span aria-hidden="true">←</span>
          <span>返回首页</span>
        </a>
        <span className="module-view-name" id="moduleViewName">
          {activeModule?.title ?? ''}
        </span>
      </div>

      <div className="module-stage" id="moduleStage">
        <AboutPanel active={route === 'about'} />
        <SkillsPanel active={route === 'skills'} />
        <WorksPanel active={route === 'works'} />
        <MarkdownPanel active={route === 'markdown'} onNavigate={onNavigate} />
        <CodePanel active={route === 'code'} />
        <AiPanel active={route === 'ai'} onNavigate={onNavigate} />
        <ContactPanel active={route === 'contact'} />
      </div>
    </div>
  );
});
