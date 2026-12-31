'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesColumn,
  Check,
  CircleCheck,
  CircleAlert,
  Download,
  Upload,
  HardDrive,
  RotateCcw,
  FlaskConical,
} from 'lucide-react';
import { challenges } from '@gg/curriculum';
import { useProgress } from '@/lib/progress';
import { ChapterIcon } from './icons';
import { Modal } from './modal';

export function ProgressPage() {
  const { data, exportProgress, importProgress, resetProgress } = useProgress();
  const [resetOpen, setResetOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const completed = challenges.filter((c) => data.chapters[c.id]?.passed).length;
  const tasks = Object.values(data.tasks).reduce((count, list) => count + list.length, 0);
  const taskCount = challenges.reduce((count, c) => count + c.tasks.length, 0);
  const attempts = Object.values(data.chapters).reduce((count, p) => count + p.attempts, 0);
  async function importBackup() {
    if (!importFile) return;
    try {
      await importProgress(importFile);
      setMessage('Backup restored. Your previous projects are kept as code backups.');
      setIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not import the backup.');
      setIsError(true);
    }
    setImportFile(null);
  }
  return (
    <div className="document-page">
      <header className="document-hero">
        <span className="eyebrow">
          <ChartNoAxesColumn size={13} /> EVERY SMALL FIX ADDS UP
        </span>
        <h1>
          Your journey through
          <br />
          the unexpected.
        </h1>
        <p>
          Your work, saved on this device. A passing chapter records a successful check. Task
          checkboxes are your own checkpoints, and solution-assisted passes are clearly labeled.
        </p>
      </header>
      <div className="progress-overview">
        <div className="progress-stat featured">
          <span className="eyebrow">CHAPTERS CONQUERED</span>
          <strong>
            {completed}
            <small>/ 8</small>
          </strong>
          <p>
            {completed
              ? 'Every invariant is a promise you kept.'
              : 'A first failed check is still a step forward.'}
          </p>
        </div>
        <div className="progress-stat">
          <span className="eyebrow">TASKS CHECKED OFF</span>
          <strong>
            {tasks}
            <small>/ {taskCount}</small>
          </strong>
          <p>Self-marked learning checkpoints.</p>
        </div>
        <div className="progress-stat">
          <span className="eyebrow">EXPERIMENTS RUN</span>
          <strong>{attempts}</strong>
          <p>Every check has something to tell you.</p>
        </div>
      </div>
      <section className="document-section">
        <div className="history-header">
          <h2>One chapter at a time.</h2>
          <Link className="text-link" href="/">
            Challenge map
            <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="progress-chapter-list">
          {challenges.map((c) => {
            const chapter = data.chapters[c.id];
            const hasCode = data.projects[`${c.id}:react`] || data.projects[`${c.id}:vanilla`];
            const status = chapter?.passed
              ? chapter.assisted
                ? 'Passed · assisted'
                : 'Passed independently'
              : chapter?.attempts || hasCode
                ? 'In progress'
                : 'Ready when you are';
            return (
              <Link className="progress-chapter-row" href={`/challenges/${c.id}`} key={c.id}>
                <span className="chapter-icon">
                  <ChapterIcon number={c.number} size={18} />
                </span>
                <div>
                  <h3>
                    {String(c.number).padStart(2, '0')} · {c.title}
                  </h3>
                  <p>
                    {data.tasks[c.id]?.length ?? 0}/{c.tasks.length} tasks ·{' '}
                    {chapter?.attempts ?? 0} checks
                    {chapter?.lastSeed ? ` · last seed ${chapter.lastSeed}` : ''}
                  </p>
                </div>
                <span>{status}</span>
                {chapter?.passed ? <Check size={17} /> : <ArrowUpRight size={17} />}
              </Link>
            );
          })}
        </div>
      </section>
      <section className="document-section">
        <div className="history-header">
          <h2>Recent experiments</h2>
          <span className="eyebrow">SAVED ON THIS DEVICE</span>
        </div>
        {data.history.length ? (
          <div className="history-list">
            {data.history.map((run, index) => (
              <Link
                href={`/challenges/${run.challengeId}`}
                className={`history-row ${run.passed ? 'passed' : 'failed'}`}
                key={`${run.completedAt}-${index}`}
              >
                {run.passed ? <CircleCheck size={18} /> : <CircleAlert size={18} />}
                <div>
                  <strong>
                    {challenges.find((c) => c.id === run.challengeId)?.title ?? run.challengeId}
                  </strong>
                  <p>
                    {run.checks.filter((c) => c.passed).length}/{run.checks.length} invariants
                    passed · {run.events.length} recorded events
                  </p>
                </div>
                <code>{run.seed}</code>
                <time dateTime={run.completedAt}>
                  {new Date(run.completedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </time>
                <ArrowUpRight size={14} />
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <FlaskConical size={29} />
            <h3>A clean notebook. A world of possibilities.</h3>
            <p>Your check results will appear here after your first experiment.</p>
            <Link href="/challenges/echo" className="button button-dark">
              Start with Echo
              <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>
      <section className="backup-panel">
        <div>
          <h3>
            <HardDrive size={20} />
            Take your work with you.
          </h3>
          <p>
            Export source code, progress, and recent replays as a JSON backup. Import it on another
            device, or keep a copy before clearing browser data.
          </p>
        </div>
        <div className="backup-actions">
          <button className="button button-light" onClick={() => inputRef.current?.click()}>
            <Upload size={14} />
            Import backup
          </button>
          <button className="button button-dark" onClick={exportProgress}>
            <Download size={14} />
            Export backup
          </button>
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept="application/json,.json"
            aria-label="Select a progress backup"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setImportFile(file);
              event.target.value = '';
            }}
          />
        </div>
      </section>
      {message && (
        <p className={`backup-message ${isError ? 'error' : ''}`} role="status">
          {message}
        </p>
      )}
      <div className="reset-progress">
        <button onClick={() => setResetOpen(true)}>Reset all local progress</button>
      </div>
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Start a completely new notebook?"
      >
        <p>
          This removes your saved source code, code backups, task checkmarks, and results from this
          browser. Export a backup first if you want to keep them.
        </p>
        <div className="modal-actions">
          <button className="button button-light" onClick={exportProgress}>
            Export first
            <Download size={13} />
          </button>
          <button
            className="button button-dark"
            onClick={() => {
              const persisted = resetProgress();
              setResetOpen(false);
              setMessage(
                persisted
                  ? 'Your local notebook has been reset.'
                  : 'The reset is only in this tab. The old notebook may return after reload because browser storage is unavailable.',
              );
              setIsError(!persisted);
            }}
          >
            Reset everything
            <RotateCcw size={13} />
          </button>
        </div>
      </Modal>
      <Modal
        open={!!importFile}
        onClose={() => setImportFile(null)}
        title="Bring another notebook home?"
      >
        <p>
          Importing <strong>{importFile?.name}</strong> replaces your progress and history with this
          backup. Your existing projects are retained as code backups. Export your current notebook
          first if you want a full copy.
        </p>
        <div className="modal-actions">
          <button className="button button-light" onClick={() => setImportFile(null)}>
            Cancel
          </button>
          <button className="button button-dark" onClick={importBackup}>
            Import backup
            <Upload size={13} />
          </button>
        </div>
      </Modal>
    </div>
  );
}
