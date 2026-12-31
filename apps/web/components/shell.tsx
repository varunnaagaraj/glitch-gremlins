'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Map,
  BookOpen,
  ChartNoAxesColumn,
  ArrowUpRight,
  Check,
  Menu,
  X,
  Github,
  HardDrive,
  ChevronRight,
  FlaskConical,
  CircleHelp,
} from 'lucide-react';
import { Gremlin } from './gremlin';
import { useProgress } from '@/lib/progress';

export const chapterNav = [
  ['echo', 'Echo'],
  ['once-only', 'Once Only'],
  ['last-word', 'Last Word'],
  ['leap-of-faith', 'Leap of Faith'],
  ['gossip-tabs', 'Gossip Tabs'],
  ['tunnel-mode', 'Tunnel Mode'],
  ['the-firehose', 'The Firehose'],
  ['all-together-now', 'All Together Now'],
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    closeButtonRef.current?.focus();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
      if (event.key !== 'Tab') return;
      const targets = Array.from(
        sidebarRef.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ?? [],
      ).filter((element) => element.offsetParent !== null);
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    const media = window.matchMedia('(max-width: 720px)');
    const resized = () => {
      if (!media.matches) setMenuOpen(false);
    };
    document.addEventListener('keydown', keydown);
    media.addEventListener('change', resized);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', keydown);
      media.removeEventListener('change', resized);
      menuButtonRef.current?.focus();
    };
  }, [menuOpen]);
  const { data, storageError, exportProgress } = useProgress();
  const complete = Object.values(data.chapters).filter((c) => c.passed).length;
  const activeChapter = chapterNav.find((c) => pathname === `/challenges/${c[0]}`);
  const workbench = Boolean(activeChapter);
  const pageTitle =
    pathname === '/'
      ? 'Challenge map'
      : pathname === '/guide'
        ? 'Field guide'
        : pathname === '/progress'
          ? 'Your progress'
          : pathname === '/about'
            ? 'About the project'
            : (activeChapter?.[1] ?? 'Explore');
  return (
    <div className={`app-shell ${workbench ? 'is-workbench' : ''}`}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      {menuOpen && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        ref={sidebarRef}
        id="site-navigation"
        className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}
        aria-label="Main navigation"
      >
        <Link href="/" className="brand" onClick={() => setMenuOpen(false)}>
          <Gremlin size={42} />
          <span>
            glitch
            <span className="brand-second">
              gremlins<span className="brand-dot">.</span>
            </span>
          </span>
        </Link>
        <button
          ref={closeButtonRef}
          className="mobile-close icon-button"
          onClick={() => {
            setMenuOpen(false);
            menuButtonRef.current?.focus();
          }}
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
        <div className="sidebar-label">THE PLAYGROUND</div>
        <nav className="primary-nav">
          <Link
            href="/"
            className={`nav-item ${pathname === '/' ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <Map size={18} /> Challenge map <span className="nav-count">8</span>
          </Link>
          <Link
            href="/guide"
            className={`nav-item ${pathname === '/guide' ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <BookOpen size={18} /> Field guide
          </Link>
          <Link
            href="/progress"
            className={`nav-item ${pathname === '/progress' ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <ChartNoAxesColumn size={18} /> Your progress
          </Link>
        </nav>
        <div className="sidebar-label chapter-label">
          THE CHAPTERS <span>{complete}/8</span>
        </div>
        <nav className="chapter-nav" aria-label="Chapters">
          {chapterNav.map(([id, title], index) => (
            <Link
              href={`/challenges/${id}`}
              key={id}
              onClick={() => setMenuOpen(false)}
              className={`chapter-nav-item ${activeChapter?.[0] === id ? 'active' : ''} ${data.chapters[id]?.passed ? 'complete' : ''}`}
              aria-current={activeChapter?.[0] === id ? 'page' : undefined}
            >
              <span className="chapter-number">
                {data.chapters[id]?.passed ? (
                  <Check size={12} strokeWidth={2.5} />
                ) : (
                  String(index + 1).padStart(2, '0')
                )}
              </span>
              <span>{title}</span>
              {index === 7 && <span className="boss-dot" aria-label="Final challenge" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link href="/guide#how-it-works" className="sidebar-note">
            <span className="note-icon">
              <FlaskConical size={18} />
            </span>
            <strong>
              A little chaos.
              <br />A lot of learning.
            </strong>
            <span>
              New here? Meet the gremlins <ArrowUpRight size={13} />
            </span>
          </Link>
          <Link href="/about" className="nav-item small">
            <Github size={17} /> Open source, always. <ArrowUpRight size={13} />
          </Link>
          <div className="sidebar-version">
            <span className="status-dot" /> v0.1 · THE FIRST EXPERIMENT
          </div>
        </div>
      </aside>
      <div className="app-main" inert={menuOpen}>
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              ref={menuButtonRef}
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              aria-controls="site-navigation"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={20} />
            </button>
            <Link href="/" className="breadcrumb-root">
              Playground
            </Link>
            <ChevronRight size={13} />
            <span>{pageTitle}</span>
          </div>
          <div className="topbar-right">
            <span className="local-indicator">
              <HardDrive size={14} /> Your browser. Your progress.
            </span>
            <Link href="/guide" className="icon-button" aria-label="Open field guide">
              <CircleHelp size={19} />
            </Link>
            <span className="user-avatar" title="No account needed">
              <Gremlin size={29} mood="sleepy" />
            </span>
          </div>
        </header>
        {storageError && (
          <div className="storage-warning" role="alert">
            {storageError}
            <button onClick={exportProgress}>Export backup</button>
          </div>
        )}
        <main id="main-content" className={workbench ? 'workbench-main' : 'page-content'}>
          {children}
        </main>
        {!workbench && (
          <footer className="site-footer">
            <span>Made for the bugs you can’t reproduce. Until now.</span>
            <span>
              <Link href="/about">MIT licensed</Link>
              <i>·</i>
              <Link href="/guide#privacy">Private by default</Link>
              <i>·</i>
              <span>Let’s break something.</span>
            </span>
          </footer>
        )}
      </div>
    </div>
  );
}
