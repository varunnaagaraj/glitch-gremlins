import { chapterContent } from '../../../packages/curriculum/src/content';
import type { ChallengeId } from '../../../packages/curriculum/src/types';
import type { CheckResult, RunResult, TimelineEvent } from './types';

export type SavedProject = { entry: string; files: Record<string, string> };
export type ChapterProgress = {
  attempts: number;
  passed: boolean;
  assisted: boolean;
  lastSeed?: string;
  completedAt?: string;
};
export type SavedData = {
  version: 1;
  projects: Record<string, SavedProject>;
  backups: Record<string, SavedProject>;
  chapters: Record<string, ChapterProgress>;
  tasks: Record<string, string[]>;
  history: RunResult[];
  lastChapter: string;
  reducedMotion: boolean;
};

export const STORAGE_KEY = 'glitch-gremlins:v1';
export const MAX_IMPORT_BYTES = 15_000_000;
const MAX_BACKUPS = 100;
const ids = new Set(chapterContent.map((chapter) => chapter.id));
const tasksByChapter = new Map(
  chapterContent.map((chapter) => [chapter.id, new Set(chapter.tasks.map((task) => task.id))]),
);
const hasOwn = (object: object, key: PropertyKey) =>
  Object.prototype.hasOwnProperty.call(object, key);

export function createInitialData(): SavedData {
  return {
    version: 1,
    projects: {},
    backups: {},
    chapters: {},
    tasks: {},
    history: [],
    lastChapter: 'echo',
    reducedMotion: false,
  };
}

function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function text(value: unknown, max = 10_000): value is string {
  return typeof value === 'string' && value.length <= max;
}
function finite(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= Number.MAX_SAFE_INTEGER
  );
}
function nonnegative(value: unknown): value is number {
  return finite(value) && value >= 0;
}
function timestamp(value: unknown): value is string {
  return (
    text(value, 40) &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}
export function isChapterId(value: unknown): value is ChallengeId {
  return typeof value === 'string' && ids.has(value as ChallengeId);
}
export function isTaskId(chapter: string, task: string): boolean {
  return isChapterId(chapter) && !!tasksByChapter.get(chapter)?.has(task);
}
export function isProjectKey(value: string): boolean {
  const parts = value.split(':');
  return (
    parts.length === 2 && isChapterId(parts[0]) && (parts[1] === 'react' || parts[1] === 'vanilla')
  );
}
function isBackupKey(value: string): boolean {
  return (
    isProjectKey(value) ||
    (/:backup-[1-9]\d*$/.test(value) && isProjectKey(value.replace(/:backup-\d+$/, '')))
  );
}
function filename(value: unknown): value is string {
  return (
    text(value, 240) &&
    /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:ts|tsx|js|jsx|css|json)$/.test(value) &&
    !value.includes('..')
  );
}

/** Decode into fresh, known fields; never retain arbitrary properties from imports. */
export function parseSavedProject(value: unknown): SavedProject | null {
  if (
    !record(value) ||
    !filename(value.entry) ||
    !/\.(?:ts|tsx|js|jsx)$/.test(value.entry) ||
    !record(value.files)
  )
    return null;
  const files = Object.entries(value.files);
  if (!files.length || files.length > 40 || !hasOwn(value.files, value.entry)) return null;
  let bytes = 0;
  const encoder = new TextEncoder();
  for (const [name, source] of files) {
    if (!filename(name) || typeof source !== 'string') return null;
    bytes += encoder.encode(source).length;
    if (bytes > 1_000_000) return null;
  }
  return { entry: value.entry, files: Object.fromEntries(files) as Record<string, string> };
}

function parseCheck(value: unknown): CheckResult | null {
  if (
    !record(value) ||
    !text(value.id, 200) ||
    !value.id ||
    !text(value.title, 2000) ||
    typeof value.passed !== 'boolean' ||
    !text(value.detail, 100_000) ||
    (value.eventId !== undefined && !text(value.eventId, 200))
  )
    return null;
  return {
    id: value.id,
    title: value.title,
    passed: value.passed,
    detail: value.detail,
    ...(value.eventId !== undefined ? { eventId: value.eventId as string } : {}),
  };
}
function parseEvent(value: unknown): TimelineEvent | null {
  if (
    !record(value) ||
    !text(value.id, 200) ||
    !value.id ||
    !nonnegative(value.time) ||
    typeof value.lane !== 'string' ||
    !['user', 'network', 'ui', 'system'].includes(value.lane) ||
    !text(value.label, 2000) ||
    typeof value.status !== 'string' ||
    !['info', 'success', 'error', 'pending'].includes(value.status)
  )
    return null;
  if (
    (value.detail !== undefined && !text(value.detail, 100_000)) ||
    (value.snapshot !== undefined && !text(value.snapshot, 40_000))
  )
    return null;
  return {
    id: value.id,
    time: value.time,
    lane: value.lane as TimelineEvent['lane'],
    label: value.label,
    status: value.status as TimelineEvent['status'],
    ...(value.detail !== undefined ? { detail: value.detail as string } : {}),
    ...(value.snapshot !== undefined ? { snapshot: value.snapshot as string } : {}),
  };
}

