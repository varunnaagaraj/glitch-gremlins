import * as Babel from '@babel/standalone';

/**
 * Protect common accidental non-yielding loops and recursion. This is a
 * cooperative development guard, not a security boundary for hostile code.
 * Instrument only learner modules; the vetted React vendor stays untouched.
 */
export function instrumentSource(source: string, filename: string): string {
  const result = Babel.transform(source, {
    filename,
    sourceType: 'module',
    sourceMaps: false,
    compact: false,
    retainLines: true,
    parserOpts: {
      plugins:
        filename.endsWith('.tsx') || filename.endsWith('.jsx')
          ? ['typescript', 'jsx']
          : ['typescript'],
    },
    plugins: [
      function loopGuardPlugin(api: any) {
        const t = api.types;
        const statement = () =>
          t.expressionStatement(
            t.callExpression(
              t.memberExpression(t.identifier('globalThis'), t.identifier('__ggGuard')),
              [],
            ),
          );
        return {
          name: 'glitch-gremlins-execution-guard',
          visitor: {
            Loop(path: any) {
              const body = path.get('body');
              if (body.isBlockStatement()) body.unshiftContainer('body', statement());
              else body.replaceWith(t.blockStatement([statement(), body.node]));
            },
            Function(path: any) {
              const body = path.get('body');
              if (!body.node) return;
              if (body.isBlockStatement()) body.unshiftContainer('body', statement());
              else body.replaceWith(t.blockStatement([statement(), t.returnStatement(body.node)]));
            },
          },
        };
      },
    ],
  });
  return result.code || source;
}

/** The runner normally owns the guard. This fallback keeps compiled exports usable. */
export const guardPrelude = `
if (typeof globalThis.__ggGuard !== 'function') {
  globalThis.__ggGuard = (() => {
    const now = performance.now.bind(performance);
    const later = globalThis.setTimeout.bind(globalThis);
    let active = false, deadline = 0, calls = 0;
    return () => {
      if (!active) {
        active = true; deadline = now() + 300; calls = 0;
        later(() => { active = false; }, 0);
      }
      if (++calls > 250000 || now() > deadline) {
        throw new Error('Execution paused: your code did not yield. Check for an infinite loop or unbounded recursion.');
      }
    };
  })();
}
`;
