'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  CircleAlert,
  Clock3,
  CornerDownRight,
  MousePointer2,
  Network,
  Monitor,
  Settings2,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { RunResult, TimelineEvent, Lane } from '@/lib/types';

const laneIcons = { user: MousePointer2, network: Network, ui: Monitor, system: Settings2 };
const laneNames = { user: 'User', network: 'Network', ui: 'Interface', system: 'System' };
export function Timeline({
  events,
  result,
}: {
  events: TimelineEvent[];
  result: RunResult | null;
}) {
  const [selected, setSelected] = useState(0);
  const [lane, setLane] = useState<Lane | 'all'>('all');
  const [view, setView] = useState<'events' | 'snapshot'>('events');
  const violation = useMemo(() => {
    const linked = result?.checks.find((c) => !c.passed)?.eventId;
    if (result && !result.checks.some((c) => !c.passed)) return -1;
    const exact = linked ? events.findIndex((e) => e.id === linked) : -1;
    return exact >= 0 ? exact : events.findIndex((e) => e.status === 'error');
  }, [events, result]);
  useEffect(() => {
    if (result && violation >= 0) setSelected(violation);
    else setSelected(0);
  }, [result, violation]);
  const current = events[Math.min(selected, Math.max(0, events.length - 1))];
  const snapshot =
    current?.snapshot ||
    events
      .slice(0, selected + 1)
      .reverse()
      .find((e) => e.snapshot)?.snapshot;
  const filtered = events
    .map((e, index) => ({ ...e, index }))
    .filter((e) => lane === 'all' || e.lane === lane);
  const totalTime = Math.max(...events.map((e) => e.time), 1);
  function download() {
    const blob = new Blob([JSON.stringify(result ?? { events }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glitch-gremlins-${result?.seed ?? 'preview'}-replay.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="timeline-panel" aria-labelledby="timeline-title">
      <div className="panel-heading">
        <div>
          <span className="panel-dot violet" />
          <h3 id="timeline-title">The evidence trail</h3>
          <span className="quiet-pill">{events.length} events</span>
        </div>
        <div className="panel-actions">
          {violation >= 0 && (
            <button
              className="tiny-button violation-button"
              onClick={() => {
                setSelected(violation);
                setLane('all');
              }}
            >
              <CircleAlert size={13} />
              {result ? 'First failure' : 'First error'}
            </button>
          )}
          <button
            className="icon-button"
            onClick={download}
            disabled={!events.length}
            aria-label="Download replay as JSON"
          >
            <ArrowDownToLine size={15} />
          </button>
        </div>
      </div>
      {!events.length ? (
        <div className="timeline-empty">
          <Clock3 size={24} />
          <div>
            <strong>Every little thing, in order.</strong>
            <p>
              Run your preview or a check. User actions, network events, and UI changes will appear
              here.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="timeline-lanes" role="group" aria-label="Event timeline">
            {(['user', 'network', 'ui'] as Lane[]).map((l) => {
              const Icon = laneIcons[l];
              return (
                <div className="timeline-lane" key={l}>
                  <span>
                    <Icon size={12} />
                    {laneNames[l]}
                  </span>
                  <div className="lane-track">
                    {events
                      .filter((e) => e.lane === l)
                      .map((e) => (
                        <span
                          key={e.id}
                          aria-hidden="true"
                          className={`event-dot ${e.status} ${current?.id === e.id ? 'selected' : ''}`}
                          style={{ left: `${Math.min(98, (e.time / totalTime) * 98)}%` }}
                          title={`${Math.round(e.time)} ms · ${e.label}`}
                        />
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="scrubber-row">
            <button
              className="icon-button"
              aria-label="Previous event"
              disabled={selected <= 0}
              onClick={() => setSelected((n) => Math.max(0, n - 1))}
            >
              <SkipBack size={14} />
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(0, events.length - 1)}
              value={Math.min(selected, events.length - 1)}
              onChange={(e) => setSelected(Number(e.target.value))}
              aria-label="Scrub replay events"
              aria-valuetext={current ? `${current.label}, ${current.time} milliseconds` : ''}
            />
            <button
              className="icon-button"
              aria-label="Next event"
              disabled={selected >= events.length - 1}
              onClick={() => setSelected((n) => Math.min(events.length - 1, n + 1))}
            >
              <SkipForward size={14} />
            </button>
            <span>
              {Math.round(current?.time ?? 0)}
              <small> ms simulated</small>
            </span>
          </div>
          <div className="timeline-detail">
            <div className="event-list-section">
              <div className="event-filters">
                {(['all', 'user', 'network', 'ui', 'system'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLane(l)}
                    className={lane === l ? 'selected' : ''}
                    aria-pressed={lane === l}
                  >
                    {l === 'all' ? 'All events' : laneNames[l]}
                  </button>
                ))}
              </div>
              <div className="event-list" role="list" aria-label="Replay events">
                {filtered.map((e) => {
                  const Icon = laneIcons[e.lane] ?? Settings2;
                  return (
                    <div role="listitem" key={e.id}>
                      <button
                        className={`event-row ${selected === e.index ? 'active' : ''} ${e.status}`}
                        key={e.id}
                        onClick={() => setSelected(e.index)}
                      >
                        <time>{Math.round(e.time)}ms</time>
                        <Icon size={13} />
                        <span>{e.label}</span>
                        {e.status === 'error' && <CircleAlert size={13} />}
                        {e.status === 'success' && <Check size={13} />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="event-inspector">
              <div className="inspector-tabs">
                <button
                  className={view === 'events' ? 'selected' : ''}
                  onClick={() => setView('events')}
                >
                  Event details
                </button>
                <button
                  className={view === 'snapshot' ? 'selected' : ''}
                  onClick={() => setView('snapshot')}
                >
                  DOM snapshot
                </button>
              </div>
              {view === 'events' ? (
                <div className="event-detail-content">
                  <span className={`event-lane-pill ${current?.lane}`}>
                    {current ? laneNames[current.lane] : 'Event'}
                  </span>
                  <h4>{current?.label}</h4>
                  <p>
                    {current?.detail ||
                      'Recorded by the sandbox. Select another event to follow the sequence.'}
                  </p>
                  <div className="event-time">
                    <CornerDownRight size={13} />
                    {Math.round(current?.time ?? 0)} ms on the virtual clock
                  </div>
                </div>
              ) : snapshot ? (
                <iframe
                  title="Recorded interface snapshot"
                  sandbox=""
                  className="snapshot-frame"
                  srcDoc={`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><style>body{font:14px system-ui;padding:16px;color:#26312a;background:#fff}input,button,textarea{font:inherit;padding:8px;margin:4px;border:1px solid #d6dbd4;border-radius:5px}button{background:#e8f0d5}a{pointer-events:none}</style></head><body>${snapshot}</body></html>`}
                />
              ) : (
                <div className="event-detail-content">
                  <Monitor size={24} />
                  <p>
                    No DOM snapshot was captured before this event. Advance the replay to a UI
                    event.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
