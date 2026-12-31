'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Shuffle,
  ChevronDown,
  ChevronRight,
  Check,
  CircleCheck,
  CircleAlert,
  Code2,
  FileCode2,
  FileJson,
  Palette,
  Lightbulb,
  BookOpen,
  ListChecks,
  Braces,
  Terminal,
  Maximize2,
  Minimize2,
  Square,
  Eye,
  Plus,
  Copy,
  Clock3,
  Zap,
  Radio,
  Cable,
  WandSparkles,
  Undo2,
  Download,
  FlaskConical,
  CheckCheck,
} from 'lucide-react';
import type { Challenge, Template } from '@gg/curriculum';
import { useProgress, type SavedProject } from '@/lib/progress';
import {
  defaultGremlins,
  faultDescriptions,
  randomSeed,
  type FaultName,
  type Gremlins,
  type RunResult,
} from '@/lib/types';
import { useSandbox } from '@/lib/use-sandbox';
import { chapterNav } from './shell';
import { Gremlin } from './gremlin';
import { ChapterIcon } from './icons';
import { InlineCode } from './prose';
import { Modal } from './modal';
import { Timeline } from './timeline';
import { RunMetrics } from './run-metrics';
import { navigateTabs } from './keyboard-tabs';

const Editor = dynamic(() => import('./editor'), {
  ssr: false,
  loading: () => <div className="editor-loading">Opening your editor…</div>,
});
const applicableFaults: Record<string, FaultName[]> = {
  echo: ['latency', 'errors'],
  'once-only': ['latency', 'errors', 'duplicates'],
  'last-word': ['latency', 'reorder'],
  'leap-of-faith': ['latency', 'errors', 'reorder'],
  'gossip-tabs': ['latency', 'errors', 'reorder', 'duplicates', 'offline'],
  'tunnel-mode': ['latency', 'errors', 'offline', 'reorder'],
  'the-firehose': ['latency', 'reorder', 'duplicates', 'offline'],
  'all-together-now': ['latency', 'errors', 'reorder', 'duplicates', 'offline'],
};
const faultIcons = {
  latency: Clock3,
  errors: Zap,
  reorder: Shuffle,
  duplicates: Copy,
  offline: Cable,
};
const filenames = (files: Record<string, string>) =>
  Object.keys(files).sort(
    (a, b) => Number(b === 'src/model.ts') - Number(a === 'src/model.ts') || a.localeCompare(b),
  );

