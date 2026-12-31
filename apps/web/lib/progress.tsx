'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { RunResult } from './types';
import {
  CORRUPT_STORAGE,
  MAX_IMPORT_BYTES,
  STORAGE_FAILURE,
  createInitialData,
  exportNotebook,
  isChapterId,
  isProjectKey,
  isTaskId,
  mergeImportedData,
  parseImportedData,
  parseRunResult,
  parseSavedProject,
  persistNotebook,
  preserveBackup,
  readNotebook,
  type SavedData,
  type SavedProject,
} from './saved-data';

export type { SavedProject, ChapterProgress, SavedData } from './saved-data';
export { validateSavedData } from './saved-data';

type ProgressContextValue = {
  data: SavedData;
  ready: boolean;
  storageError: string | null;
  saveProject: (key: string, project: SavedProject) => boolean;
  backupProject: (key: string, project: SavedProject) => boolean;
  markAssisted: (id: string) => void;
  recordResult: (result: RunResult, assisted: boolean) => void;
  toggleTask: (chapter: string, task: string) => void;
  visitChapter: (id: string) => void;
  exportProgress: () => void;
  importProgress: (file: File) => Promise<void>;
  resetProgress: () => boolean;
};
const Context = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SavedData>(createInitialData);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const current = useRef(data);
  const initialized = useRef(false);
  const damagedRaw = useRef<string | null>(null);
  const currentError = useRef<string | null>(null);

  const reportError = useCallback((message: string | null) => {
    currentError.current = message;
    setStorageError(message);
  }, []);

  const initialize = useCallback(() => {
    if (initialized.current) return;
    initialized.current = true;
    try {
      const loaded = readNotebook(window.localStorage);
      current.current = loaded.data;
      damagedRaw.current = loaded.damagedRaw;
      setData(loaded.data);
      reportError(loaded.error);
    } catch {
      // Accessing window.localStorage itself may throw in restricted browsers.
      reportError(
        'Browser storage is unavailable. Keep this tab open and export your work before leaving.',
      );
    }
    setReady(true);
  }, [reportError]);

  useEffect(initialize, [initialize]);

  const update = useCallback(
    (
      change: (previous: SavedData) => SavedData,
      replaceDamaged = false,
    ): { applied: boolean; persisted: boolean } => {
      initialize();
      let next: SavedData;
      try {
        next = change(current.current);
      } catch (error) {
        reportError(
          error instanceof Error
            ? error.message
            : 'This change could not be saved. Your previous work is unchanged.',
        );
        return { applied: false, persisted: false };
      }
      if (next === current.current)
        return { applied: true, persisted: currentError.current === null };

      // Keep successive calls (backup, replace, mark assisted) ordered without
      // performing browser writes or state updates inside a React state updater.
      current.current = next;
      setData(next);
      if (damagedRaw.current !== null && !replaceDamaged) {
        reportError(CORRUPT_STORAGE);
        return { applied: true, persisted: false };
      }
      let persisted = false;
      try {
        persisted = persistNotebook(window.localStorage, next);
      } catch {
        /* unavailable getter */
      }
      if (persisted) {
        damagedRaw.current = null;
        reportError(null);
      } else {
        reportError(STORAGE_FAILURE);
      }
      return { applied: true, persisted };
    },
    [initialize, reportError],
  );

  const saveProject = useCallback(
    (key: string, project: SavedProject) => {
      const safe = isProjectKey(key) ? parseSavedProject(project) : null;
      if (!safe) {
        reportError(
          'This project was not saved. Use an existing entry file, at most 40 supported source files, and no more than 1 MB of source. Your previous project is unchanged.',
        );
        return false;
      }
      return update((previous) => ({
        ...previous,
        projects: { ...previous.projects, [key]: safe },
      })).applied;
    },
    [reportError, update],
  );

  const backupProject = useCallback(
    (key: string, project: SavedProject) => {
      const safe = isProjectKey(key) ? parseSavedProject(project) : null;
      if (!safe) {
        reportError('The code backup could not be created. Your previous project is unchanged.');
        return false;
      }
      return update((previous) => ({
        ...previous,
        backups: preserveBackup(previous.backups, key, safe),
      })).applied;
    },
    [reportError, update],
  );

  const markAssisted = useCallback(
    (id: string) => {
      if (!isChapterId(id)) return;
      update((previous) =>
        previous.chapters[id]?.assisted
          ? previous
          : {
              ...previous,
              chapters: {
                ...previous.chapters,
                [id]: {
                  ...(previous.chapters[id] ?? { attempts: 0, passed: false }),
                  assisted: true,
                },
              },
            },
      );
    },
    [update],
  );

  const recordResult = useCallback(
    (result: RunResult, assisted: boolean) => {
      const safe = parseRunResult(result);
      if (!safe) {
        reportError(
          'This check returned an invalid result, so it was not added to your notebook. Your source code and previous progress are unchanged.',
        );
        return;
      }
      update((previous) => {
        const old = previous.chapters[safe.challengeId];
        const completedAt = safe.passed ? safe.completedAt : old?.completedAt;
        return {
          ...previous,
          history: [safe, ...previous.history].slice(0, 24),
          chapters: {
            ...previous.chapters,
            [safe.challengeId]: {
              attempts: Math.min((old?.attempts ?? 0) + 1, Number.MAX_SAFE_INTEGER),
              passed: Boolean(old?.passed || safe.passed),
              assisted: Boolean(old?.assisted || assisted === true),
              lastSeed: safe.seed,
              ...(completedAt ? { completedAt } : {}),
            },
          },
        };
      });
    },
    [reportError, update],
  );

  const toggleTask = useCallback(
    (chapter: string, task: string) => {
      if (!isTaskId(chapter, task)) return;
      update((previous) => {
        const tasks = previous.tasks[chapter] ?? [];
        return {
          ...previous,
          tasks: {
            ...previous.tasks,
            [chapter]: tasks.includes(task) ? tasks.filter((id) => id !== task) : [...tasks, task],
          },
        };
      });
    },
    [update],
  );

  const visitChapter = useCallback(
    (id: string) => {
      if (isChapterId(id))
        update((previous) =>
          previous.lastChapter === id ? previous : { ...previous, lastChapter: id },
        );
    },
    [update],
  );

  const exportProgress = useCallback(() => {
    initialize();
    const exported = exportNotebook(current.current, damagedRaw.current);
    const url = URL.createObjectURL(new Blob([exported.contents], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = exported.filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [initialize]);

  const importProgress = useCallback(
    async (file: File) => {
      if (file.size > MAX_IMPORT_BYTES)
        throw new Error('Choose a Glitch Gremlins backup smaller than 15 MB.');
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error('This file is not valid JSON. Choose a Glitch Gremlins backup.');
      }
      const imported = parseImportedData(parsed);
      if (!imported)
        throw new Error(
          'This backup has an unsupported or damaged project, result, timestamp, or progress field. Your current notebook has not been replaced.',
        );
      // Read current.current after file I/O so edits made during import are retained.
      const result = update((previous) => mergeImportedData(previous, imported), true);
      if (!result.applied)
        throw new Error(
          currentError.current || 'The backup could not be imported. Your notebook is unchanged.',
        );
      if (!result.persisted)
        throw new Error(
          'The backup is open in this tab, but browser storage could not save it. Export your work before leaving; the old saved notebook may return after reload.',
        );
    },
    [update],
  );

  const resetProgress = useCallback(() => update(createInitialData, true).persisted, [update]);

  return (
    <Context.Provider
      value={{
        data,
        ready,
        storageError,
        saveProject,
        backupProject,
        markAssisted,
        recordResult,
        toggleTask,
        visitChapter,
        exportProgress,
        importProgress,
        resetProgress,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useProgress() {
  const value = useContext(Context);
  if (!value) throw new Error('ProgressProvider is required');
  return value;
}
