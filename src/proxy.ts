import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Bosh sahifa ("/" — Sumo Lab), Sumo Lab dars manzillari (/robots/..., /build/... — next.config.ts dagi ro'yxat),
  // statik fayllar va Next ichki yo'llaridan tashqari hamma sahifalar
  matcher: '/((?!api|_next|_vercel|sumolab|(?:home|robots|battle|lab|sonar|strategy|build)(?:/|$)|.*\\..*).+)',
};
