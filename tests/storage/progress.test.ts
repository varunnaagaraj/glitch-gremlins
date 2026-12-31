import { describe, expect, it } from 'vitest';
import {
  CORRUPT_STORAGE,
  STORAGE_KEY,
  createInitialData,
  exportNotebook,
  mergeImportedData,
  parseImportedData,
  parseRunResult,
  parseSavedData,
  parseSavedProject,
  persistNotebook,
  preserveBackup,
  readNotebook,
  validateSavedData,
  type SavedData,
  type SavedProject,
} from '../../apps/web/lib/saved-data';
import type { RunResult } from '../../apps/web/lib/types';

const project = (label: string): SavedProject => ({
  entry: 'src/main.ts',
  files: { 'src/main.ts': `// ${label}\nexport const answer = 42;` },
});
const run = (): RunResult => ({
  challengeId: 'echo',
  seed: 'gremlin-42',
  passed: false,
  duration: 25,
  checks: [
    {
      id: 'echo-reply',
      title: 'Show a reply',
      passed: false,
      detail: 'No reply was visible.',
      eventId: 'event-1',
    },
  ],
  events: [
    {
      id: 'event-1',
      time: 120,
      lane: 'ui',
      label: 'Violation',
      status: 'error',
      snapshot: '<p>Waiting</p>',
    },
  ],
  metrics: { requests: 1, simulatedMs: 120 },
  completedAt: '2026-12-30T12:00:00.000Z',
});
function notebook(): SavedData {
  return {
    ...createInitialData(),
    projects: { 'echo:react': project('my current work') },
    backups: { 'echo:react': project('a previous version') },
    chapters: { echo: { attempts: 1, passed: false, assisted: false, lastSeed: 'gremlin-42' } },
    tasks: { echo: ['echo-1'] },
    history: [run()],
  };
}

