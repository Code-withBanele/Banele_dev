import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import HomePage from './components/HomePage';
import ProjectsPage from './components/ProjectsPage';
import ContactPage from './components/ContactPage';
import Navigation from './components/Navigation';
import GalaxyBackground from './components/Galaxy.tsx';
import { TerminalOverlay } from './components/Terminal';
import { SectionPage, EntryPage, ProjectDetailPage, NotFoundPage } from './components/ContentPages';
import { usePath, navigate } from '../lib/router';
import { getSection, entries, entryRoute } from '../data/entries';
import { projects } from '../data/projects';

function resolvePage(path: string) {
  if (path === '/' || path === '/terminal') return <HomePage />;
  if (path === '/projects') return <ProjectsPage />;
  if (path === '/contact') return <ContactPage />;

  const project = path.match(/^\/projects\/([^/]+)$/);
  if (project && projects.some((p) => p.slug === project[1])) return <ProjectDetailPage slug={project[1]} />;

  const section = getSection(path.slice(1));
  if (section) return <SectionPage path={section.path} />;

  const entry = entries.find((e) => entryRoute(e) === path);
  if (entry) return <EntryPage entry={entry} />;

  return <NotFoundPage path={path} />;
}

export default function App() {
  const path = usePath();
  const terminalOpen = path === '/terminal';
  // The full-screen terminal sits on top of the homepage, so they share a key.
  const pageKey = terminalOpen ? '/' : path;

  // ` opens the full-screen terminal from anywhere (when not typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === '`' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        navigate('/terminal');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const closeTerminal = () => {
    // Go back if we came from inside the site, otherwise land on home.
    if (window.history.state?.fromSite) window.history.back();
    else navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--void)] overflow-x-hidden text-[var(--offwhite)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:bg-[var(--brand)] focus:text-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <GalaxyBackground />
      <div className="site-grain" aria-hidden="true" />

      <div className="relative z-10">
        <Navigation path={pageKey} />

        <div id="main">
          <AnimatePresence mode="wait">
            <motion.div
              key={pageKey}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.28 }}
            >
              {resolvePage(path)}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {terminalOpen && <TerminalOverlay onClose={closeTerminal} />}
    </div>
  );
}
