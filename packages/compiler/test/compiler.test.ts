import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { createBuildOptions, normalizePath, outputFromBuild } from '../src/project';
import { instrumentSource } from '../src/instrument';

async function compile(files: Record<string, string>, entry = 'main.ts') {
  return outputFromBuild(await build(createBuildOptions({ entry, files })));
}

describe('local multi-file compiler', () => {
  it('bundles and executes relative TypeScript imports', async () => {
    const output = await compile({
      'main.ts': `import { twice } from './lib/math'; (globalThis as any).answer = twice(21);`,
      'lib/math.ts': `export function twice(value: number): number { return value * 2; }`,
    });
    const context = { performance, setTimeout, answer: 0 };
    runInNewContext(output.code, context);
    expect(context.answer).toBe(42);
    expect(output.warnings).toEqual([]);
  });

  it('handles TSX, React imports, local CSS, and JSON without package downloads', async () => {
    const output = await compile(
      {
        'main.tsx': `import React from 'react'; import { createRoot } from 'react-dom/client'; import './style.css'; import data from './data.json'; createRoot(document.getElementById('root')!).render(<main>{data.title}</main>);`,
        'style.css': 'main { color: rebeccapurple; }',
        'data.json': '{"title":"Local only"}',
      },
      'main.tsx',
    );
    expect(output.code).toContain('__GG_VENDOR__');
    expect(output.code).toContain('Local only');
    expect(output.css).toContain('rebeccapurple');
    expect(output.code).not.toContain('https://');
  });

  it('rejects third-party package and network imports with an actionable error', async () => {
    await expect(
      compile({ 'main.ts': `import thing from 'not-installed'; console.log(thing);` }),
    ).rejects.toThrow('not included');
    await expect(compile({ 'main.ts': `import 'https://example.com/track.js';` })).rejects.toThrow(
      'not included',
    );
  });

  it('tracks React roots so modeled reloads can run effect cleanup', async () => {
    const output = await compile({
      'main.ts': `import { createRoot, hydrateRoot } from 'react-dom/client'; createRoot({} as Element); hydrateRoot({} as Element, null);`,
    });
    const mounted = { unmount() {} };
    const hydrated = { unmount() {} };
    const context = {
      performance,
      setTimeout,
      __GG_VENDOR__: { ReactDOMClient: { createRoot: () => mounted, hydrateRoot: () => hydrated } },
      __ggReactRoots: new Set(),
    };
    runInNewContext(output.code, context);
    expect(context.__ggReactRoots).toEqual(new Set([mounted, hydrated]));
  });

  it('rejects missing files and project traversal', async () => {
    await expect(compile({ 'main.ts': `import './missing';` })).rejects.toThrow('Cannot find');
    expect(() => normalizePath('../../escape.ts')).toThrow('inside your project');
  });

  it('rejects oversized or ambiguous projects', () => {
    expect(() =>
      createBuildOptions({ entry: 'main.ts', files: { 'main.ts': ' '.repeat(1_000_001) } }),
    ).toThrow('1 MB');
    expect(() =>
      createBuildOptions({ entry: 'main.ts', files: { 'main.ts': '', './main.ts': '' } }),
    ).toThrow('Two files');
  });

  it('keeps syntax diagnostics tied to learner filenames', async () => {
    await expect(compile({ 'main.ts': 'const broken = ;' })).rejects.toThrow('main.ts');
  });
});

describe('execution instrumentation', () => {
  it('instruments bare loop bodies and expression-bodied functions', () => {
    const code = instrumentSource(
      'const add = (n: number) => n + 1; for (let n = 0; n < 3; n++) add(n);',
      'main.ts',
    );
    expect(code.match(/__ggGuard/g)?.length).toBe(2);
  });

  it('stops a synchronous infinite loop before the VM safety timeout', async () => {
    const output = await compile({ 'main.ts': 'while (true) { /* accidental loop */ }' });
    expect(() =>
      runInNewContext(output.code, { performance, setTimeout }, { timeout: 2_000 }),
    ).toThrow('Execution paused');
  });

  it('allows ordinary bounded work', async () => {
    const output = await compile({
      'main.ts': `let total = 0; for (let n = 0; n < 100; n++) total += n; (globalThis as any).answer = total;`,
    });
    const context = { performance, setTimeout, answer: 0 };
    runInNewContext(output.code, context);
    expect(context.answer).toBe(4950);
  });
});
