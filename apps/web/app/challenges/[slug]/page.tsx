import { notFound } from 'next/navigation';
import { challenges, getChallenge } from '@gg/curriculum';
import { Workbench } from '@/components/workbench';
export function generateStaticParams() {
  return challenges.map((c) => ({ slug: c.id }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const challenge = getChallenge(slug);
  return { title: challenge ? `${challenge.number}. ${challenge.title}` : 'Challenge not found' };
}
export default async function ChallengePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const challenge = getChallenge(slug);
  if (!challenge) notFound();
  return <Workbench key={challenge.id} challenge={challenge} />;
}
