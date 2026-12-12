import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const dev = process.env.NODE_ENV !== 'production';

// Content-Security-Policy: WASM (fizika va sandbox) uchun 'wasm-unsafe-eval', Web Worker uchun blob: kerak.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' data: blob:${dev ? ' ws: wss:' : ''}`,
  "worker-src 'self' blob:",
  "media-src 'self' data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// Sumo Lab bo'limlari: manzil "/bo'lim/dars" ko'rinishida (# belgisiz). Ro'yxat public/sumolab/js dagi Lessons.sections
// bilan va src/proxy.ts dagi matcher bilan bir xil bo'lishi kerak.
const LAB_SECTIONS = 'robots|battle|lab|sonar|strategy|build';

const config: NextConfig = {
  // Bosh sahifa — Sumo Lab ilovasining o'zi (public/sumolab). Eski til-prefiksli bosh sahifalar ham shu yerga keladi.
  // Har bir dars manzili ham shu bitta sahifani ochadi; qaysi darsni ko'rsatishni js/main.js manzildan aniqlaydi.
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/', destination: '/sumolab/index.html' },
        { source: `/:section(${LAB_SECTIONS})/:path*`, destination: '/sumolab/index.html' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      ...['uz', 'ru', 'en'].map((l) => ({ source: `/${l}`, destination: '/', permanent: false })),
      { source: '/home/:path*', destination: '/', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default withNextIntl(config);