describe('saved notebook decoding', () => {
  it('round-trips editable code, progress, backups, and complete replay data', () => {
    const source = notebook();
    const exported = exportNotebook(source, null);
    expect(exported.filename).toBe('glitch-gremlins-backup.json');
    expect(parseImportedData(JSON.parse(exported.contents))).toEqual(source);
  });

  it('retains only known fields and detaches imported objects from live state', () => {
    const source = notebook();
    Object.assign(source, { arbitrary: { unsafe: true } });
    Object.assign(source.projects['echo:react'], { arbitrary: { unsafe: true } });
    Object.assign(source.history[0].events[0], { arbitrary: { unsafe: true } });
    const decoded = parseSavedData(source)!;
    expect(decoded).not.toHaveProperty('arbitrary');
    expect(decoded.projects['echo:react']).not.toHaveProperty('arbitrary');
    expect(decoded.history[0].events[0]).not.toHaveProperty('arbitrary');
    source.projects['echo:react'].files['src/main.ts'] = 'changed after import';
    source.history[0].checks[0].title = 'changed after import';
    source.tasks.echo.push('echo-2');
    expect(decoded.projects['echo:react'].files['src/main.ts']).toContain('my current work');
    expect(decoded.history[0].checks[0].title).toBe('Show a reply');
    expect(decoded.tasks.echo).toEqual(['echo-1']);
  });

  it.each([
    [
      'a null check',
      (data: any) => {
        data.history[0].checks = [null];
      },
    ],
    [
      'a null event',
      (data: any) => {
        data.history[0].events = [null];
      },
    ],
    [
      'an unknown lane',
      (data: any) => {
        data.history[0].events[0].lane = 'unexpected';
      },
    ],
    [
      'an object disguised as a lane',
      (data: any) => {
        data.history[0].events[0].lane = { toString: () => 'ui' };
      },
    ],
    [
      'an unknown status',
      (data: any) => {
        data.history[0].events[0].status = 'unexpected';
      },
    ],
    [
      'a NaN timeline time',
      (data: any) => {
        data.history[0].events[0].time = NaN;
      },
    ],
    [
      'an infinite timeline time',
      (data: any) => {
        data.history[0].events[0].time = Infinity;
      },
    ],
    [
      'a negative timeline time',
      (data: any) => {
        data.history[0].events[0].time = -1;
      },
    ],
    [
      'a missing duration',
      (data: any) => {
        delete data.history[0].duration;
      },
    ],
    [
      'a nonfinite duration',
      (data: any) => {
        data.history[0].duration = Infinity;
      },
    ],
    [
      'a malformed metric',
      (data: any) => {
        data.history[0].metrics.requests = { count: 1 };
      },
    ],
    [
      'a nonfinite metric',
      (data: any) => {
        data.history[0].metrics.requests = NaN;
      },
    ],
    [
      'an invalid timestamp',
      (data: any) => {
        data.history[0].completedAt = 'not a date';
      },
    ],
    [
      'a missing timestamp',
      (data: any) => {
        delete data.history[0].completedAt;
      },
    ],
    [
      'an unknown chapter route',
      (data: any) => {
        data.history[0].challengeId = '../../settings';
      },
    ],
    [
      'a false pass with failed checks',
      (data: any) => {
        data.history[0].passed = true;
      },
    ],
    [
      'duplicate event IDs',
      (data: any) => {
        data.history[0].events.push({ ...data.history[0].events[0] });
      },
    ],
    [
      'duplicate invariant IDs',
      (data: any) => {
        data.history[0].checks.push({ ...data.history[0].checks[0] });
      },
    ],
  ] as const)('rejects history containing %s before the UI sees it', (_name, corrupt) => {
    const data = notebook();
    corrupt(data);
    expect(parseSavedData(data)).toBeNull();
    expect(parseRunResult(data.history[0])).toBeNull();
  });

  it.each([
    [
      'negative attempts',
      (data: any) => {
        data.chapters.echo.attempts = -1;
      },
    ],
    [
      'fractional attempts',
      (data: any) => {
        data.chapters.echo.attempts = 1.5;
      },
    ],
    [
      'nonfinite attempts',
      (data: any) => {
        data.chapters.echo.attempts = Infinity;
      },
    ],
    [
      'a malformed chapter date',
      (data: any) => {
        data.chapters.echo.completedAt = {};
      },
    ],
    [
      'an unknown task',
      (data: any) => {
        data.tasks.echo = ['missing-task'];
      },
    ],
    [
      'duplicate task checkmarks',
      (data: any) => {
        data.tasks.echo = ['echo-1', 'echo-1'];
      },
    ],
    [
      'a missing motion setting',
      (data: any) => {
        delete data.reducedMotion;
      },
    ],
    [
      'an unknown last chapter',
      (data: any) => {
        data.lastChapter = 'not-a-chapter';
      },
    ],
    [
      'a prototype-shaped project key',
      (data: any) => {
        data.projects = JSON.parse('{"__proto__":{"entry":"main.ts","files":{"main.ts":""}}}');
      },
    ],
  ] as const)('rejects invalid progress: %s', (_name, corrupt) => {
    const data = notebook();
    corrupt(data);
    expect(validateSavedData(data)).toBe(false);
  });

  it('rejects projects that cannot safely be opened or passed to the compiler', () => {
    expect(parseSavedProject({ entry: 'src/missing.ts', files: { 'src/main.ts': '' } })).toBeNull();
    expect(parseSavedProject({ entry: 'src/main.ts', files: {} })).toBeNull();
    expect(parseSavedProject({ entry: '../main.ts', files: { '../main.ts': '' } })).toBeNull();
    expect(
      parseSavedProject({ entry: 'src/main.ts', files: { 'src/main.ts': { code: 'unsafe' } } }),
    ).toBeNull();
    expect(
      parseSavedProject({ entry: 'src/main.ts', files: { 'src/main.ts': 'é'.repeat(500_001) } }),
    ).toBeNull();
    const files = Object.fromEntries(
      Array.from({ length: 41 }, (_, index) => [`file${index}.ts`, '']),
    );
    expect(parseSavedProject({ entry: 'file0.ts', files })).toBeNull();
  });
});

