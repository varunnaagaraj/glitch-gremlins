import type { RunResult } from '@/lib/types';

export function RunMetrics({ result }: { result: RunResult }) {
  const metrics: [string, string][] = [
    ['Check time', `${(result.duration / 1000).toFixed(2)} s`],
    ['Virtual time', `${((result.metrics.simulatedMs ?? 0) / 1000).toFixed(1)} s`],
    ['Requests', String(result.metrics.requests ?? 0)],
    ['Injected faults', String(result.metrics.faults ?? 0)],
  ];
  if (result.challengeId === 'last-word')
    metrics.push(['Cancelled requests', String(result.metrics.cancelled ?? 0)]);
  if (result.challengeId === 'once-only')
    metrics.push(['Charges created', String(result.metrics.charges ?? 0)]);
  if (result.challengeId === 'the-firehose')
    metrics.push(['Duplicate messages', String(result.metrics.duplicateMessages ?? 0)]);
  if (result.challengeId === 'gossip-tabs' || result.challengeId === 'all-together-now')
    metrics.push(['Accepted operations', String(result.metrics.acceptedOperations ?? 0)]);
  return (
    <div className="run-metrics">
      <span className="eyebrow">OBSERVATIONS FROM THIS RUN</span>
      <dl>
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>Timing varies by device. Performance observations do not affect your pass.</p>
    </div>
  );
}