export function Workbench({ challenge }: { challenge: Challenge }) {
  const {
    data,
    ready,
    storageError,
    saveProject,
    backupProject,
    recordResult,
    markAssisted,
    toggleTask,
    visitChapter,
  } = useProgress();
  const [template, setTemplate] = useState<Template>('react');
  const projectKey = `${challenge.id}:${template}`;
  const project = data.projects[projectKey] ?? challenge.starter[template];
  const [activeFile, setActiveFile] = useState(filenames(challenge.starter.react.files)[0]);
  const [briefTab, setBriefTab] = useState<'brief' | 'tasks' | 'api'>('brief');
  const [hintCount, setHintCount] = useState(0);
  const [seed, setSeed] = useState('gremlin-42');
  const [gremlins, setGremlins] = useState<Gremlins>({ ...defaultGremlins });
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [solutionRevealed, setSolutionRevealed] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('src/helpers.ts');
  const [fileError, setFileError] = useState('');
  const [copied, setCopied] = useState(false);
  const [solutionFile, setSolutionFile] = useState('');
  const [notice, setNotice] = useState('');
  const [checkedSource, setCheckedSource] = useState('');
  const checkSourceRef = useRef('');
  const autoPreviewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const assisted = data.chapters[challenge.id]?.assisted ?? false;
  const previousResult = data.history.find((result) => result.challengeId === challenge.id) ?? null;
  const onResult = useCallback(
    (result: RunResult) => {
      recordResult(result, assisted);
      setCheckedSource(checkSourceRef.current);
    },
    [recordResult, assisted],
  );
  const sandbox = useSandbox(onResult);
  const runResult = sandbox.result ?? previousResult;
  const working = ['compiling', 'loading', 'checking'].includes(sandbox.status);
  const relevantFaults =
    applicableFaults[challenge.id] ?? (Object.keys(defaultGremlins) as FaultName[]);
  const shownFile = activeFile in project.files ? activeFile : filenames(project.files)[0];
  const runRef = useRef(sandbox.run);
  runRef.current = sandbox.run;
  const projectRef = useRef(project);
  projectRef.current = project;
  const setupRef = useRef({ seed, gremlins });
  setupRef.current = { seed, gremlins };
  const cancelAutoPreview = useCallback(() => {
    if (autoPreviewTimer.current) clearTimeout(autoPreviewTimer.current);
    autoPreviewTimer.current = null;
  }, []);

  useEffect(() => {
    if (ready) visitChapter(challenge.id);
  }, [ready, challenge.id, visitChapter]);
  useEffect(() => {
    if (!ready) return;
    cancelAutoPreview();
    autoPreviewTimer.current = setTimeout(() => {
      autoPreviewTimer.current = null;
      void runRef.current(project, {
        challengeId: challenge.id,
        seed: setupRef.current.seed,
        gremlins: setupRef.current.gremlins,
        mode: 'preview',
      });
    }, 650);
    return cancelAutoPreview;
  }, [ready, project, challenge.id, cancelAutoPreview]);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        cancelAutoPreview();
        checkSourceRef.current = JSON.stringify(projectRef.current);
        void runRef.current(projectRef.current, {
          challengeId: challenge.id,
          seed: setupRef.current.seed,
          gremlins: defaultGremlins,
          mode: 'check',
        });
      }
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, [challenge.id, cancelAutoPreview]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  function launch(mode: 'preview' | 'check', nextSeed = seed) {
    cancelAutoPreview();
    if (mode === 'check') checkSourceRef.current = JSON.stringify(project);
    void sandbox.run(project, {
      challengeId: challenge.id,
      seed: nextSeed.trim() || 'gremlin-42',
      gremlins: mode === 'check' ? defaultGremlins : gremlins,
      mode,
    });
  }
  function changeCode(code: string) {
    if (sandbox.status === 'checking') {
      sandbox.stop();
      setNotice('Check stopped because the source changed. Run checks again when you are ready.');
    }
    saveProject(projectKey, { ...project, files: { ...project.files, [shownFile]: code } });
  }
  function changeTemplate(value: Template) {
    sandbox.stop();
    setTemplate(value);
    setActiveFile(
      filenames((data.projects[`${challenge.id}:${value}`] ?? challenge.starter[value]).files)[0],
    );
    setNotice(
      `${value === 'react' ? 'React' : 'Vanilla TypeScript'} workspace opened. Each starter has its own saved code.`,
    );
  }
  function toggleGremlin(fault: FaultName) {
    const next = { ...gremlins, [fault]: !gremlins[fault] };
    setGremlins(next);
    if (sandbox.status === 'preview') sandbox.configure(next);
    else
      void sandbox.run(project, {
        challengeId: challenge.id,
        seed,
        gremlins: next,
        mode: 'preview',
      });
  }
  function loadSolution() {
    if (!backupProject(projectKey, project)) return;
    saveProject(projectKey, challenge.solution[template]);
    markAssisted(challenge.id);
    setActiveFile(filenames(challenge.solution[template].files)[0]);
    setSolutionOpen(false);
    setNotice(
      'Reference solution loaded. Your previous code is backed up; use Restore my code to return to it.',
    );
  }
  function restoreCode() {
    const backup = data.backups[projectKey];
    if (backup) {
      saveProject(projectKey, backup);
      setNotice('Your previous code has been restored.');
    }
  }
  function resetStarter() {
    if (!backupProject(projectKey, project)) return;
    saveProject(projectKey, challenge.starter[template]);
    setActiveFile(filenames(challenge.starter[template].files)[0]);
    setResetOpen(false);
    setNotice('Starter restored. Your previous code is available under Restore my code.');
  }
  function addFile() {
    const path = newFileName.trim();
    if (
      !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(ts|tsx|js|jsx|css|json)$/.test(path) ||
      path.includes('..')
    ) {
      setFileError('Use a relative path such as src/helpers.ts or src/styles.css.');
      return;
    }
    if (path in project.files) {
      setFileError('A file with that name already exists.');
      return;
    }
    if (
      !saveProject(projectKey, {
        ...project,
        files: {
          ...project.files,
          [path]: path.endsWith('.json')
            ? '{}\n'
            : path.endsWith('.css')
              ? '/* Make something resilient. */\n'
              : '// Make something resilient.\n',
        },
      })
    ) {
      setFileError('The file could not be added. Check the project size and file limit.');
      return;
    }
    setActiveFile(path);
    setNewFileOpen(false);
    setFileError('');
  }
  async function copySeed() {
    try {
      await navigator.clipboard.writeText(runResult?.seed ?? seed);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice('Select the seed in the toolbar to copy it. Clipboard access is unavailable.');
    }
  }
  const completedTasks = data.tasks[challenge.id] ?? [];
  const hasPassed = Boolean(data.chapters[challenge.id]?.passed || runResult?.passed);
  const codeChanged = checkedSource && checkedSource !== JSON.stringify(project);
  const previous = chapterNav[challenge.number - 2];
  const next = chapterNav[challenge.number];
  return (
    <>
      <div className="workbench-header">
        <div>
          <Link href="/" className="back-link">
            <ArrowLeft size={13} />
            Challenge map
          </Link>
          <div className="workbench-title">
            <span className="workbench-chapter-icon" style={{ background: challenge.accent }}>
              <ChapterIcon number={challenge.number} size={23} />
            </span>
            <span>
              <span className="eyebrow">
                CHAPTER {String(challenge.number).padStart(2, '0')}{' '}
                <span className="eyebrow-dot">/</span> {challenge.difficulty.toUpperCase()}
              </span>
              <h1>{challenge.title}</h1>
            </span>
            {hasPassed && (
              <span className="completed-pill">
                <Check size={13} />
                Passed{assisted ? ' · assisted' : ''}
              </span>
            )}
          </div>
          <p>{challenge.subtitle}</p>
        </div>
        <div className="chapter-pagination">
          {previous && (
            <Link
              href={`/challenges/${previous[0]}`}
              className="icon-button"
              aria-label={`Previous chapter: ${previous[1]}`}
            >
              <ArrowLeft size={17} />
            </Link>
          )}
          <span>
            {challenge.number}
            <small> / 8</small>
          </span>
          {next && (
            <Link
              href={`/challenges/${next[0]}`}
              className="icon-button"
              aria-label={`Next chapter: ${next[1]}`}
            >
              <ArrowRight size={17} />
            </Link>
          )}
        </div>
      </div>
      <div className="workbench-toolbar">
        <div className="toolbar-left">
          <label className="template-select">
            <Code2 size={15} />
            <select
              value={template}
              onChange={(e) => changeTemplate(e.target.value as Template)}
              aria-label="Starter template"
            >
              <option value="react">React + TypeScript</option>
              <option value="vanilla">Vanilla TypeScript</option>
            </select>
            <ChevronDown size={13} />
          </label>
          <span className="toolbar-divider" />
          <label className="seed-control">
            <span>SEED</span>
            <input
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              maxLength={64}
              aria-label="Replay seed"
              spellCheck={false}
            />
          </label>
          <button
            className="icon-button"
            aria-label="Generate a new seed"
            onClick={() => setSeed(randomSeed())}
            title="New seed"
          >
            <Shuffle size={15} />
          </button>
        </div>
        <div className="toolbar-right">
          <span className="save-status">
            <span className={`status-dot ${storageError ? 'orange' : ''}`} />
            {!ready
              ? 'Loading your work'
              : storageError
                ? 'Saved in memory'
                : 'Saved on this device'}
          </span>
          {working ? (
            <button
              className="button button-light button-small"
              onClick={() => {
                cancelAutoPreview();
                sandbox.stop();
              }}
            >
              <Square size={13} />
              Stop
            </button>
          ) : (
            <button
              className="button button-light button-small"
              onClick={() => launch('preview')}
              disabled={!ready}
            >
              <Play size={13} />
              Preview
            </button>
          )}
          <button
            className="button button-dark button-small run-checks"
            onClick={() => launch('check')}
            disabled={!ready || working}
          >
            <FlaskConical size={15} />
            {sandbox.status === 'checking'
              ? 'Checking…'
              : sandbox.status === 'compiling'
                ? 'Compiling…'
                : 'Run checks'}
            <kbd>⌘ ↵</kbd>
          </button>
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={15} />
          {notice}
        </div>
      )}
      <div className="workbench-layout">
        <aside className="learning-panel">
          <div
            className="learning-tabs"
            onKeyDown={navigateTabs}
            role="tablist"
            aria-label="Challenge information"
          >
            {(
              [
                ['brief', BookOpen, 'The brief'],
                ['tasks', ListChecks, 'Tasks'],
                ['api', Braces, 'API'],
              ] as const
            ).map(([tab, Icon, label]) => (
              <button
                key={tab}
                id={`${challenge.id}-info-${tab}`}
                role="tab"
                aria-controls={`${challenge.id}-info-panel`}
                tabIndex={briefTab === tab ? 0 : -1}
                aria-selected={briefTab === tab}
                className={briefTab === tab ? 'active' : ''}
                onClick={() => setBriefTab(tab)}
              >
                <Icon size={14} />
                {label}
                {tab === 'tasks' && (
                  <span>
                    {completedTasks.length}/{challenge.tasks.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div
            className="learning-panel-body"
            id={`${challenge.id}-info-panel`}
            role="tabpanel"
            aria-labelledby={`${challenge.id}-info-${briefTab}`}
            tabIndex={0}
          >
            {briefTab === 'brief' && (
              <>
                <span className="eyebrow">THE SITUATION</span>
                <h2>
                  {challenge.title === 'Echo'
                    ? 'Even “hello” has a failure mode.'
                    : challenge.subtitle}
                </h2>
                {challenge.story.map((paragraph, i) => (
                  <p key={i}>
                    <InlineCode text={paragraph} />
                  </p>
                ))}
                <div className="invariants-intro">
                  <span className="eyebrow">
                    <CircleCheck size={13} /> WHAT MUST STAY TRUE
                  </span>
                  {challenge.invariants.map((invariant, i) => (
                    <div className="invariant-brief" key={invariant.id}>
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      <div>
                        <h4>{invariant.title}</h4>
                        <p>
                          <InlineCode text={invariant.description} />
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  className="button button-light full-width"
                  onClick={() => setBriefTab('tasks')}
                >
                  See your {challenge.tasks.length} tasks
                  <ArrowRight size={14} />
                </button>
                <p className="small-note">
                  The starter has a few things to learn. An initial failing check is a good place to
                  begin.
                </p>
              </>
            )}
            {briefTab === 'tasks' && (
              <>
                <span className="eyebrow">ONE SMALL STEP AT A TIME</span>
                <h2>Your mission, in pieces.</h2>
                <p>
                  Check off checkpoints as you work. Automated checks decide whether the chapter
                  passes.
                </p>
                <div className="task-list">
                  {challenge.tasks.map((task, i) => (
                    <button
                      key={task.id}
                      role="checkbox"
                      aria-checked={completedTasks.includes(task.id)}
                      className={`task-item ${completedTasks.includes(task.id) ? 'done' : ''}`}
                      onClick={() => toggleTask(challenge.id, task.id)}
                    >
                      <span className="task-checkbox">
                        {completedTasks.includes(task.id) ? <Check size={12} /> : null}
                      </span>
                      <span>
                        <span className="task-step">TASK {String(i + 1).padStart(2, '0')}</span>
                        <strong>{task.title}</strong>
                        <span>
                          <InlineCode text={task.description} />
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                {challenge.stretch.length > 0 && (
                  <div className="stretch-block">
                    <span className="eyebrow">
                      <Zap size={12} /> GO A LITTLE FURTHER
                    </span>
                    {challenge.stretch.map((stretch, i) => (
                      <div key={i}>
                        <h4>{stretch.title}</h4>
                        <p>{stretch.description}</p>
                      </div>
                    ))}
                    <p className="small-note">
                      Stretch goals are exploratory and never block your pass.
                    </p>
                  </div>
                )}
              </>
            )}
            {briefTab === 'api' && (
              <>
                <span className="eyebrow">YOUR TOOLBOX</span>
                <h2>A small, honest contract.</h2>
                <p>
                  Use native browser APIs. The sandbox provides the transport and a reproducible
                  world to test against.
                </p>
                {challenge.api.map((api, i) => (
                  <div className="api-endpoint" key={i}>
                    <span className="method-tag">{api.method}</span>
                    <code>{api.path}</code>
                    <p>
                      <InlineCode text={api.description} />
                    </p>
                    {api.response && <pre>{api.response}</pre>}
                  </div>
                ))}
                <h3 className="contract-title">Accessible UI contract</h3>
                <p className="small-note">
                  The checker looks for these roles and names. Keep them when changing your UI.
                </p>
                {challenge.uiContract.map((item, i) => (
                  <div className="ui-contract" key={i}>
                    <code>{item.role}</code>
                    <strong>{item.name}</strong>
                    <p>{item.description}</p>
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="hint-area">
            <button
              className="hint-button"
              onClick={() => setHintCount((count) => Math.min(count + 1, challenge.hints.length))}
              disabled={hintCount === challenge.hints.length}
            >
              <Lightbulb size={17} />
              <span>
                {hintCount === 0
                  ? 'A little nudge?'
                  : hintCount < challenge.hints.length
                    ? 'One more hint?'
                    : 'All hints revealed'}
              </span>
              <small>
                {hintCount}/{challenge.hints.length}
              </small>
            </button>
            {challenge.hints.slice(0, hintCount).map((hint, i) => (
              <details className="hint" key={i} open={i === hintCount - 1}>
                <summary>
                  Hint {i + 1}: {hint.title}
                </summary>
                <p>
                  <InlineCode text={hint.body} />
                </p>
              </details>
            ))}
            <button
              className="solution-link"
              onClick={() => {
                setSolutionOpen(true);
                setSolutionFile(filenames(challenge.solution[template].files)[0]);
              }}
            >
              View reference solution <Eye size={12} />
            </button>
          </div>
        </aside>
        <div className="studio-column">
          <div className={`studio ${previewExpanded ? 'preview-expanded' : ''}`}>
            <section className="editor-panel" aria-label="Source code">
              <div className="editor-heading">
                <span>
                  <Code2 size={14} />
                  YOUR WORKSPACE
                </span>
                <div>
                  {data.backups[projectKey] && (
                    <button
                      className="editor-icon-button"
                      aria-label="Restore my code"
                      onClick={restoreCode}
                      title="Restore my code"
                    >
                      <Undo2 size={14} />
                    </button>
                  )}
                  <button
                    className="editor-icon-button"
                    aria-label="Reset to starter"
                    onClick={() => setResetOpen(true)}
                    title="Reset starter"
                  >
                    <RotateCcw size={13} />
                  </button>
                  <button
                    className="editor-icon-button"
                    aria-label="Add a file"
                    onClick={() => {
                      setFileError('');
                      setNewFileOpen(true);
                    }}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
              <div
                className="file-tabs"
                onKeyDown={navigateTabs}
                role="tablist"
                aria-label="Source files"
              >
                {filenames(project.files).map((file) => {
                  const Icon = file.endsWith('.css')
                    ? Palette
                    : file.endsWith('.json')
                      ? FileJson
                      : FileCode2;
                  return (
                    <button
                      key={file}
                      id={`${challenge.id}-file-${file}`}
                      role="tab"
                      aria-controls={`${challenge.id}-code-panel`}
                      tabIndex={file === shownFile ? 0 : -1}
                      aria-label={file}
                      aria-selected={file === shownFile}
                      className={file === shownFile ? 'active' : ''}
                      onClick={() => setActiveFile(file)}
                      title={file}
                    >
                      <Icon size={12} />
                      {file.split('/').pop()}
                    </button>
                  );
                })}
              </div>
              <div
                className="code-editor"
                id={`${challenge.id}-code-panel`}
                role="tabpanel"
                aria-labelledby={`${challenge.id}-file-${shownFile}`}
              >
                <Editor
                  filename={shownFile}
                  value={project.files[shownFile] ?? ''}
                  onChange={changeCode}
                />
              </div>
              <div className="editor-statusbar">
                <span>{shownFile}</span>
                <span>
                  {project.files[shownFile]?.split('\n').length ?? 0} lines <i>·</i> UTF-8 <i>·</i>{' '}
                  {shownFile.endsWith('.css') ? 'CSS' : 'TypeScript'}
                </span>
              </div>
            </section>
            <section className="preview-panel" aria-label="Live preview">
              <div className="panel-heading">
                <div>
                  <span className={`panel-dot ${sandbox.status === 'error' ? 'red' : ''}`} />
                  <h3>Live preview</h3>
                </div>
                <div>
                  <button
                    className="icon-button"
                    onClick={() => launch('preview')}
                    aria-label="Restart preview"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => setPreviewExpanded((value) => !value)}
                    aria-label={previewExpanded ? 'Restore split view' : 'Expand preview'}
                  >
                    {previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  </button>
                </div>
              </div>
              <div className="preview-address">
                <span className="preview-window-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span>gremlin://{challenge.id}</span>
                <span className="preview-mode">
                  {sandbox.status === 'checking' ? 'CHECKING' : 'SANDBOX'}
                </span>
              </div>
              {challenge.number >= 5 && (
                <div className="preview-actions" aria-label="Simulated world controls">
                  <span>SIMULATE</span>
                  {(challenge.number === 6 || challenge.number === 8) && (
                    <button
                      disabled={sandbox.status !== 'preview'}
                      onClick={() => sandbox.action('reload')}
                      title="Remount the app, preserving its modeled durable storage"
                    >
                      <RotateCcw size={11} />
                      Reload
                    </button>
                  )}
                  <button
                    disabled={sandbox.status !== 'preview'}
                    onClick={() => sandbox.action('disconnect')}
                  >
                    <Cable size={11} />
                    Offline
                  </button>
                  <button
                    disabled={sandbox.status !== 'preview'}
                    onClick={() => sandbox.action('reconnect')}
                  >
                    <Radio size={11} />
                    Online
                  </button>
                  {challenge.number !== 7 && (
                    <button
                      disabled={sandbox.status !== 'preview'}
                      onClick={() => sandbox.action('remote-edit')}
                    >
                      <Plus size={11} />
                      Peer edit
                    </button>
                  )}
                </div>
              )}
              <div className="preview-content">
                {sandbox.session ? (
                  <iframe
                    ref={sandbox.iframeRef}
                    key={sandbox.session.id}
                    src={sandbox.runnerUrl}
                    title={`${challenge.title} learner preview`}
                    sandbox="allow-scripts allow-forms"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="preview-placeholder">
                    <Gremlin size={83} mood="sleepy" />
                    <h3>
                      {sandbox.status === 'compiling'
                        ? 'Putting your code together…'
                        : sandbox.status === 'error'
                          ? 'The gremlin hit a snag.'
                          : 'A tiny world for your code.'}
                    </h3>
                    <p>
                      {sandbox.status === 'compiling'
                        ? 'TypeScript, React, and your files. All compiled locally.'
                        : 'Your running interface will appear right here.'}
                    </p>
                    {sandbox.status === 'idle' && (
                      <button
                        className="button button-light button-small"
                        onClick={() => launch('preview')}
                      >
                        Start preview
                        <Play size={12} />
                      </button>
                    )}
                  </div>
                )}
                {sandbox.status === 'loading' && (
                  <div className="preview-loading" role="status">
                    <span className="spinner" />
                    Starting the sandbox…
                  </div>
                )}
              </div>
              <div className="preview-footer">
                <span>
                  <span className="status-dot" />
                  {sandbox.status === 'checking'
                    ? 'Playing a scripted session'
                    : 'Isolated from your workspace'}
                </span>
                <span>
                  {sandbox.status === 'preview'
                    ? 'Interactive'
                    : sandbox.status === 'complete'
                      ? 'Check complete'
                      : sandbox.status === 'error'
                        ? 'Needs attention'
                        : 'Local runtime'}
                </span>
              </div>
            </section>
          </div>
          {sandbox.error && (
            <div className="compile-error" role="alert">
              <div>
                <CircleAlert size={16} />
                <strong>Something needs a little attention.</strong>
              </div>
              <pre>{sandbox.error}</pre>
              <button className="tiny-button" onClick={() => launch('preview')}>
                Try preview again <RotateCcw size={12} />
              </button>
            </div>
          )}
          {sandbox.warnings.length > 0 && (
            <details className="compiler-warnings">
              <summary>
                {sandbox.warnings.length} compiler note{sandbox.warnings.length > 1 ? 's' : ''}
              </summary>
              {sandbox.warnings.map((warning, i) => (
                <pre key={i}>{warning}</pre>
              ))}
            </details>
          )}
          <section className="gremlin-panel" aria-label="Preview fault controls">
            <div className="gremlin-panel-heading">
              <div>
                <WandSparkles size={16} />
                <h3>Let the gremlins loose</h3>
                <span>{relevantFaults.filter((f) => gremlins[f]).length} active</span>
              </div>
              <p>Preview controls. Checks always run the full challenge profile.</p>
            </div>
            <div className="gremlin-switches">
              {relevantFaults.map((fault) => {
                const Icon = faultIcons[fault];
                return (
                  <button
                    key={fault}
                    role="switch"
                    aria-checked={gremlins[fault]}
                    className={`gremlin-switch ${gremlins[fault] ? 'on' : ''}`}
                    onClick={() => toggleGremlin(fault)}
                    disabled={!ready || working}
                  >
                    <div>
                      <span className={`gremlin-control-icon ${fault}`}>
                        <Icon size={16} />
                      </span>
                      <span className="switch-track">
                        <span />
                      </span>
                    </div>
                    <strong>{faultDescriptions[fault].title}</strong>
                    <small>{faultDescriptions[fault].description}</small>
                  </button>
                );
              })}
            </div>
          </section>
          {runResult ? (
            <section
              className={`results-panel ${runResult.passed ? 'passed' : 'failed'}`}
              aria-labelledby="results-title"
            >
              <div className="results-summary">
                <div className="result-icon">
                  {runResult.passed ? <CheckCheck size={24} /> : <CircleAlert size={23} />}
                </div>
                <div>
                  <span className="eyebrow">
                    {codeChanged
                      ? 'CODE HAS CHANGED SINCE THIS CHECK'
                      : sandbox.result
                        ? 'CHECK COMPLETE'
                        : 'LAST SAVED CHECK'}
                  </span>
                  <h2 id="results-title">
                    {runResult.passed
                      ? 'Calm in the middle of the chaos.'
                      : 'A loose thread. Let’s follow it.'}
                  </h2>
                  <p>
                    {runResult.checks.filter((check) => check.passed).length} of{' '}
                    {runResult.checks.length} invariants passed · seed <code>{runResult.seed}</code>
                    <button
                      className="inline-icon"
                      onClick={copySeed}
                      aria-label="Copy result seed"
                    >
                      {copied ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  </p>
                </div>
                <button
                  className="tiny-button"
                  onClick={() => {
                    setSeed(runResult.seed);
                    launch('check', runResult.seed);
                  }}
                  disabled={working}
                >
                  <RotateCcw size={13} />
                  Replay seed
                </button>
              </div>
              <div className="check-list">
                {runResult.checks.map((check) => (
                  <div key={check.id} className={`check-row ${check.passed ? 'passed' : 'failed'}`}>
                    <span>
                      {check.passed ? <CircleCheck size={17} /> : <CircleAlert size={17} />}
                    </span>
                    <div>
                      <strong>{check.title}</strong>
                      <p>{check.detail}</p>
                    </div>
                    <span className="check-verdict">{check.passed ? 'PASS' : 'FAIL'}</span>
                  </div>
                ))}
              </div>
              <RunMetrics result={runResult} />
              <div className="results-footer">
                <span>Deterministic faults. Behavior-based verdicts.</span>
                <button
                  className="text-link"
                  disabled={working}
                  onClick={() => {
                    const fresh = randomSeed();
                    setSeed(fresh);
                    launch('check', fresh);
                  }}
                >
                  Try a fresh seed <Shuffle size={12} />
                </button>
              </div>
            </section>
          ) : (
            <div className="first-check-note">
              <FlaskConical size={21} />
              <div>
                <strong>Your first check is a conversation starter.</strong>
                <p>
                  See what breaks, follow the timeline, and make one small fix.{' '}
                  <kbd>Ctrl / ⌘ + Enter</kbd> runs the checks.
                </p>
              </div>
            </div>
          )}
          <Timeline
            events={sandbox.events.length ? sandbox.events : (runResult?.events ?? [])}
            result={sandbox.session?.mode === 'preview' ? null : runResult}
          />
          {hasPassed && (
            <section className="debrief-panel">
              <div className="eyebrow">
                <BookOpen size={13} /> THE DEBRIEF
              </div>
              <h2>What you just made possible.</h2>
              <p>
                <InlineCode text={challenge.debrief.summary} />
              </p>
              {challenge.debrief.sections.map((section, i) => (
                <details key={i} open={i === 0}>
                  <summary>{section.title}</summary>
                  <p>
                    <InlineCode text={section.body} />
                  </p>
                </details>
              ))}
              <div className="takeaways">
                <h3>Take this with you</h3>
                {challenge.debrief.takeaways.map((takeaway, i) => (
                  <p key={i}>
                    <Check size={15} />
                    <InlineCode text={takeaway} />
                  </p>
                ))}
              </div>
              {next && (
                <Link href={`/challenges/${next[0]}`} className="button button-dark">
                  Next: {next[1]}
                  <ArrowRight size={15} />
                </Link>
              )}
            </section>
          )}
        </div>
      </div>
      <Modal
        open={solutionOpen}
        onClose={() => setSolutionOpen(false)}
        title={solutionRevealed ? 'One way through the chaos' : 'A little help from the other side'}
        wide={solutionRevealed}
      >
        {!solutionRevealed ? (
          <div className="solution-intro">
            <Gremlin size={85} />
            <p>
              A reference solution shows one complete approach. You can read it or load it into the
              editor. Your current code will be backed up before it is replaced.
            </p>
            <p className="muted">
              Revealing a solution marks this chapter as assisted. Hints do not affect that label.
            </p>
            <div className="modal-actions">
              <button className="button button-light" onClick={() => setSolutionOpen(false)}>
                Keep exploring
              </button>
              <button
                className="button button-dark"
                onClick={() => {
                  setSolutionRevealed(true);
                  markAssisted(challenge.id);
                }}
              >
                Reveal solution
                <Eye size={15} />
              </button>
            </div>
          </div>
        ) : (
          <>
            <p>
              Read the approach, experiment with it, then test it against a few different seeds.
            </p>
            <div className="solution-file-tabs">
              {filenames(challenge.solution[template].files).map((file) => (
                <button
                  className={solutionFile === file ? 'selected' : ''}
                  key={file}
                  onClick={() => setSolutionFile(file)}
                >
                  {file.split('/').pop()}
                </button>
              ))}
            </div>
            <div className="solution-editor">
              <Editor
                readOnly
                filename={solutionFile}
                value={challenge.solution[template].files[solutionFile] ?? ''}
              />
            </div>
            <div className="modal-actions">
              <button className="button button-light" onClick={() => setSolutionOpen(false)}>
                Close
              </button>
              <button className="button button-dark" onClick={loadSolution}>
                Load reference solution
                <ArrowRight size={14} />
              </button>
            </div>
          </>
        )}
      </Modal>
      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="A fresh start?">
        <p>
          This restores the original {template === 'react' ? 'React' : 'vanilla TypeScript'} starter
          for {challenge.title}. Your current code will be backed up and can be restored from the
          editor toolbar.
        </p>
        <div className="modal-actions">
          <button className="button button-light" onClick={() => setResetOpen(false)}>
            Keep my code
          </button>
          <button className="button button-dark" onClick={resetStarter}>
            Reset starter
            <RotateCcw size={14} />
          </button>
        </div>
      </Modal>
      <Modal open={newFileOpen} onClose={() => setNewFileOpen(false)} title="Make a little room">
        <p>
          Add a TypeScript, JavaScript, CSS, or JSON file. Import it from your entry point or
          another source file.
        </p>
        <label className="form-label">
          File path
          <input
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addFile();
            }}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        {fileError && (
          <p role="alert" className="form-error">
            {fileError}
          </p>
        )}
        <div className="modal-actions">
          <button className="button button-light" onClick={() => setNewFileOpen(false)}>
            Cancel
          </button>
          <button className="button button-dark" onClick={addFile}>
            Add file
            <Plus size={14} />
          </button>
        </div>
      </Modal>
    </>
  );
}
