import type { NextConfig } from 'next';
import path from 'node:path';

function allowedRunnerOrigin() {
  const value =
    process.env.NEXT_PUBLIC_RUNNER_URL ||
    (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');
  if (!value) return "'none'";
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.origin
      : "'none'";
  } catch {
    return "'none'";
  }
}

const config: NextConfig = {
  distDir: process.env.GG_NEXT_DIST_DIR || '.next',
  devIndicators: false,
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: { root: path.resolve(process.cwd(), '../..') },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          {
            key: 'Content-Security-Policy',
            value: `frame-src ${allowedRunnerOrigin()}; object-src 'none'; base-uri 'self'`,
          },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};
export default config;
