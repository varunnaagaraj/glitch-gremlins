'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { compileProject } from '@gg/compiler';
import type { SavedProject } from './progress';
import type { Gremlins, RunResult, TimelineEvent } from './types';

export type SandboxStatus =
  'idle' | 'compiling' | 'loading' | 'preview' | 'checking' | 'complete' | 'error';
type Session = {
  id: string;
  generation: number;
  code: string;
  css: string;
  challengeId: string;
  seed: string;
  gremlins: Gremlins;
  mode: 'preview' | 'check';
};
export function useSandbox(onResult: (result: RunResult) => void) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<SandboxStatus>('idle');
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const generation = useRef(0);
  const activeSession = useRef<Session | null>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runnerUrl =
    process.env.NEXT_PUBLIC_RUNNER_URL ||
    (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');
  const clearWatchdog = useCallback(() => {
    if (watchdog.current) clearTimeout(watchdog.current);
    watchdog.current = null;
  }, []);
  const stop = useCallback(() => {
    generation.current++;
    activeSession.current = null;
    clearWatchdog();
    setSession(null);
    setStatus('idle');
  }, [clearWatchdog]);
  const run = useCallback(
    async (
      project: SavedProject,
      config: { challengeId: string; seed: string; gremlins: Gremlins; mode: 'preview' | 'check' },
    ) => {
      const current = ++generation.current;
      clearWatchdog();
      activeSession.current = null;
      setSession(null);
      setError(null);
      setWarnings([]);
      setStatus('compiling');
      try {
        if (!runnerUrl)
          throw new Error(
            'The sandbox needs its own deployment. Set NEXT_PUBLIC_RUNNER_URL to the runner origin, then rebuild the website.',
          );
        const resolved = new URL(runnerUrl, window.location.href);
        if (
          !['http:', 'https:'].includes(resolved.protocol) ||
          resolved.username ||
          resolved.password
        )
          throw new Error(
            'Use an HTTP or HTTPS sandbox origin without embedded credentials in NEXT_PUBLIC_RUNNER_URL.',
          );
        if (resolved.origin === window.location.origin)
          throw new Error(
            'The sandbox must use a separate origin from the website. Check NEXT_PUBLIC_RUNNER_URL.',
          );
        const compiled = await compileProject(project);
        if (generation.current !== current) return;
        setWarnings(compiled.warnings ?? []);
        setEvents([]);
        if (config.mode === 'check') setResult(null);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const next = { id, generation: current, code: compiled.code, css: compiled.css, ...config };
        activeSession.current = next;
        setSession(next);
        setStatus('loading');
      } catch (cause) {
        if (generation.current !== current) return;
        setError(cause instanceof Error ? cause.message : String(cause));
        setStatus('error');
      }
    },
    [runnerUrl, clearWatchdog],
  );
  useEffect(() => {
    if (!session) return;
    let initialized = false;
    let finished = false;
    watchdog.current = setTimeout(() => {
      if (activeSession.current?.id !== session.id) return;
      activeSession.current = null;
      setStatus('error');
      setError(
        'The sandbox did not respond. Check that the runner is available, then restart the preview. Your code is saved.',
      );
      setSession(null);
    }, 15000);
    const receive = (event: MessageEvent) => {
      if (activeSession.current?.id !== session.id || generation.current !== session.generation)
        return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data;
      if (!message || typeof message !== 'object') return;
      if (message.type === 'gg:ready' && !initialized) {
        initialized = true;
        clearWatchdog();
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'gg:init',
            sessionId: session.id,
            code: session.code,
            css: session.css,
            challengeId: session.challengeId,
            seed: session.seed,
            gremlins: session.gremlins,
            mode: session.mode,
          },
          '*',
        );
        setStatus(session.mode === 'check' ? 'checking' : 'preview');
        if (session.mode === 'check')
          watchdog.current = setTimeout(() => {
            if (activeSession.current?.id !== session.id) return;
            activeSession.current = null;
            setStatus('error');
            setError(
              'The check exceeded 45 seconds. Look for an unresolved promise or a loop, then run the same seed again.',
            );
            setSession(null);
          }, 45000);
        return;
      }
      if (message.sessionId !== session.id) return;
      if (message.type === 'gg:event' && message.event && typeof message.event.label === 'string')
        setEvents((previous) => [...previous, message.event].slice(-600));
      if (
        message.type === 'gg:result' &&
        !finished &&
        message.result &&
        Array.isArray(message.result.checks) &&
        Array.isArray(message.result.events)
      ) {
        finished = true;
        clearWatchdog();
        const received = message.result as RunResult;
        setResult(received);
        setEvents(received.events);
        setStatus('complete');
        onResultRef.current(received);
      }
      if (message.type === 'gg:error') {
        clearWatchdog();
        setError(String(message.message || 'The preview encountered an error.'));
        setStatus('error');
      }
    };
    window.addEventListener('message', receive);
    return () => {
      window.removeEventListener('message', receive);
      clearWatchdog();
    };
  }, [session, clearWatchdog]);
  useEffect(
    () => () => {
      generation.current++;
      activeSession.current = null;
      clearWatchdog();
    },
    [clearWatchdog],
  );
  const configure = useCallback(
    (gremlins: Gremlins) => {
      if (session)
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'gg:configure', sessionId: session.id, gremlins },
          '*',
        );
    },
    [session],
  );
  const action = useCallback(
    (action: 'reload' | 'disconnect' | 'reconnect' | 'remote-edit') => {
      if (session)
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'gg:action', sessionId: session.id, action },
          '*',
        );
    },
    [session],
  );
  return {
    iframeRef,
    session,
    status,
    events,
    result,
    error,
    warnings,
    runnerUrl,
    run,
    stop,
    configure,
    action,
  };
}
