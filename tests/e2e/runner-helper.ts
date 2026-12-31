import { build } from 'esbuild';
import type { Page } from '@playwright/test';
import { challenges } from '../../packages/curriculum/src/index';
import type { ChallengeId, Template } from '../../packages/curriculum/src/types';
import { createBuildOptions, outputFromBuild } from '../../packages/compiler/src/project';
import type { RunResult } from '../../packages/engine/src/types';

type Program = { code: string; css: string };
const compiled = new Map<string, Promise<Program>>();

export function compileChallenge(
  id: ChallengeId,
  template: Template,
  kind: 'starter' | 'solution',
): Promise<Program> {
  const key = `${id}:${template}:${kind}`;
  if (!compiled.has(key)) {
    const challenge = challenges.find((item) => item.id === id)!;
    compiled.set(
      key,
      build(createBuildOptions(challenge[kind][template]))
        .then(outputFromBuild)
        .then((result) => ({ code: result.code, css: result.css })),
    );
  }
  return compiled.get(key)!;
}

export async function executeProgram(
  page: Page,
  id: ChallengeId,
  program: Program,
  seed: string,
): Promise<RunResult> {
  const runnerUrl = process.env.RUNNER_URL || 'http://127.0.0.1:3001';
  return page.evaluate(
    ({ id, program, seed, runnerUrl }) =>
      new Promise<RunResult>((resolve, reject) => {
        const iframe = document.createElement('iframe');
        iframe.title = 'Isolated learner execution';
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms');
        iframe.style.width = '900px';
        iframe.style.height = '700px';
        const sessionId = `test-${Date.now()}-${Math.random()}`;
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error(`Runner timed out: ${id}, seed ${seed}`));
        }, 25000);
        const cleanup = () => {
          window.clearTimeout(timer);
          window.removeEventListener('message', receive);
          iframe.remove();
        };
        const receive = (event: MessageEvent) => {
          if (event.source !== iframe.contentWindow || !event.data) return;
          if (event.data.type === 'gg:ready') {
            iframe.contentWindow!.postMessage(
              {
                type: 'gg:init',
                sessionId,
                code: program.code,
                css: program.css,
                challengeId: id,
                seed,
                gremlins: {
                  latency: true,
                  errors: true,
                  reorder: true,
                  duplicates: true,
                  offline: true,
                },
                mode: 'check',
              },
              '*',
            );
          }
          if (event.data.sessionId !== sessionId) return;
          if (event.data.type === 'gg:result') {
            const result = event.data.result;
            cleanup();
            resolve(result);
          }
          if (event.data.type === 'gg:error') {
            cleanup();
            reject(new Error(event.data.message));
          }
        };
        window.addEventListener('message', receive);
        iframe.src = runnerUrl;
        document.body.append(iframe);
      }),
    { id, program, seed, runnerUrl },
  );
}

export async function runChallenge(
  page: Page,
  id: ChallengeId,
  template: Template,
  kind: 'starter' | 'solution',
  seed = 'gremlin-42',
): Promise<RunResult> {
  return executeProgram(page, id, await compileChallenge(id, template, kind), seed);
}
