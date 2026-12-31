'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Code2,
  Layers3,
  Search,
  Sparkles,
  Zap,
  RotateCcw,
  Route,
  CheckCheck,
} from 'lucide-react';
import { challenges } from '@gg/curriculum';
import { Gremlin } from './gremlin';
import { ChapterIcon } from './icons';
import { useProgress } from '@/lib/progress';

const filters = ['All chapters', 'Getting started', 'State & sync', 'The final boss'] as const;
export function Dashboard() {
  const { data } = useProgress();
  const [filter, setFilter] = useState<(typeof filters)[number]>('All chapters');
  const [query, setQuery] = useState('');
  const completed = challenges.filter((c) => data.chapters[c.id]?.passed).length;
  const totalTasks = challenges.reduce((sum, c) => sum + c.tasks.length, 0);
  const next = challenges.find((c) => !data.chapters[c.id]?.passed) ?? challenges[7];
  const hasStarted = Object.keys(data.projects).length > 0 || Object.keys(data.chapters).length > 0;
  const visible = useMemo(
    () =>
      challenges.filter((c) => {
        const category =
          filter === 'All chapters' ||
          (filter === 'Getting started' && c.number <= 3) ||
          (filter === 'State & sync' && c.number >= 4 && c.number <= 7) ||
          (filter === 'The final boss' && c.number === 8);
        return (
          category &&
          [c.title, c.subtitle, c.description, ...c.concepts]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [filter, query],
  );
  return (
    <>
      <section className="home-hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="status-dot" /> A HANDS-ON LAB FOR FRONTEND ENGINEERS
          </div>
          <h1 id="hero-heading">
            A little chaos.
            <br />A <span className="highlight-word">better frontend.</span>
          </h1>
          <p>
            Real interfaces. Unreliable networks. Mischievous little gremlins.
            <br className="desktop-break" /> Learn to build UIs that stay correct when everything
            goes wrong.
          </p>
          <div className="hero-actions">
            <Link
              href={`/challenges/${hasStarted ? data.lastChapter : 'echo'}`}
              className="button button-dark"
            >
              {hasStarted ? 'Back to the workbench' : 'Meet your first gremlin'}
              <ArrowRight size={17} />
            </Link>
            <Link href="/guide" className="text-link">
              How it works <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="hero-footnote">
            <span>
              <Check size={13} /> Free & open source
            </span>
            <span>
              <Check size={13} /> No setup required
            </span>
            <span>
              <Check size={13} /> Learn at your pace
            </span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="art-grid" />
          <div className="mascot-shadow" />
          <Gremlin className="hero-gremlin" size={210} mood="wild" />
          <div className="floating-tag tag-latency">
            <span className="tiny-dot orange" /> +2,400ms latency
          </div>
          <div className="floating-tag tag-error">
            <span className="tiny-dot purple" /> 503? oops.
          </div>
          <div className="floating-tag tag-success">
            <CheckCheck size={15} /> UI still correct.
          </div>
          <span className="art-spark spark-one">✳</span>
          <span className="art-spark spark-two">+</span>
          <span className="art-coordinate">CHAOS, BUT MAKE IT REPRODUCIBLE.</span>
        </div>
      </section>
      <div className="stats-strip">
        <div>
          <Layers3 size={18} />
          <strong>8</strong>
          <span>chapters to explore</span>
        </div>
        <div>
          <Code2 size={18} />
          <strong>{totalTasks}</strong>
          <span>hands-on tasks</span>
        </div>
        <div>
          <RotateCcw size={18} />
          <strong>∞</strong>
          <span>replayable experiments</span>
        </div>
        <div>
          <HardDriveIcon />
          <span>
            Everything runs <strong>in your browser</strong>
          </span>
        </div>
      </div>
      <section className="journey-row" aria-label="Your learning journey">
        <Link href={`/challenges/${next.id}`} className="next-chapter">
          <div className="next-main">
            <span className="eyebrow">
              {hasStarted ? 'KEEP THE MOMENTUM' : 'EVERY GOOD ADVENTURE STARTS SMALL'}
            </span>
            <h2>
              {hasStarted
                ? 'Your next challenge awaits.'
                : 'Say hello. Then handle the unexpected.'}
            </h2>
            <p>
              {next.number === 1
                ? 'Start with a simple message. Add a little latency. Discover why even “hello” needs a plan.'
                : `${next.title} is ready when you are. Make a small change, run the checks, and follow the evidence.`}
            </p>
            <div className="next-bottom">
              <span className="next-chapter-label">
                <span>{String(next.number).padStart(2, '0')}</span>
                {next.title}
              </span>
              <span className="next-meta">
                <Clock3 size={13} />
                {next.duration}
              </span>
            </div>
          </div>
          <div className="next-arrow">
            <ArrowUpRight size={26} />
          </div>
          <svg
            className="next-decoration"
            aria-hidden="true"
            width="170"
            height="100"
            viewBox="0 0 170 100"
            fill="none"
          >
            <path
              d="M49 15H37q-9 0-9 12v11q0 12-14 12 14 0 14 12v11q0 12 9 12h12m72-70h12q9 0 9 12v11q0 12 14 12-14 0-14 12v11q0 12-9 12h-12"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
            />
          </svg>
        </Link>
        <div className="progress-card">
          <div className="progress-card-top">
            <span className="eyebrow">YOUR CHAOS JOURNEY</span>
            <Route size={18} />
          </div>
          <div className="progress-big">
            {completed}
            <span>/ 8</span>
            <small>chapters conquered</small>
          </div>
          <div
            className="progress-blocks"
            role="group"
            aria-label={`${completed} of 8 chapters passed`}
          >
            {challenges.map((c) => (
              <Link
                key={c.id}
                href={`/challenges/${c.id}`}
                className={data.chapters[c.id]?.passed ? 'done' : ''}
                aria-label={`${c.title}: ${data.chapters[c.id]?.passed ? 'passed' : 'not passed'}`}
              />
            ))}
          </div>
          <p>
            {completed === 0
              ? 'No rush. Every bug is a lesson in disguise.'
              : completed === 8
                ? 'Every gremlin met its match. Beautiful work.'
                : 'Look at you, making chaos a little less chaotic.'}
          </p>
          <Link href="/progress">
            View your progress <ArrowRight size={13} />
          </Link>
        </div>
      </section>
      <section className="chapters-section" aria-labelledby="chapters-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE CURRICULUM</span>
            <h2 id="chapters-heading">Eight chapters. Zero happy-path assumptions.</h2>
          </div>
          <span className="chapter-count">01 — 08</span>
        </div>
        <div className="chapter-toolbar">
          <div className="filter-tabs" role="group" aria-label="Filter chapters">
            {filters.map((f) => (
              <button
                key={f}
                className={filter === f ? 'selected' : ''}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
              >
                {f}
                {f === 'All chapters' && <span>8</span>}
              </button>
            ))}
          </div>
          <label className="chapter-search">
            <Search size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a challenge…"
              aria-label="Search chapters"
            />
          </label>
        </div>
        <div className="chapter-grid">
          {visible.map((c) => {
            const done = data.chapters[c.id]?.passed;
            const started = Boolean(
              data.chapters[c.id]?.attempts ||
              data.projects[`${c.id}:react`] ||
              data.projects[`${c.id}:vanilla`],
            );
            return (
              <Link
                href={`/challenges/${c.id}`}
                className={`chapter-card ${done ? 'is-complete' : ''} ${c.number === 8 ? 'boss-card' : ''}`}
                style={{ '--chapter-accent': c.accent } as React.CSSProperties}
                key={c.id}
              >
                <div className="card-top">
                  <span className="chapter-icon">
                    <ChapterIcon number={c.number} />
                  </span>
                  <span className={`difficulty difficulty-${c.difficulty.toLowerCase()}`}>
                    {c.number === 8 && <Zap size={11} />}
                    {c.difficulty}
                  </span>
                </div>
                <div className="card-heading">
                  <span className="card-number">{String(c.number).padStart(2, '0')}</span>
                  <h3>{c.title}</h3>
                </div>
                <p className="card-description">{c.subtitle}</p>
                <div className="concept-tags">
                  {c.concepts.slice(0, 2).map((concept) => (
                    <span key={concept}>{concept}</span>
                  ))}
                </div>
                <div className="card-footer">
                  <div>
                    {done ? (
                      <span className="passed-label">
                        <Check size={14} />
                        {data.chapters[c.id]?.assisted
                          ? 'Passed with a little help'
                          : 'Challenge passed'}
                      </span>
                    ) : (
                      <>
                        <span>
                          <Clock3 size={13} />
                          {c.duration}
                        </span>
                        <span className="footer-divider">·</span>
                        <span>{c.tasks.length} tasks</span>
                      </>
                    )}
                  </div>
                  <span
                    className={`card-arrow ${started ? 'started' : ''}`}
                    aria-label={started ? 'Continue' : 'Start'}
                  >
                    {done ? <Check size={17} /> : <ArrowUpRight size={18} />}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
        {visible.length === 0 && (
          <div className="empty-state">
            <Search size={28} />
            <h3>No gremlins by that name.</h3>
            <p>Try a concept like “offline” or “optimistic”.</p>
            <button
              className="button button-light"
              onClick={() => {
                setQuery('');
                setFilter('All chapters');
              }}
            >
              Show all chapters
            </button>
          </div>
        )}
      </section>
      <section className="learning-note">
        <span className="learning-note-icon">
          <Sparkles size={21} />
        </span>
        <div>
          <h3>Make correctness a habit.</h3>
          <p>
            Understand why your UI keeps working. Every challenge gives you a reproducible failure,
            a clear invariant, and room to find your own fix.
          </p>
        </div>
        <Link href="/guide#the-loop">
          Explore the learning loop <ArrowUpRight size={16} />
        </Link>
      </section>
    </>
  );
}
function HardDriveIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8m-4-4v4M7 13h1" />
    </svg>
  );
}
