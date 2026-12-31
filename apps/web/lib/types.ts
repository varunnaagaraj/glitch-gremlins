export type Lane = 'user' | 'network' | 'ui' | 'system';
export type FaultName = 'latency' | 'errors' | 'reorder' | 'duplicates' | 'offline';
export type Gremlins = Record<FaultName, boolean>;
export type TimelineEvent = {
  id: string;
  time: number;
  lane: Lane;
  label: string;
  detail?: string;
  status: 'info' | 'success' | 'error' | 'pending';
  snapshot?: string;
};
export type CheckResult = {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
  eventId?: string;
};
export type RunResult = {
  challengeId: string;
  seed: string;
  passed: boolean;
  checks: CheckResult[];
  events: TimelineEvent[];
  duration: number;
  metrics: Record<string, number>;
  completedAt: string;
};
export const defaultGremlins: Gremlins = {
  latency: true,
  errors: true,
  reorder: true,
  duplicates: true,
  offline: true,
};
export const faultDescriptions: Record<FaultName, { title: string; description: string }> = {
  latency: { title: 'Slowpoke', description: 'Give requests a scenic route.' },
  errors: { title: 'Troublemaker', description: 'Sometimes the server says no.' },
  reorder: { title: 'Time traveler', description: 'The last request arrives first.' },
  duplicates: { title: 'Copycat', description: 'Once is never quite enough.' },
  offline: { title: 'Cable chewer', description: 'Disconnect at the worst time.' },
};
export function randomSeed() {
  return `gg-${Math.random().toString(36).slice(2, 9)}`;
}
