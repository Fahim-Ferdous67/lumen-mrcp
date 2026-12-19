import { useEffect, useState } from 'react';
import { Icon } from './components/Icon';
import { bankLoaded, questions } from './lib/bank';
import { dueQueue } from './lib/session';
import { updateSettings, useStore } from './lib/store';
import { Home } from './pages/Home';
import { Practice } from './pages/Practice';
import { SessionPage } from './pages/Session';
import { Results } from './pages/Results';
import { Progress } from './pages/Progress';
import { Library } from './pages/Library';
import { QuestionPage } from './pages/QuestionPage';
import { SettingsPage } from './pages/Settings';

function useRoute() {
  const read = () => (location.hash.replace(/^#/, '') || '/').split('?')[0];
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

const NAV = [
  { href: '#/', label: 'Today', icon: 'home', match: (r: string) => r === '/' },
  { href: '#/practice', label: 'Practice', icon: 'practice', match: (r: string) => r.startsWith('/practice') },
  { href: '#/progress', label: 'Progress', icon: 'chart', match: (r: string) => r.startsWith('/progress') || r.startsWith('/results') },
  { href: '#/library', label: 'Library', icon: 'library', match: (r: string) => r.startsWith('/library') || r.startsWith('/q/') },
  { href: '#/settings', label: 'Settings', icon: 'settings', match: (r: string) => r.startsWith('/settings') },
];

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  const size = useStore((s) => s.settings.textSize);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = theme === 'dark' || (theme === 'system' && mq.matches) ? 'dark' : 'light';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.size = String(size);
  }, [size]);
}

export function App() {
  useTheme();
  const route = useRoute();
  const active = useStore((s) => s.active);
  const state = useStore((s) => s);
  const due = dueQueue(state).length;
  const isDark = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';

  if (!bankLoaded)
    return (
      <div className="empty-app">
        <h1>Question bank not found</h1>
        <p>Run <code>npm run data</code> inside the app folder to build <code>data/bank.js</code>, then reload.</p>
      </div>
    );

  if (route === '/session' && active) return <SessionPage />;

  let page: JSX.Element;
  if (route === '/' || route === '/session') page = <Home />;
  else if (route.startsWith('/practice')) page = <Practice />;
  else if (route.startsWith('/results/')) page = <Results id={route.split('/')[2]} />;
  else if (route.startsWith('/progress')) page = <Progress />;
  else if (route.startsWith('/library')) page = <Library />;
  else if (route.startsWith('/q/')) page = <QuestionPage id={route.split('/')[2]} />;
  else if (route.startsWith('/settings')) page = <SettingsPage />;
  else page = <Home />;

  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href="#/">
          <span className="brand-mark" aria-hidden="true" />
          <span>
            <strong>Lumen</strong>
            <small>MRCP Part 1</small>
          </span>
        </a>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={n.match(route) ? 'active' : ''} aria-current={n.match(route) ? 'page' : undefined}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
              {n.label === 'Today' && due > 0 && <em className="badge" title="Due for review">{due}</em>}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          {active && (
            <a className="resume" href="#/session">
              <Icon name="play" size={14} />
              <span>Resume session</span>
            </a>
          )}
          <button
            type="button"
            className="btn ghost theme-toggle"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            aria-label="Toggle dark mode"
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={16} />
            <span>{isDark ? 'Light' : 'Dark'} mode</span>
          </button>
          <p className="muted tiny">{questions.length.toLocaleString()} questions</p>
        </div>
      </aside>
      <main className="main">{page}</main>
    </div>
  );
}
