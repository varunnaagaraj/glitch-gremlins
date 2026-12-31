import type { CompileOutput, CompilerRequest, CompilerResponse, ProjectSource } from './types';

export type { CompileOutput, ProjectSource } from './types';

let compiler: Worker | null = null;
let serial = 0;

type PendingCompile = {
  resolve: (output: CompileOutput) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

const pending = new Map<string, PendingCompile>();

function stopCompiler(message: string) {
  compiler?.terminate();
  compiler = null;
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(new Error(message));
  }
  pending.clear();
}

function getCompiler(): Worker {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    throw new Error('The compiler needs a browser with Web Worker support.');
  }
  if (!compiler) {
    compiler = new Worker('/runtime/compiler-worker.js', { name: 'Glitch Gremlins compiler' });
    compiler.addEventListener('message', (event: MessageEvent<CompilerResponse>) => {
      const response = event.data;
      if (!response || typeof response.id !== 'string') return;
      const request = pending.get(response.id);
      if (!request) return;
      clearTimeout(request.timer);
      pending.delete(response.id);
      if (response.ok) request.resolve(response.output);
      else request.reject(new Error(response.message || 'The project could not be compiled.'));
    });
    compiler.addEventListener('error', (event) => {
      stopCompiler(
        event.message || 'The compiler stopped unexpectedly. Run your code to restart it.',
      );
    });
    compiler.addEventListener('messageerror', () => {
      stopCompiler('The compiler returned an unreadable response. Run your code to restart it.');
    });
  }
  return compiler;
}

/** Compile locally. Source code is sent only to an on-device Web Worker. */
export function compileProject(project: ProjectSource): Promise<CompileOutput> {
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = getCompiler();
    } catch (error) {
      reject(error);
      return;
    }
    const id = `compile-${++serial}`;
    const timer = setTimeout(() => {
      stopCompiler(
        'Compilation took too long. The compiler was restarted; check for unusually large files and try again.',
      );
    }, 30_000);
    pending.set(id, { resolve, reject, timer });
    const request: CompilerRequest = { id, project };
    worker.postMessage(request);
  });
}

export function disposeCompiler() {
  stopCompiler('Compilation was cancelled.');
}
