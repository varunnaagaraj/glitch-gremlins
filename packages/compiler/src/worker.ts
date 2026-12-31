/// <reference lib="webworker" />
import * as esbuild from 'esbuild-wasm';
import { createBuildOptions, describeCompileError, outputFromBuild } from './project';
import type { CompilerRequest, CompilerResponse } from './types';

declare const self: DedicatedWorkerGlobalScope;

let ready: Promise<void> | undefined;
let queue = Promise.resolve();

function initialize() {
  ready ??= esbuild
    .initialize({
      wasmURL: new URL('/runtime/esbuild.wasm', self.location.href).href,
      worker: false,
    })
    .catch((error) => {
      ready = undefined;
      throw error;
    });
  return ready;
}

self.addEventListener('message', (event: MessageEvent<CompilerRequest>) => {
  const request = event.data;
  if (!request || typeof request.id !== 'string') return;
  queue = queue
    .then(async () => {
      let response: CompilerResponse;
      try {
        await initialize();
        const result = await esbuild.build(createBuildOptions(request.project));
        response = { id: request.id, ok: true, output: outputFromBuild(result) };
      } catch (error) {
        response = { id: request.id, ok: false, message: describeCompileError(error) };
      }
      self.postMessage(response);
    })
    .catch(() => {
      // Keep one unexpected worker-task failure from poisoning later compilations.
    });
});
