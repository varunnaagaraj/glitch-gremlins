export type ChallengeId =
  | 'echo'
  | 'once-only'
  | 'last-word'
  | 'leap-of-faith'
  | 'gossip-tabs'
  | 'tunnel-mode'
  | 'the-firehose'
  | 'all-together-now';
export type GremlinId = 'latency' | 'errors' | 'reorder' | 'duplicates' | 'offline';
export type Gremlins = Record<GremlinId, boolean>;
export type EventLane = 'user' | 'network' | 'ui' | 'system';
export interface TimelineEvent {
  id: string;
  time: number;
  lane: EventLane;
  label: string;
  detail?: string;
  status: 'info' | 'success' | 'error' | 'pending';
  snapshot?: string;
}
export interface InvariantResult {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
  eventId?: string;
}
export interface RunResult {
  challengeId: ChallengeId;
  seed: string;
  passed: boolean;
  checks: InvariantResult[];
  events: TimelineEvent[];
  duration: number;
  metrics: Record<string, number>;
  completedAt: string;
}
export interface InitMessage {
  type: 'gg:init';
  sessionId: string;
  code: string;
  css?: string;
  challengeId: ChallengeId;
  seed: string;
  gremlins: Gremlins;
  mode: 'preview' | 'check';
}
export type RunnerCommand =
  | InitMessage
  | { type: 'gg:configure'; sessionId: string; gremlins: Gremlins }
  | {
      type: 'gg:action';
      sessionId: string;
      action: 'reload' | 'disconnect' | 'reconnect' | 'remote-edit';
    };
export type RunnerMessage =
  | { type: 'gg:ready' }
  | { type: 'gg:event'; sessionId: string; event: TimelineEvent }
  | { type: 'gg:result'; sessionId: string; result: RunResult }
  | { type: 'gg:error'; sessionId: string; message: string };
export interface SharedOperation {
  id: string;
  kind: 'increment' | 'add';
  item?: string;
}
export interface BoardTask {
  id: string;
  title: string;
  done: boolean;
  version: number;
}
export interface BoardOperation {
  id: string;
  kind: 'add' | 'toggle';
  taskId: string;
  title?: string;
  done?: boolean;
}
export interface FeedMessage {
  id: string;
  seq: number;
  text: string;
}
export interface Charge {
  id: string;
  key: string;
  amount: number;
  status: 'succeeded';
}
export const DEFAULT_GREMLINS: Gremlins = {
  latency: true,
  errors: true,
  reorder: true,
  duplicates: true,
  offline: true,
};
export const GREMLINS: { id: GremlinId; name: string; description: string }[] = [
  { id: 'latency', name: 'Latency', description: 'Requests take the scenic route.' },
  { id: 'errors', name: 'Errors', description: 'Writes fail. Some replies go missing.' },
  { id: 'reorder', name: 'Reordering', description: 'The last request may arrive first.' },
  { id: 'duplicates', name: 'Duplicates', description: 'One event arrives more than once.' },
  { id: 'offline', name: 'Offline', description: 'Connections disappear, then recover.' },
];
