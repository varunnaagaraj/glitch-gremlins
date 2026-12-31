/** Public curriculum contract. Content and learner source are versioned together. */
export type ChallengeId =
  | 'echo'
  | 'once-only'
  | 'last-word'
  | 'leap-of-faith'
  | 'gossip-tabs'
  | 'tunnel-mode'
  | 'the-firehose'
  | 'all-together-now';

export type Template = 'react' | 'vanilla';
export type SourceFiles = Record<string, string>;
export type Difficulty = 'Starter' | 'Intermediate' | 'Advanced' | 'Boss';

export interface SourceProject {
  entry: string;
  files: SourceFiles;
}

export interface ChallengeTask {
  id: string;
  title: string;
  description: string;
}

export interface ChallengeInvariant {
  id: string;
  title: string;
  description: string;
}

export interface Challenge {
  id: ChallengeId;
  number: number;
  version: string;
  title: string;
  subtitle: string;
  description: string;
  difficulty: Difficulty;
  duration: string;
  accent: string;
  concepts: string[];
  story: string[];
  tasks: ChallengeTask[];
  invariants: ChallengeInvariant[];
  api: { method: string; path: string; description: string; response?: string }[];
  uiContract: { role: string; name: string; description: string }[];
  hints: { title: string; body: string }[];
  debrief: {
    summary: string;
    sections: { title: string; body: string }[];
    takeaways: string[];
  };
  stretch: { title: string; description: string }[];
  starter: Record<Template, SourceProject>;
  solution: Record<Template, SourceProject>;
}

export type ChallengeContent = Omit<Challenge, 'starter' | 'solution'>;
