import { chapterContent } from './content';
import { contracts } from './contracts';
import { makeProject, type LessonSource } from './scaffold';
import { echoSource, onceOnlySource, lastWordSource, leapOfFaithSource } from './early-sources';
import { gossipTabsSource, tunnelModeSource } from './distributed-sources';
import { firehoseSource, allTogetherSource } from './final-sources';
import type { Challenge, ChallengeId } from './types';

export * from './types';

const lessonSources: Record<ChallengeId, LessonSource> = {
  echo: echoSource,
  'once-only': onceOnlySource,
  'last-word': lastWordSource,
  'leap-of-faith': leapOfFaithSource,
  'gossip-tabs': gossipTabsSource,
  'tunnel-mode': tunnelModeSource,
  'the-firehose': firehoseSource,
  'all-together-now': allTogetherSource,
};

export const challenges: Challenge[] = chapterContent.map((content) => ({
  ...content,
  ...contracts[content.id],
  starter: {
    react: makeProject(lessonSources[content.id], 'react', false),
    vanilla: makeProject(lessonSources[content.id], 'vanilla', false),
  },
  solution: {
    react: makeProject(lessonSources[content.id], 'react', true),
    vanilla: makeProject(lessonSources[content.id], 'vanilla', true),
  },
}));

export const CHALLENGES = challenges;
export const challengeIds = challenges.map((challenge) => challenge.id);
export const challengeById = Object.fromEntries(
  challenges.map((challenge) => [challenge.id, challenge]),
) as Record<ChallengeId, Challenge>;

export function getChallenge(id: string): Challenge | undefined {
  return challenges.find((challenge) => challenge.id === id);
}

export const getChallengeById = getChallenge;
