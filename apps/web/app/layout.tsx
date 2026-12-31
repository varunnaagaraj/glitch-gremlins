import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import './readability.css';
import { ProgressProvider } from '@/lib/progress';
import { Shell } from '@/components/shell';

export const metadata: Metadata = {
  title: {
    default: 'Glitch Gremlins — A little chaos. A better frontend.',
    template: '%s · Glitch Gremlins',
  },
  description:
    'Eight hands-on frontend challenges. Build real interfaces, unleash reproducible chaos, and learn to make your UI correct when the network isn’t.',
  applicationName: 'Glitch Gremlins',
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f7f8f4' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <ProgressProvider>
          <Shell>{children}</Shell>
        </ProgressProvider>
      </body>
    </html>
  );
}
