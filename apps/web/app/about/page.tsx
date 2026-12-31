import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  ArrowUpRight,
  Github,
  Heart,
  Code2,
  GitPullRequest,
  FlaskConical,
} from 'lucide-react';
import { Gremlin } from '@/components/gremlin';
export const metadata: Metadata = { title: 'Open source, always' };
export default function AboutPage() {
  const repository = process.env.NEXT_PUBLIC_REPOSITORY_URL;
  return (
    <article className="document-page">
      <header className="document-hero">
        <span className="eyebrow">
          <Github size={13} /> A SMALL PROJECT WITH AN OPEN DOOR
        </span>
        <h1>
          Good failure should be
          <br />
          available to everyone.
        </h1>
        <p>
          Glitch Gremlins is an open-source playground for the difficult, interesting parts of
          frontend engineering. No subscriptions. No certificates. Just good problems and the tools
          to understand them.
        </p>
      </header>
      <div className="about-license">
        <Gremlin size={105} />
        <div>
          <h2>Free to learn from. Free to build on.</h2>
          <p>
            The application, runner, challenge content, and reference solutions are MIT licensed.
            Run your own instance, use it for a team workshop, improve a checker, or build a new
            chapter.
          </p>
        </div>
      </div>
      <section className="document-section">
        <h2>A frontend is a distributed system.</h2>
        <p>
          Your UI holds a local view of a changing world. Requests arrive late. A write can succeed
          while its reply disappears. Another tab can make a different decision. These are ordinary
          conditions, and they deserve a place in how we practice.
        </p>
        <p>
          The central idea here is simple: learn a correctness principle by watching your own
          interface break it, then make the failure reproducible enough to reason about.
        </p>
      </section>
      <section className="document-section">
        <h2>Built to be understood.</h2>
        <div className="guide-grid">
          <div className="guide-card">
            <Code2 size={24} />
            <h3>A small workspace</h3>
            <p>
              Next.js and TypeScript for the website. A separate sandbox deployment. Shared packages
              for challenge content, the fault engine, and local compilation.
            </p>
          </div>
          <div className="guide-card">
            <FlaskConical size={24} />
            <h3>Behavior is the contract</h3>
            <p>
              Checkers exercise accessible controls and compare observable states with invariants.
              Reference solutions do not get a secret pass.
            </p>
          </div>
          <div className="guide-card">
            <GitPullRequest size={24} />
            <h3>Room for your idea</h3>
            <p>
              Challenges are versioned content modules with briefs, starters, solutions, and checks.
              The repository includes an authoring guide and contribution instructions.
            </p>
          </div>
        </div>
      </section>
      <section className="document-section">
        <h2>Run your own little chaos lab.</h2>
        <p>
          From a checkout of the project, install dependencies and start the website and sandbox
          together:
        </p>
        <pre className="code-block">
          {
            'npm ci\nnpm run dev\n\n# Before a local production build:\ncp apps/web/.env.local.example apps/web/.env.local\nnpm run build\nnpm start'
          }
        </pre>
        <p>
          The website runs on port 3000 and the sandbox on port 3001. The deployment guide covers
          publishing both from one repository as separate Vercel projects. No database or API keys
          are needed.
        </p>
        {repository ? (
          <a href={repository} target="_blank" rel="noreferrer" className="button button-dark">
            <Github size={16} />
            Explore the repository
            <ArrowUpRight size={15} />
          </a>
        ) : (
          <p className="inline-note">
            The source distribution includes the complete application, MIT license, architecture
            notes, and Vercel deployment guide.
          </p>
        )}
      </section>
      <section className="document-section">
        <h2>Credit where it belongs.</h2>
        <p>
          The learn-by-failing idea was inspired by Fly.io’s{' '}
          <a className="text-link" href="https://fly.io/dist-sys/" target="_blank" rel="noreferrer">
            Gossip Glomers
            <ArrowUpRight size={13} />
          </a>
          , a series of distributed systems challenges. Glitch Gremlins applies that spirit to
          browser interfaces with original challenges, code, and artwork. This is an independent
          project, unaffiliated with Fly.io.
        </p>
      </section>
      <Link href="/" className="button button-dark">
        Find your next experiment
        <ArrowRight size={16} />
      </Link>
    </article>
  );
}