export function parseRunResult(value: unknown): RunResult | null {
  if (
    !record(value) ||
    !isChapterId(value.challengeId) ||
    !text(value.seed, 64) ||
    typeof value.passed !== 'boolean' ||
    !nonnegative(value.duration) ||
    !timestamp(value.completedAt)
  )
    return null;
  if (
    !Array.isArray(value.checks) ||
    value.checks.length > 64 ||
    !Array.isArray(value.events) ||
    value.events.length > 3000 ||
    !record(value.metrics)
  )
    return null;
  const checks = value.checks.map(parseCheck);
  const events = value.events.map(parseEvent);
  if (checks.some((check) => !check) || events.some((event) => !event)) return null;
  if (value.passed && (!checks.length || checks.some((check) => !check?.passed))) return null;
  const eventIds = events.map((event) => event!.id);
  if (new Set(eventIds).size !== eventIds.length) return null;
  const checkIds = checks.map((check) => check!.id);
  if (new Set(checkIds).size !== checkIds.length) return null;
  const metrics = Object.entries(value.metrics);
  if (
    metrics.length > 64 ||
    metrics.some(
      ([name, metric]) =>
        !/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(name) ||
        ['__proto__', 'prototype', 'constructor'].includes(name) ||
        !finite(metric),
    )
  )
    return null;
  return {
    challengeId: value.challengeId,
    seed: value.seed,
    passed: value.passed,
    checks: checks as CheckResult[],
    events: events as TimelineEvent[],
    duration: value.duration,
    metrics: Object.fromEntries(metrics) as Record<string, number>,
    completedAt: value.completedAt,
  };
}

function parseProjects(value: unknown, backups: boolean): Record<string, SavedProject> | null {
  if (!record(value) || Object.keys(value).length > (backups ? MAX_BACKUPS : ids.size * 2))
    return null;
  const entries: [string, SavedProject][] = [];
  for (const [key, source] of Object.entries(value)) {
    if (!(backups ? isBackupKey(key) : isProjectKey(key))) return null;
    const project = parseSavedProject(source);
    if (!project) return null;
    entries.push([key, project]);
  }
  return Object.fromEntries(entries);
}

export function parseSavedData(value: unknown): SavedData | null {
  if (
    !record(value) ||
    value.version !== 1 ||
    !record(value.chapters) ||
    !record(value.tasks) ||
    !Array.isArray(value.history) ||
    value.history.length > 24 ||
    !isChapterId(value.lastChapter) ||
    typeof value.reducedMotion !== 'boolean'
  )
    return null;
  const projects = parseProjects(value.projects, false);
  const backups = parseProjects(value.backups, true);
  if (!projects || !backups) return null;
  const chapters: [string, ChapterProgress][] = [];
  for (const [id, chapter] of Object.entries(value.chapters)) {
    if (
      !isChapterId(id) ||
      !record(chapter) ||
      !Number.isSafeInteger(chapter.attempts) ||
      !nonnegative(chapter.attempts) ||
      typeof chapter.passed !== 'boolean' ||
      typeof chapter.assisted !== 'boolean'
    )
      return null;
    if (
      (chapter.lastSeed !== undefined && !text(chapter.lastSeed, 64)) ||
      (chapter.completedAt !== undefined && !timestamp(chapter.completedAt))
    )
      return null;
    chapters.push([
      id,
      {
        attempts: chapter.attempts,
        passed: chapter.passed,
        assisted: chapter.assisted,
        ...(chapter.lastSeed !== undefined ? { lastSeed: chapter.lastSeed as string } : {}),
        ...(chapter.completedAt !== undefined
          ? { completedAt: chapter.completedAt as string }
          : {}),
      },
    ]);
  }
  const tasks: [string, string[]][] = [];
  for (const [id, done] of Object.entries(value.tasks)) {
    if (
      !isChapterId(id) ||
      !Array.isArray(done) ||
      !done.every((task) => typeof task === 'string' && isTaskId(id, task)) ||
      new Set(done).size !== done.length
    )
      return null;
    tasks.push([id, [...done] as string[]]);
  }
  const history = value.history.map(parseRunResult);
  if (history.some((run) => !run)) return null;
  return {
    version: 1,
    projects,
    backups,
    chapters: Object.fromEntries(chapters),
    tasks: Object.fromEntries(tasks),
    history: history as RunResult[],
    lastChapter: value.lastChapter,
    reducedMotion: value.reducedMotion,
  };
}

