import type { InitMessage, RunnerCommand } from '../../../packages/engine/src/types';
import { DEFAULT_GREMLINS } from '../../../packages/engine/src/types';
import { runChecks } from './checker';
import { SandboxRuntime } from './runtime';

let runtime: SandboxRuntime | null = null;
let initialized = false;
let peerActionSequence = 0;
const validChallenges = new Set([
  'echo',
  'once-only',
  'last-word',
  'leap-of-faith',
  'gossip-tabs',
  'tunnel-mode',
  'the-firehose',
  'all-together-now',
]);

window.addEventListener('message', async (event: MessageEvent<RunnerCommand>) => {
  if (event.source !== window.parent || !event.data || typeof event.data !== 'object') return;
  const command = event.data;
  if (command.type === 'gg:init' && !initialized) {
    if (
      typeof command.code !== 'string' ||
      command.code.length > 5_000_000 ||
      !validChallenges.has(command.challengeId) ||
      typeof command.sessionId !== 'string'
    )
      return;
    initialized = true;
    const options: InitMessage = {
      ...command,
      gremlins: { ...DEFAULT_GREMLINS, ...command.gremlins },
      seed: String(command.seed).slice(0, 100),
    };
    runtime = new SandboxRuntime(options);
    try {
      runtime.install();
      await runtime.mount();
      if (options.mode === 'check') {
        const result = await runChecks(runtime);
        runtime.send({ type: 'gg:result', sessionId: command.sessionId, result });
      } else runtime.startPreview();
    } catch (error) {
      runtime.send({
        type: 'gg:error',
        sessionId: command.sessionId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }
  if (!runtime || command.sessionId !== runtime.options.sessionId) return;
  if (command.type === 'gg:configure') {
    runtime.backend.gremlins = { ...DEFAULT_GREMLINS, ...command.gremlins };
    runtime.record(
      'system',
      'Gremlin controls changed',
      'Manual preview fault settings were updated.',
    );
  }
  if (command.type === 'gg:action' && runtime.options.mode === 'preview') {
    if (command.action === 'reload') await runtime.reload();
    if (command.action === 'disconnect') {
      runtime.backend.setOnline(false);
      window.dispatchEvent(new Event('offline'));
    }
    if (command.action === 'reconnect') {
      runtime.backend.setOnline(true);
      window.dispatchEvent(new Event('online'));
    }
    if (command.action === 'remote-edit') {
      const peerId = `peer-manual-${++peerActionSequence}`;
      if (runtime.options.challengeId === 'tunnel-mode') runtime.backend.remoteNote();
      if (runtime.options.challengeId === 'gossip-tabs')
        runtime.backend.remoteShared({ id: peerId, kind: 'increment' });
      if (runtime.options.challengeId === 'all-together-now')
        runtime.backend.remoteBoard({
          id: peerId,
          kind: 'add',
          taskId: peerId,
          title: 'A teammate’s task',
        });
    }
  }
});

window.parent.postMessage({ type: 'gg:ready' }, '*');
