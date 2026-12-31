import { expect, test } from '@playwright/test';
import { build } from 'esbuild';
import { createBuildOptions, outputFromBuild } from '../../packages/compiler/src/project';

async function compile(source: string): Promise<string> {
  return outputFromBuild(
    await build(createBuildOptions({ entry: 'main.ts', files: { 'main.ts': source } })),
  ).code;
}

test('the opaque preview cannot read the parent and rejects dynamic code and outside fetches', async ({
  page,
}) => {
  const code = await compile(`
    void (async () => {
      let parentDenied = false;
      let networkDenied = false;
      let dynamicCodeDenied = false;
      try { window.parent.document.body.getAttribute('data-secret'); } catch { parentDenied = true; }
      try { await fetch('https://outside.invalid/collect'); } catch { networkDenied = true; }
      try { new Function('return 1')(); } catch { dynamicCodeDenied = true; }
      window.parent.postMessage({ type: 'gg:isolation-probe', parentDenied, networkDenied, dynamicCodeDenied }, '*');
    })();
  `);
  const result = await page.evaluate(
    ({ code, runnerUrl }) =>
      new Promise<{
        parentDenied: boolean;
        networkDenied: boolean;
        dynamicCodeDenied: boolean;
        opaque: boolean;
      }>((resolve, reject) => {
        const iframe = document.createElement('iframe');
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms');
        document.body.dataset.secret = 'only-the-host-may-read-this';
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error('Isolation probe timed out.'));
        }, 8000);
        const cleanup = () => {
          clearTimeout(timer);
          window.removeEventListener('message', receive);
          iframe.remove();
        };
        const receive = (event: MessageEvent) => {
          if (event.source !== iframe.contentWindow) return;
          if (event.data?.type === 'gg:ready')
            iframe.contentWindow!.postMessage(
              {
                type: 'gg:init',
                sessionId: 'isolation-probe',
                code,
                css: '',
                challengeId: 'echo',
                seed: 'isolation',
                gremlins: {},
                mode: 'preview',
              },
              '*',
            );
          if (event.data?.type === 'gg:isolation-probe') {
            const value = { ...event.data, opaque: iframe.contentDocument === null };
            cleanup();
            resolve(value);
          }
        };
        window.addEventListener('message', receive);
        iframe.src = runnerUrl;
        document.body.append(iframe);
      }),
    { code, runnerUrl: process.env.RUNNER_URL || 'http://127.0.0.1:3001' },
  );
  expect(result.parentDenied).toBe(true);
  expect(result.opaque).toBe(true);
  expect(result.networkDenied).toBe(true);
  expect(result.dynamicCodeDenied).toBe(true);
});

test('an instrumented infinite loop stops and reports its budget error', async ({ page }) => {
  const code = await compile('while (true) { Math.sqrt(123); }');
  const message = await page.evaluate(
    ({ code, runnerUrl }) =>
      new Promise<string>((resolve, reject) => {
        const iframe = document.createElement('iframe');
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms');
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error('The infinite loop did not stop within its guard budget.'));
        }, 8000);
        const cleanup = () => {
          clearTimeout(timer);
          window.removeEventListener('message', receive);
          iframe.remove();
        };
        const receive = (event: MessageEvent) => {
          if (event.source !== iframe.contentWindow) return;
          if (event.data?.type === 'gg:ready')
            iframe.contentWindow!.postMessage(
              {
                type: 'gg:init',
                sessionId: 'guard-probe',
                code,
                css: '',
                challengeId: 'echo',
                seed: 'guard',
                gremlins: {},
                mode: 'preview',
              },
              '*',
            );
          if (
            event.data?.type === 'gg:event' &&
            event.data.event.label === 'Learner code raised an error'
          ) {
            const detail = String(event.data.event.detail);
            cleanup();
            resolve(detail);
          }
        };
        window.addEventListener('message', receive);
        iframe.src = runnerUrl;
        document.body.append(iframe);
      }),
    { code, runnerUrl: process.env.RUNNER_URL || 'http://127.0.0.1:3001' },
  );
  expect(message).toContain('sandbox budget');
  await page.setContent('<button>Host remains responsive</button>');
  await expect(page.getByRole('button', { name: 'Host remains responsive' })).toBeVisible();
});

test('two manual peer actions in the same virtual tick remain distinct', async ({ page }) => {
  const code = await compile(`
    setInterval(async () => {
      const response = await fetch('/api/shared');
      const snapshot = await response.json();
      const count = snapshot.ops.filter((operation: {id: string}) => operation.id.startsWith('peer-manual-')).length;
      window.parent.postMessage({ type: 'gg:peer-count', count }, '*');
    }, 50);
  `);
  const count = await page.evaluate(
    ({ code, runnerUrl }) =>
      new Promise<number>((resolve, reject) => {
        const iframe = document.createElement('iframe');
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms');
        let sent = false;
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error('Distinct manual peer actions did not reach the operation set.'));
        }, 8000);
        const cleanup = () => {
          clearTimeout(timer);
          window.removeEventListener('message', receive);
          iframe.remove();
        };
        const receive = (event: MessageEvent) => {
          if (event.source !== iframe.contentWindow) return;
          if (event.data?.type === 'gg:ready')
            iframe.contentWindow!.postMessage(
              {
                type: 'gg:init',
                sessionId: 'peer-probe',
                code,
                css: '',
                challengeId: 'gossip-tabs',
                seed: 'manual-peers',
                gremlins: {
                  latency: false,
                  errors: false,
                  reorder: false,
                  duplicates: false,
                  offline: false,
                },
                mode: 'preview',
              },
              '*',
            );
          if (
            !sent &&
            event.data?.type === 'gg:event' &&
            event.data.event.label === 'Preview mounted'
          ) {
            sent = true;
            iframe.contentWindow!.postMessage(
              { type: 'gg:action', sessionId: 'peer-probe', action: 'remote-edit' },
              '*',
            );
            iframe.contentWindow!.postMessage(
              { type: 'gg:action', sessionId: 'peer-probe', action: 'remote-edit' },
              '*',
            );
          }
          if (event.data?.type === 'gg:peer-count' && event.data.count >= 2) {
            const value = Number(event.data.count);
            cleanup();
            resolve(value);
          }
        };
        window.addEventListener('message', receive);
        iframe.src = runnerUrl;
        document.body.append(iframe);
      }),
    { code, runnerUrl: process.env.RUNNER_URL || 'http://127.0.0.1:3001' },
  );
  expect(count).toBe(2);
});