describe('import preserves previous source versions', () => {
  it('keeps imported projects active and current projects in their restore slots', () => {
    const current = notebook();
    current.projects['last-word:vanilla'] = project('current search');
    const imported = notebook();
    imported.projects['echo:react'] = project('imported work');
    imported.backups['echo:react'] = project('imported backup');
    const currentBefore = JSON.stringify(current);
    const importedBefore = JSON.stringify(imported);
    const result = mergeImportedData(current, imported);
    expect(result.projects['echo:react']).toEqual(imported.projects['echo:react']);
    expect(result.backups['echo:react']).toEqual(current.projects['echo:react']);
    expect(result.backups['last-word:vanilla']).toEqual(current.projects['last-word:vanilla']);
    expect(Object.values(result.backups)).toEqual(
      expect.arrayContaining([
        current.projects['echo:react'],
        current.backups['echo:react'],
        imported.backups['echo:react'],
      ]),
    );
    expect(parseSavedData(result)).toEqual(result);
    expect(JSON.stringify(current)).toBe(currentBefore);
    expect(JSON.stringify(imported)).toBe(importedBefore);
  });

  it('retains both versions when an existing archived name also collides', () => {
    const current = createInitialData();
    current.backups['echo:react:backup-1'] = project('local archive');
    const imported = createInitialData();
    imported.backups['echo:react:backup-1'] = project('imported archive');
    const result = mergeImportedData(current, imported);
    expect(Object.values(result.backups)).toEqual(
      expect.arrayContaining([project('local archive'), project('imported archive')]),
    );
    expect(parseSavedData(result)).not.toBeNull();
  });

  it('does not create redundant versions for unchanged source', () => {
    const source = project('unchanged');
    const backups = { 'echo:react': source };
    expect(
      preserveBackup(backups, 'echo:react', { entry: source.entry, files: { ...source.files } }),
    ).toEqual(backups);
    const next = preserveBackup(
      preserveBackup(backups, 'echo:react', project('new work')),
      'echo:react',
      source,
    );
    const again = preserveBackup(next, 'echo:react', project('new work'));
    expect(Object.keys(again)).toHaveLength(3);
  });

  it('rejects an over-capacity merge without mutating either notebook', () => {
    const imported = createInitialData();
    imported.backups['echo:react'] = project('base');
    for (let index = 1; index < 100; index++)
      imported.backups[`echo:react:backup-${index}`] = project(`archive ${index}`);
    const current = createInitialData();
    current.projects['echo:react'] = project('still recoverable');
    const before = JSON.stringify(imported);
    expect(() => mergeImportedData(current, imported)).toThrow('100 code backups');
    expect(JSON.stringify(imported)).toBe(before);
    expect(current.projects['echo:react']).toEqual(project('still recoverable'));
  });
});

describe('damaged and unavailable storage', () => {
  it.each(['{broken json', JSON.stringify({ ...notebook(), history: [{ checks: [null] }] }), ''])(
    'keeps damaged stored bytes for recovery',
    (raw) => {
      const loaded = readNotebook({ getItem: (key) => (key === STORAGE_KEY ? raw : null) });
      expect(loaded.error).toBe(CORRUPT_STORAGE);
      expect(loaded.damagedRaw).toBe(raw);
      expect(loaded.data).toEqual(createInitialData());
      const currentWork = notebook();
      const exported = exportNotebook(currentWork, loaded.damagedRaw);
      const payload = JSON.parse(exported.contents);
      expect(exported.filename).toBe('glitch-gremlins-recovery.json');
      expect(payload.originalStorage).toBe(raw);
      expect(parseImportedData(payload)).toEqual(currentWork);
    },
  );

  it('reports unavailable storage without inventing persisted progress', () => {
    const loaded = readNotebook({
      getItem: () => {
        throw new Error('SecurityError');
      },
    });
    expect(loaded.error).toContain('storage is unavailable');
    expect(loaded.damagedRaw).toBeNull();
    expect(loaded.data).toEqual(createInitialData());
  });

  it('reports quota failures and leaves the latest work exportable', () => {
    const current = notebook();
    expect(
      persistNotebook(
        {
          setItem: () => {
            throw new Error('QuotaExceededError');
          },
        },
        current,
      ),
    ).toBe(false);
    const exported = exportNotebook(current, null);
    expect(parseImportedData(JSON.parse(exported.contents))).toEqual(current);
    const values = new Map<string, string>();
    expect(
      persistNotebook(
        {
          setItem: (key, value) => {
            values.set(key, value);
          },
        },
        current,
      ),
    ).toBe(true);
    expect(parseSavedData(JSON.parse(values.get(STORAGE_KEY)!))).toEqual(current);
  });
});
