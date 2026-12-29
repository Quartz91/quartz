import { getModule } from './data/modules.js';
import { HomeView } from './components/HomeView.jsx';
import { ModuleView } from './components/ModuleView.jsx';
import { Sakura } from './components/Sakura.jsx';
import { SiteHeader } from './components/SiteHeader.jsx';
import { useTheme } from './hooks/useTheme.js';
import { useViewRouter } from './hooks/useViewRouter.js';

export function App() {
  const { toggleTheme, themeLabel } = useTheme();
  const { route, navigate, homeRef, moduleRef } = useViewRouter();
  const activeModule = route === 'home' ? null : getModule(route);

  return (
    <>
      <a className="skip-link" href="#main">跳到主要内容</a>
      <div className="stars" aria-hidden="true" />

      <SiteHeader
        route={route}
        onNavigate={navigate}
        themeLabel={themeLabel}
        onToggleTheme={toggleTheme}
      />

      <main className="container" id="main">
        <div className="sr-only" id="moduleStatus" role="status" aria-live="polite">
          {activeModule ? `已打开${activeModule.title}` : ''}
        </div>

        <HomeView
          ref={homeRef}
          active={route === 'home'}
          onNavigate={navigate}
        />
        <ModuleView
          ref={moduleRef}
          active={route !== 'home'}
          route={route}
          onNavigate={navigate}
        />

        <footer>© 2025 星野 · Made with 💜</footer>
      </main>

      <Sakura />
    </>
  );
}