export function validateSavedData(value: unknown): value is SavedData {
  return parseSavedData(value) !== null;
}

function sameProject(a: SavedProject, b: SavedProject): boolean {
  const names = Object.keys(a.files);
  return (
    a.entry === b.entry &&
    names.length === Object.keys(b.files).length &&
    names.every((name) => hasOwn(b.files, name) && a.files[name] === b.files[name])
  );
}

/** Keep the current restore slot and archive a displaced version instead of losing it. */
export function preserveBackup(
  backups: Record<string, SavedProject>,
  key: string,
  project: SavedProject,
): Record<string, SavedProject> {
  const next = { ...backups };
  const previous = next[key];
  if (previous && sameProject(previous, project)) return next;
  if (previous) {
    const base = key.replace(/:backup-\d+$/, '');
    const alreadyArchived = Object.entries(next).some(
      ([name, source]) =>
        name !== key && name.startsWith(`${base}:backup-`) && sameProject(source, previous),
    );
    if (!alreadyArchived) {
      let index = 1;
      while (hasOwn(next, `${base}:backup-${index}`)) index++;
      next[`${base}:backup-${index}`] = previous;
    }
  }
  next[key] = { entry: project.entry, files: { ...project.files } };
  if (Object.keys(next).length > MAX_BACKUPS)
    throw new Error(
      'This would exceed 100 code backups. Export your notebook before clearing older work.',
    );
  return next;
}

export function mergeImportedData(current: SavedData, imported: SavedData): SavedData {
  let backups = { ...imported.backups };
  for (const [key, project] of Object.entries(current.backups))
    backups = preserveBackup(backups, key, project);
  // Pre-import working code owns the plain restore slot used by the workbench.
  for (const [key, project] of Object.entries(current.projects))
    backups = preserveBackup(backups, key, project);
  return { ...imported, backups };
}

export type StorageReader = Pick<Storage, 'getItem'>;
export type StorageWriter = Pick<Storage, 'setItem'>;
export const STORAGE_FAILURE =
  'Your latest changes are in memory. Storage is full or unavailable; export your work to keep it.';
export const CORRUPT_STORAGE =
  'Your saved notebook could not be read and has been kept unchanged. New work stays in this tab. Export a recovery backup before importing or resetting.';

export function readNotebook(storage: StorageReader): {
  data: SavedData;
  damagedRaw: string | null;
  error: string | null;
} {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: createInitialData(),
      damagedRaw: null,
      error:
        'Browser storage is unavailable. Keep this tab open and export your work before leaving.',
    };
  }
  if (raw === null) return { data: createInitialData(), damagedRaw: null, error: null };
  try {
    const data = parseSavedData(JSON.parse(raw));
    if (data) return { data, damagedRaw: null, error: null };
  } catch {
    /* Keep the unreadable bytes for a recovery export. */
  }
  return { data: createInitialData(), damagedRaw: raw, error: CORRUPT_STORAGE };
}

export function persistNotebook(storage: StorageWriter, data: SavedData): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function exportNotebook(
  data: SavedData,
  damagedRaw: string | null,
): { filename: string; contents: string } {
  return damagedRaw === null
    ? { filename: 'glitch-gremlins-backup.json', contents: JSON.stringify(data, null, 2) }
    : {
        filename: 'glitch-gremlins-recovery.json',
        contents: JSON.stringify(
          {
            format: 'glitch-gremlins-recovery',
            version: 1,
            current: data,
            originalStorage: damagedRaw,
          },
          null,
          2,
        ),
      };
}

export function parseImportedData(value: unknown): SavedData | null {
  if (
    record(value) &&
    value.format === 'glitch-gremlins-recovery' &&
    value.version === 1 &&
    typeof value.originalStorage === 'string'
  )
    return parseSavedData(value.current);
  return parseSavedData(value);
}
