import Link from 'next/link';
import { Gremlin } from '@/components/gremlin';
export default function NotFound() {
  return (
    <div className="empty-page">
      <Gremlin size={110} mood="wild" />
      <span className="eyebrow">UNEXPECTED RESPONSE: 404</span>
      <h1>A gremlin ate this page.</h1>
      <p>The eight chapters are still right where you left them.</p>
      <Link href="/" className="button button-dark">
        Back to the challenge map
      </Link>
    </div>
  );
}
