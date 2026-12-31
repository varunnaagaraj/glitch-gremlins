import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  Code2,
  FlaskConical,
  History,
  ShieldCheck,
  HardDrive,
  Lightbulb,
  Network,
  Timer,
  CheckCheck,
  BookOpen,
} from 'lucide-react';
export const metadata: Metadata = { title: 'Field guide' };
const steps = [
  [
    'Read the invariant',
    'Start with what must always be true. “The newest search results win” is a useful specification; “add an AbortController” is just one possible implementation. The brief explains the API and the accessible UI contract.',
  ],
  [
    'Make the smallest useful change',
    'Each starter has a small model, a view, and styles. React and vanilla TypeScript share the same challenge contract. Begin in model.ts, then explore any of the other files. Your edits are saved on this device.',
  ],
  [
    'Invite a gremlin in',
    'Try the live preview by hand. Turn latency, errors, reordering, duplicate events, or disconnections on and off. Only the gremlins relevant to your chapter appear. These controls affect your interactive preview.',
  ],
  [
    'Run the checks',
    'A check starts from a fresh world and drives the actual interface through the chapter’s scripted session. It uses the complete challenge fault profile, regardless of your preview toggles. Each invariant gets its own verdict.',
  ],
  [
    'Follow the evidence',
    'A failed check includes an event trail. Jump to the first failure, move the replay slider, and inspect the user, network, and interface lanes. DOM snapshots show the state captured at that moment.',
  ],
  [
    'Replay, then explore',
    'Fix the cause and run the same seed. The fault schedule and event ordering repeat. Once it passes, try fresh seeds and read the debrief. Hints and complete reference solutions are available if you want a nudge.',
  ],
];
export default function GuidePage() {
  return (
    <article className="document-page">
      <header className="document-hero">
        <span className="eyebrow">
          <BookOpen size={13} /> A FIELD GUIDE TO CONTROLLED CHAOS
        </span>
        <h1>
          Meet the bugs.
          <br />
          Keep the lesson.
        </h1>
        <p>
          You already know how to build an interface. This is a place to learn what happens when the
          world around it stops being polite.
        </p>
      </header>
      <section className="document-section" id="how-it-works">
        <h2>A tiny frontend, a wonderfully unreliable world.</h2>
        <p>
          Glitch Gremlins is a collection of eight browser-based experiments. You write the UI. The
          gremlins delay replies, duplicate messages, reject writes, and interrupt connections. The
          goal is to keep your interface honest through all of it.
        </p>
        <div className="guide-grid">
          <div className="guide-card">
            <Code2 size={25} />
            <span>01 / BUILD</span>
            <h3>Real code. Your approach.</h3>
            <p>
              Edit multiple TypeScript files in the browser. Choose React or vanilla TypeScript. Use
              the accessible starter UI or make it your own.
            </p>
          </div>
          <div className="guide-card">
            <FlaskConical size={25} />
            <span>02 / BREAK</span>
            <h3>Make failure visible.</h3>
            <p>
              Run a scripted session against a seeded fault schedule. Learn which promise your
              interface broke, and when it broke it.
            </p>
          </div>
          <div className="guide-card">
            <History size={25} />
            <span>03 / UNDERSTAND</span>
            <h3>Reproduce the interesting part.</h3>
            <p>
              Replay a seed, inspect captured states, and try a new fix. A good failure is a useful
              piece of evidence.
            </p>
          </div>
        </div>
      </section>
      <section className="document-section" id="the-loop">
        <h2>Your learning loop</h2>
        {steps.map(([title, description], index) => (
          <div className="guide-step" key={title}>
            <span className="step-number">{String(index + 1).padStart(2, '0')}</span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          </div>
        ))}
        <div className="guide-callout">
          <Lightbulb size={22} />
          <p>
            <strong>The starters are intentionally incomplete.</strong> Your first check is expected
            to find a problem. You are here to practice making sense of the failure, not to guess
            what the checker wants.
          </p>
        </div>
      </section>
      <section className="document-section" id="the-world">
        <h2>Know the edges of the experiment.</h2>
        <p>
          This first version uses an in-browser model of the world. HTTP is intercepted by a fetch
          adapter. WebSocket and BroadcastChannel are controlled wrappers. The later chapters
          include simulated peers and a modeled reload that retains the sandbox’s durable store.
        </p>
        <p>
          That gives you fast, observable exercises without a server or a login. It does not certify
          behavior across real browser tabs, real network outages, or operating-system crashes. The
          chapter briefs call out these boundaries.
        </p>
        <div className="guide-grid">
          <div className="guide-card">
            <Timer size={23} />
            <h3>Virtual time, real behavior</h3>
            <p>
              The same seed reproduces the transport schedule and ordering. Browser frame timing is
              not deterministic. Performance measurements are observations, not pass/fail
              guarantees.
            </p>
          </div>
          <div className="guide-card">
            <CheckCheck size={23} />
            <h3>A pass is evidence</h3>
            <p>
              The current scenario satisfied the chapter’s invariants. Try different seeds and
              discuss your choices. Passing a finite test suite is not a proof of correctness under
              every possible failure.
            </p>
          </div>
          <div className="guide-card">
            <ShieldCheck size={23} />
            <h3>An isolated preview</h3>
            <p>
              Learner code runs in an opaque sandbox on a separate origin, with outside networking
              blocked. Instrumented loop guards help recover from accidental runaway code.
            </p>
          </div>
        </div>
      </section>
      <section className="document-section" id="privacy">
        <h2>Your code stays with you.</h2>
        <p>
          There are no accounts, analytics, or code-upload endpoints in this version. The editor
          compiles your code locally. Progress and source files are saved in browser storage for
          this site.
        </p>
        <p>
          Private browsing, clearing site data, or moving to another device can remove or separate
          that progress. Export a backup from Your progress when you want a portable copy. Importing
          a backup restores it locally.
        </p>
        <div className="guide-callout">
          <HardDrive size={21} />
          <p>
            <strong>Local is convenient. Backups are useful.</strong> Your own code is backed up
            before loading a reference solution or resetting a starter. A downloaded JSON export
            gives you a copy outside this browser.
          </p>
        </div>
      </section>
      <section className="document-section">
        <h2>A few useful shortcuts</h2>
        <table className="shortcut-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>Shortcut or control</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Run the current chapter’s checks</td>
              <td>
                <kbd>Ctrl / ⌘ + Enter</kbd>
              </td>
            </tr>
            <tr>
              <td>Find text inside a source file</td>
              <td>
                <kbd>Ctrl / ⌘ + F</kbd>
              </td>
            </tr>
            <tr>
              <td>Escape the editor using keyboard navigation</td>
              <td>
                <kbd>Tab</kbd> moves to the next control
              </td>
            </tr>
            <tr>
              <td>Move through recorded events</td>
              <td>Focus the replay slider, then use arrow keys</td>
            </tr>
            <tr>
              <td>Close a dialog</td>
              <td>
                <kbd>Esc</kbd>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="document-section">
        <h2>Good questions.</h2>
        {[
          [
            'Do I need to install anything?',
            'No. The learning workbench runs in your browser. The project itself is also available as an open-source Next.js application that you can run locally.',
          ],
          [
            'Do I have to complete the chapters in order?',
            'All eight chapters are open. The first four introduce the pieces used in the later experiments, so the suggested order is useful if these failure modes are new to you.',
          ],
          [
            'Will using a hint change my progress?',
            'Hints are part of learning and do not change your pass status. Revealing a complete reference solution marks that chapter as assisted, whether or not you load it into your editor.',
          ],
          [
            'Can I import any npm package?',
            'This version bundles React, ReactDOM, and the supported local source files. Arbitrary external packages and outside network calls are unavailable in the sandbox. The small dependency surface keeps the exercises reproducible.',
          ],
          [
            'Where is the command-line runner?',
            'The first version focuses on the complete browser experience. A local CLI, accounts, shareable replays, Vue and Svelte starters, and leaderboards are later milestones. You can still clone and run this entire website locally.',
          ],
          [
            'What if my code stops responding?',
            'Use Stop or restart the preview. Source instrumentation detects many accidental loops and runaway calls. The compiler runs in a worker, and the workbench also watches for a sandbox that stops responding. Browser-level process isolation is not guaranteed.',
          ],
        ].map(([question, answer]) => (
          <details className="faq-item" key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>
      <Link href="/challenges/echo" className="button button-dark">
        Let’s say hello
        <ArrowRight size={16} />
      </Link>
    </article>
  );
}
